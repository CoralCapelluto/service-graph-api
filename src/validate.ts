import { GraphData } from "./loader";
import { Edge, RawNode } from "./types";

// Checks the loaded graph and returns a clean copy of it.
// - Broken nodes (no name/kind, duplicate names) stop the load with an error.
// - Edges that point to an unknown node get a placeholder node, plus a warning.
// - An edge listed more than once is kept once, plus a warning
//   (otherwise every route through it would be returned twice).
export function validateGraph(data: GraphData): GraphData {
  const nodes: RawNode[] = [];
  const names = new Set<string>();

  for (const node of data.nodes) {
    if (typeof node.name !== "string" || node.name === "") {
      throw new Error(`Node is missing a "name": ${JSON.stringify(node)}`);
    }
    if (typeof node.kind !== "string" || node.kind === "") {
      throw new Error(`Node "${node.name}" is missing a "kind"`);
    }
    if (names.has(node.name)) {
      throw new Error(`Duplicate node name: "${node.name}"`);
    }
    names.add(node.name);
    nodes.push(node);
  }

  const edges: Edge[] = [];
  const edgeKeys = new Set<string>();

  for (const edge of data.edges) {
    // JSON.stringify of the pair is a safe key: it can't mix up names that contain "->" or similar
    const key = JSON.stringify([edge.from, edge.to]);
    if (edgeKeys.has(key)) {
      console.warn(`Duplicate edge ${edge.from} -> ${edge.to}; keeping one copy`);
      continue;
    }
    edgeKeys.add(key);
    edges.push(edge);

    for (const name of [edge.from, edge.to]) {
      if (!names.has(name)) {
        console.warn(
          `Edge ${edge.from} -> ${edge.to} points to unknown node "${name}"; adding a placeholder node`
        );
        nodes.push({ name, kind: "unknown", missing: true });
        names.add(name);
      }
    }
  }

  return { nodes, edges };
}
