import express from "express";
import path from "node:path";
import { filters, parseFilterNames, unknownFilters } from "./filters";
import { buildGraph } from "./graph";
import { loadGraphFile } from "./loader";
import { findMatchingRoutes } from "./query";
import { toFullGraphResponse, toGraphResponse } from "./response";
import { validateGraph } from "./validate";

// Paths are built from this file's folder (src/), not from the folder the server is started in.
const PROJECT_ROOT = path.join(__dirname, "..");
const DATA_FILE = path.join(PROJECT_ROOT, "data", "train-ticket.json");
const PUBLIC_DIR = path.join(PROJECT_ROOT, "public");
const PORT = Number(process.env.PORT ?? 3000);

// Runs once, when the server starts. If the file is broken, the server does not start.
// Only the graph is built here; routes are searched per request (see query.ts).
const graph = buildGraph(validateGraph(loadGraphFile(DATA_FILE)));

const app = express();

app.use(express.static(PUBLIC_DIR)); // the visual page, at "/"

// Example: /routes?filters=publicStart,sinkEnd
// Returns the routes that pass all the named filters. No filters returns every route.
// Bad input gets a 400 with a short JSON message (never internal details).
app.get("/routes", (req, res) => {
  const param = req.query.filters;
  if (param !== undefined && typeof param !== "string") {
    res.status(400).json({ error: "Pass filters once, comma-separated: ?filters=a,b" });
    return;
  }
  const names = parseFilterNames(param ?? "");

  const unknown = unknownFilters(names);
  if (unknown.length > 0) {
    res.status(400).json({
      error: `Unknown filters: ${unknown.join(", ")}`,
      available: Object.keys(filters),
    });
    return;
  }

  const matched = findMatchingRoutes(graph, names);
  res.json(toGraphResponse(matched, graph));
});

// The whole graph: every node (also ones with no edges) and every edge.
app.get("/graph", (req, res) => {
  res.json(toFullGraphResponse(graph));
});

// Lets a client (like the visual page) discover the filters instead of hard-coding them.
app.get("/filters", (req, res) => {
  res.json({ filters: Object.keys(filters) });
});

app.listen(PORT, () => {
  console.log(`Loaded ${graph.nodes.size} nodes and ${graph.edges.length} edges`);
  console.log(`Server listening on http://localhost:${PORT}`);
});
