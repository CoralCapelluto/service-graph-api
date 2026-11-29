import { GraphData } from "./loader";
import { Edge, RawNode } from "./types";

export interface Graph {
  nodes: Map<string, RawNode>; // node name -> node details
  adjacency: Map<string, string[]>; // node name -> names of nodes it points to
  reverse: Map<string, string[]>; // node name -> names of nodes that point to it (for searching backward)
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
  const reverse = new Map<string, string[]>();

  for (const node of data.nodes) {
    nodes.set(node.name, node);
    adjacency.set(node.name, []);
    reverse.set(node.name, []);
  }

  for (const edge of data.edges) {
    adjacency.get(edge.from)!.push(edge.to);
    reverse.get(edge.to)!.push(edge.from);
  }

  return { nodes, adjacency, reverse, edges: data.edges };
}

// Breadth-first search: every node that can be reached from `starts` (including the starts),
// following `neighbors`. Pass graph.adjacency to go forward, graph.reverse to go backward.
export function reachableFrom(starts: string[], neighbors: Map<string, string[]>): Set<string> {
  const seen = new Set<string>(starts);
  const queue = [...starts];
  // Read the queue with an index instead of queue.shift(): shift() moves every remaining item
  // (O(n) each time), which would make the search quadratic. The index keeps it linear.
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    for (const next of neighbors.get(current)!) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}
