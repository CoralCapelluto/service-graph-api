import { Graph } from "./graph";

// A route is a list of node names, in the order the edges are followed.
export type Route = string[];

// Returns every simple route in the graph (no node repeats),
// starting from every node, including sub-routes. Each route has at least one edge.
export function findAllRoutes(graph: Graph): Route[] {
  const routes: Route[] = [];
  for (const start of graph.nodes.keys()) {
    extend(graph, [start], new Set([start]), routes);
  }
  return routes;
}

// Depth-first search with backtracking: grows `path` one edge at a time,
// saves a copy of each step, then undoes the step to try the next neighbor.
function extend(graph: Graph, path: string[], visited: Set<string>, routes: Route[]): void {
  const last = path[path.length - 1];
  for (const next of graph.adjacency.get(last)!) {
    if (visited.has(next)) {
      continue; // already on this path: following it would create a cycle
    }
    path.push(next);
    visited.add(next);
    routes.push([...path]);
    extend(graph, path, visited, routes);
    path.pop();
    visited.delete(next);
  }
}
