import { Graph } from "./graph";
import { Route } from "./routes";
import { RawNode } from "./types";

// A filter receives the nodes of one route, in order, and decides whether to keep it.
export type RouteFilter = (nodes: RawNode[]) => boolean;

const SINK_KINDS = ["rds", "sqs", "sql"];

// Registry of available filters. To add a filter, add one entry here.
export const filters: Record<string, RouteFilter> = {
  publicStart: (nodes) => nodes[0].publicExposed === true,
  sinkEnd: (nodes) => SINK_KINDS.includes(nodes[nodes.length - 1].kind),
  vulnerable: (nodes) => nodes.some((n) => (n.vulnerabilities?.length ?? 0) > 0),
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

// Keeps only the routes that pass ALL the named filters.
// No filter names means no filtering. Unknown names throw an error.
export function applyFilters(routes: Route[], graph: Graph, names: string[]): Route[] {
  const unknown = unknownFilters(names);
  if (unknown.length > 0) {
    throw new Error(`Unknown filters: ${unknown.join(", ")}`);
  }
  const selected = names.map((name) => filters[name]);

  return routes.filter((route) => {
    const nodes = route.map((name) => graph.nodes.get(name)!);
    return selected.every((filter) => filter(nodes));
  });
}
