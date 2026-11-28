import { Graph } from "./graph";
import { Route } from "./routes";
import { RawNode } from "./types";

export interface RouteFilter {
  // The real check: receives the nodes of one route, in order, and decides whether to keep it.
  test: (nodes: RawNode[]) => boolean;
  // Optional hints, used only to search less (see query.ts). A filter without hints still works.
  canStartAt?: (node: RawNode) => boolean; // only these nodes can start a matching route
  canEndAt?: (node: RawNode) => boolean; // only these nodes can end a matching route
}

const SINK_KINDS = ["rds", "sqs", "sql"];

const isPublic = (node: RawNode) => node.publicExposed === true;
const isSink = (node: RawNode) => SINK_KINDS.includes(node.kind);
const isVulnerable = (node: RawNode) => (node.vulnerabilities?.length ?? 0) > 0;

// Registry of available filters. To add a filter, add one entry here.
export const filters: Record<string, RouteFilter> = {
  publicStart: { test: (nodes) => isPublic(nodes[0]), canStartAt: isPublic },
  sinkEnd: { test: (nodes) => isSink(nodes[nodes.length - 1]), canEndAt: isSink },
  // A vulnerable node can be anywhere on the route, so it gives no start/end hint.
  vulnerable: { test: (nodes) => nodes.some(isVulnerable) },
};

// Turns "publicStart, sinkEnd," into ["publicStart", "sinkEnd"]:
// spaces around names and empty entries are ignored. Misspelled names are kept, so they still get a 400.
export function parseFilterNames(text: string): string[] {
  return text
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name !== "");
}

// Returns the names that are not in the registry (empty array if all are known).
export function unknownFilters(names: string[]): string[] {
  // hasOwn (not filters[name]) so names like "toString" are not found on the object prototype
  return names.filter((name) => !Object.hasOwn(filters, name));
}

// Looks up the named filters. Unknown names throw an error.
export function selectFilters(names: string[]): RouteFilter[] {
  const unknown = unknownFilters(names);
  if (unknown.length > 0) {
    throw new Error(`Unknown filters: ${unknown.join(", ")}`);
  }
  return names.map((name) => filters[name]);
}

// True if the route passes ALL the given filters (no filters: always true).
export function routeMatches(route: Route, graph: Graph, selected: RouteFilter[]): boolean {
  const nodes = route.map((name) => graph.nodes.get(name)!);
  return selected.every((filter) => filter.test(nodes));
}

// Keeps only the routes that pass ALL the named filters.
// Used by the tests as the simple reference: query.ts must return exactly the same routes.
export function applyFilters(routes: Route[], graph: Graph, names: string[]): Route[] {
  const selected = selectFilters(names);
  return routes.filter((route) => routeMatches(route, graph, selected));
}
