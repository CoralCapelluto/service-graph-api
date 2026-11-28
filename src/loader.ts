import { readFileSync } from "node:fs";
import { Edge, RawNode } from "./types";

export interface GraphData {
  nodes: RawNode[];
  edges: Edge[];
}

// True for a real object: not null, not an array, not a string or number.
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Reads the graph JSON file, checks its shape, and splits every multi-target edge
// into single { from, to } edges.
// This checks only the shape (is it an object?). The fields of each node
// (name, kind, duplicates) are checked in validate.ts.
export function loadGraphFile(filePath: string): GraphData {
  const text = readFileSync(filePath, "utf-8");
  // JSON.parse can return anything (null, a number, an array...), so the type is unknown
  // until it is checked. No field is read before its check.
  const raw: unknown = JSON.parse(text);

  if (!isObject(raw)) {
    throw new Error("Graph file must be a JSON object");
  }
  if (!Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) {
    throw new Error('Graph file must contain "nodes" and "edges" arrays');
  }

  raw.nodes.forEach((node, i) => {
    if (!isObject(node)) {
      throw new Error(`nodes[${i}] is not an object: ${JSON.stringify(node)}`);
    }
  });

  const edges: Edge[] = [];
  raw.edges.forEach((rawEdge, i) => {
    if (!isObject(rawEdge)) {
      throw new Error(`edges[${i}] is not an object: ${JSON.stringify(rawEdge)}`);
    }
    const from = rawEdge.from;
    if (typeof from !== "string") {
      throw new Error(`edges[${i}] has an invalid "from": ${JSON.stringify(rawEdge)}`);
    }
    const targets = Array.isArray(rawEdge.to) ? rawEdge.to : [rawEdge.to];
    for (const target of targets) {
      if (typeof target !== "string") {
        throw new Error(`edges[${i}] has an invalid "to": ${JSON.stringify(rawEdge)}`);
      }
      edges.push({ from, to: target });
    }
  });

  // Every node is an object now; its name and kind are checked next, in validateGraph().
  return { nodes: raw.nodes as RawNode[], edges };
}
