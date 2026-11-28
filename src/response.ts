import { Graph } from "./graph";
import { Route } from "./routes";
import { Edge, RawNode } from "./types";

// What the API returns: a subgraph that a client can draw directly,
// plus the routes themselves, so the client knows exactly which paths matched.
export interface GraphResponse {
  nodes: RawNode[]; // every node that appears in at least one route, once
  edges: Edge[]; // every edge that at least one route uses, once
  routes: Route[]; // each route as a list of node names, in order
}

// The whole graph, including nodes that are on no route (services with no edges, like gateway-service).
export function toFullGraphResponse(graph: Graph): { nodes: RawNode[]; edges: Edge[] } {
  return { nodes: [...graph.nodes.values()], edges: graph.edges };
}

// Turns a list of routes into a graph structure that is easy to render.
export function toGraphResponse(routes: Route[], graph: Graph): GraphResponse {
  const nodeNames = new Set<string>();
  const edgeKeys = new Set<string>(); // "from->to" strings, to skip duplicate edges
  const edges: Edge[] = [];

  for (const route of routes) {
    for (const name of route) {
      nodeNames.add(name);
    }

    // Each pair of neighbors in a route is one edge: [a, b, c] -> a->b, b->c
    for (let i = 1; i < route.length; i++) {
      const from = route[i - 1];
      const to = route[i];
      const key = `${from}->${to}`;
      if (!edgeKeys.has(key)) {
        edgeKeys.add(key);
        edges.push({ from, to });
      }
    }
  }

  const nodes = [...nodeNames].map((name) => graph.nodes.get(name)!);
  return { nodes, edges, routes };
}
