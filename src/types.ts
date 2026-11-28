// Types for the graph data: nodes as they appear in the input file, and single edges.

export interface Vulnerability {
  file: string;
  severity: string;
  message: string;
  metadata?: Record<string, string>;
}

export interface RawNode {
  name: string;
  kind: string; // e.g. "service", "rds", "sqs"
  language?: string;
  path?: string;
  publicExposed?: boolean;
  vulnerabilities?: Vulnerability[];
  metadata?: Record<string, string>;
  missing?: boolean; // set by validation on placeholder nodes, never in the file
}

// A single directed edge. In the file "to" can also be an array; loader.ts splits those.
export interface Edge {
  from: string;
  to: string;
}
