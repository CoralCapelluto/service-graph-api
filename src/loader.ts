import { readFileSync } from "node:fs";
import { Edge, RawGraphFile, RawNode } from "./types";

export interface GraphData {
  nodes: RawNode[];
  edges: Edge[];
}

// Reads the graph JSON file and splits every multi-target edge
// into single { from, to } edges.
export function loadGraphFile(filePath: string): GraphData {
  const text = readFileSync(filePath, "utf-8");
  const raw = JSON.parse(text) as RawGraphFile;

  if (!Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) {
    throw new Error('Graph file must contain "nodes" and "edges" arrays');
  }

  const edges: Edge[] = [];
  for (const rawEdge of raw.edges) {
    if (typeof rawEdge.from !== "string") {
      throw new Error(`Edge has an invalid "from": ${JSON.stringify(rawEdge)}`);
    }
    const targets = Array.isArray(rawEdge.to) ? rawEdge.to : [rawEdge.to];
    for (const target of targets) {
      if (typeof target !== "string") {
        throw new Error(`Edge has an invalid "to": ${JSON.stringify(rawEdge)}`);
      }
      edges.push({ from: rawEdge.from, to: target });
    }
  }

  return { nodes: raw.nodes, edges };
}
