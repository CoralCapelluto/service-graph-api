import { routeMatches, selectFilters } from "./filters";
import { Graph, reachableFrom } from "./graph";
import { findRoutes, Route } from "./routes";

// The query engine: returns the routes that match ALL the named filters.
//
// Instead of listing every route and then filtering, it first narrows the search:
// a node can be on a matching route only if it can be reached from an allowed start node
// AND it can reach an allowed end node. Two breadth-first searches (forward from the starts,
// backward from the ends) find those nodes in linear time, and the depth-first search
// runs only inside them. Each route is still checked with the filters, so the result is
// exactly the same as filtering all routes; the hints only make the search smaller.
export function findMatchingRoutes(graph: Graph, names: string[]): Route[] {
  const selected = selectFilters(names);
  const allNodes = [...graph.nodes.values()];

  // A filter without a hint allows every node (?? true).
  const starts = allNodes
    .filter((node) => selected.every((filter) => filter.canStartAt?.(node) ?? true))
    .map((node) => node.name);
  const ends = allNodes
    .filter((node) => selected.every((filter) => filter.canEndAt?.(node) ?? true))
    .map((node) => node.name);

  const forward = reachableFrom(starts, graph.adjacency);
  const backward = reachableFrom(ends, graph.reverse);
  const allowed = new Set([...forward].filter((name) => backward.has(name)));

  return findRoutes(graph, starts, allowed, (route) => routeMatches(route, graph, selected));
}
