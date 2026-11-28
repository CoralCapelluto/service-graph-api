import { Graph } from "./graph";

// A route is a list of node names, in the order the edges are followed.
export type Route = string[];

// Returns every simple route in the graph (no node repeats),
// starting from every node, including sub-routes. Each route has at least one edge.
export function findAllRoutes(graph: Graph): Route[] {
  const everyNode = [...graph.nodes.keys()];
  return findRoutes(graph, everyNode, new Set(everyNode), () => true);
}

// The same search, limited:
// - routes start only at `starts`,
// - routes only pass through nodes in `allowed`,
// - a route is saved only if `keep(route)` is true (the search still continues past it,
//   since a longer route may be kept even when this one is not).
export function findRoutes(
  graph: Graph,
  starts: string[],
  allowed: Set<string>,
  keep: (route: Route) => boolean,
): Route[] {
  const routes: Route[] = [];
  for (const start of starts) {
    if (allowed.has(start)) {
      extend(graph, [start], new Set([start]), allowed, keep, routes);
    }
  }
  return routes;
}

// Depth-first search with backtracking: grows `path` one edge at a time,
// saves a copy of each step that passes `keep`, then undoes the step to try the next neighbor.
function extend(
  graph: Graph,
  path: string[],
  visited: Set<string>,
  allowed: Set<string>,
  keep: (route: Route) => boolean,
  routes: Route[],
): void {
  const last = path[path.length - 1];
  for (const next of graph.adjacency.get(last)!) {
    if (visited.has(next) || !allowed.has(next)) {
      continue; // on this path already (a cycle), or can't be part of a matching route
    }
    path.push(next);
    visited.add(next);
    if (keep(path)) {
      routes.push([...path]);
    }
    extend(graph, path, visited, allowed, keep, routes);
    path.pop();
    visited.delete(next);
  }
}
