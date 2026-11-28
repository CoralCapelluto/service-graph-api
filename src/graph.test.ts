import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { applyFilters, parseFilterNames } from "./filters";
import { buildGraph, Graph } from "./graph";
import { toFullGraphResponse } from "./response";
import { findAllRoutes, Route } from "./routes";
import { RawNode } from "./types";
import { validateGraph } from "./validate";

// Builds a small graph the same way the server does: validation first, then the lookup maps.
function makeGraph(nodes: RawNode[], edges: [string, string][]): Graph {
  return buildGraph(validateGraph({ nodes, edges: edges.map(([from, to]) => ({ from, to })) }));
}

// Routes as sorted "a>b>c" strings, so tests don't depend on the search order.
function names(routes: Route[]): string[] {
  return routes.map((route) => route.join(">")).sort();
}

const vulnerability = { file: "x.java", severity: "high", message: "test" };

describe("findAllRoutes", () => {
  test("includes sub-routes", () => {
    const graph = makeGraph(
      [{ name: "a", kind: "service" }, { name: "b", kind: "service" }, { name: "c", kind: "service" }],
      [["a", "b"], ["b", "c"]],
    );
    assert.deepEqual(names(findAllRoutes(graph)), ["a>b", "a>b>c", "b>c"]);
  });

  test("stops at a cycle instead of repeating a node", () => {
    const graph = makeGraph(
      [{ name: "a", kind: "service" }, { name: "b", kind: "service" }],
      [["a", "b"], ["b", "a"]],
    );
    assert.deepEqual(names(findAllRoutes(graph)), ["a>b", "b>a"]);
  });
});

describe("filters", () => {
  // public -> vulnerable -> database, plus other -> database
  const graph = makeGraph(
    [
      { name: "pub", kind: "service", publicExposed: true },
      { name: "vuln", kind: "service", vulnerabilities: [vulnerability] },
      { name: "db", kind: "rds" },
      { name: "other", kind: "service" },
    ],
    [["pub", "vuln"], ["vuln", "db"], ["other", "db"]],
  );
  const routes = findAllRoutes(graph);

  test("each filter on its own", () => {
    assert.deepEqual(names(applyFilters(routes, graph, ["publicStart"])), ["pub>vuln", "pub>vuln>db"]);
    assert.deepEqual(names(applyFilters(routes, graph, ["sinkEnd"])), ["other>db", "pub>vuln>db", "vuln>db"]);
    assert.deepEqual(names(applyFilters(routes, graph, ["vulnerable"])), ["pub>vuln", "pub>vuln>db", "vuln>db"]);
  });

  test("several filters are combined with AND", () => {
    const matched = applyFilters(routes, graph, ["publicStart", "sinkEnd", "vulnerable"]);
    assert.deepEqual(names(matched), ["pub>vuln>db"]);
  });

  test("an unknown filter throws", () => {
    assert.throws(() => applyFilters(routes, graph, ["sinkEnd", "nope"]), /Unknown filters: nope/);
  });

  test("filter names ignore spaces and empty entries", () => {
    assert.deepEqual(parseFilterNames("publicStart, sinkEnd"), ["publicStart", "sinkEnd"]);
    assert.deepEqual(parseFilterNames("sinkEnd,"), ["sinkEnd"]);
    assert.deepEqual(parseFilterNames(""), []);
  });
});

describe("full graph", () => {
  test("includes nodes that are on no route", () => {
    const graph = makeGraph(
      [{ name: "a", kind: "service" }, { name: "b", kind: "service" }, { name: "alone", kind: "service" }],
      [["a", "b"]],
    );
    const full = toFullGraphResponse(graph);
    assert.deepEqual(full.nodes.map((node) => node.name), ["a", "b", "alone"]);
    assert.deepEqual(full.edges, [{ from: "a", to: "b" }]);
  });
});

describe("validation", () => {
  test("a duplicate edge does not create duplicate routes", (t) => {
    const warn = t.mock.method(console, "warn", () => {}); // silence and count the warnings
    const graph = makeGraph(
      [{ name: "a", kind: "service" }, { name: "b", kind: "service" }],
      [["a", "b"], ["a", "b"]],
    );
    assert.deepEqual(names(findAllRoutes(graph)), ["a>b"]);
    assert.equal(warn.mock.callCount(), 1);
  });

  test("an edge to an unknown node adds a placeholder that is not a sink", (t) => {
    t.mock.method(console, "warn", () => {});
    const graph = makeGraph([{ name: "a", kind: "service" }], [["a", "ghost"]]);

    assert.deepEqual(graph.nodes.get("ghost"), { name: "ghost", kind: "unknown", missing: true });
    const routes = findAllRoutes(graph);
    assert.deepEqual(names(routes), ["a>ghost"]);
    assert.deepEqual(applyFilters(routes, graph, ["sinkEnd"]), []);
  });
});
