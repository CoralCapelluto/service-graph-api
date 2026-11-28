import { GraphData } from "./loader";
import { Edge, RawNode } from "./types";

export interface Graph {
  nodes: Map<string, RawNode>; // node name -> node details
  adjacency: Map<string, string[]>; // node name -> names of nodes it points to
  edges: Edge[];
}

// One string per edge, for finding duplicates with a Set (a Set compares objects by reference).
// JSON.stringify keeps the two names apart, even if a name contains "->".
export function edgeKey(from: string, to: string): string {
  return JSON.stringify([from, to]);
}

// Builds lookup maps from validated graph data.
// Assumes validateGraph() already ran, so every edge endpoint is a known node.
export function buildGraph(data: GraphData): Graph {
  const nodes = new Map<string, RawNode>();
  const adjacency = new Map<string, string[]>();

  for (const node of data.nodes) {
    nodes.set(node.name, node);
    adjacency.set(node.name, []);
  }

  for (const edge of data.edges) {
    adjacency.get(edge.from)!.push(edge.to);
  }

  return { nodes, adjacency, edges: data.edges };
}
