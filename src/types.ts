// Types that describe the input JSON file as it is on disk.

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

export interface RawEdge {
  from: string;
  to: string | string[]; // the file mixes both forms
}

export interface RawGraphFile {
  nodes: RawNode[];
  edges: RawEdge[];
}

// A single directed edge, after normalization.
export interface Edge {
  from: string;
  to: string;
}
