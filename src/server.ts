import express from "express";
import { applyFilters, filters, unknownFilters } from "./filters";
import { buildGraph } from "./graph";
import { loadGraphFile } from "./loader";
import { toGraphResponse } from "./response";
import { findAllRoutes } from "./routes";
import { validateGraph } from "./validate";

const DATA_FILE = "data/train-ticket.json";
const PORT = Number(process.env.PORT ?? 3000);

// Runs once, when the server starts. If the file is broken, the server does not start.
const graph = buildGraph(validateGraph(loadGraphFile(DATA_FILE)));
const allRoutes = findAllRoutes(graph);

const app = express();

// Serves the files in the "public" folder (the visual demo page at "/").
app.use(express.static("public"));

// GET /routes?filters=publicStart,sinkEnd
// Returns the routes that pass all the named filters. No filters returns every route.
// Bad input gets a 400 with a short JSON message (never internal details).
app.get("/routes", (req, res) => {
  const param = req.query.filters;
  if (param !== undefined && typeof param !== "string") {
    res.status(400).json({ error: "Pass filters once, comma-separated: ?filters=a,b" });
    return;
  }
  const names = param ? param.split(",") : [];

  const unknown = unknownFilters(names);
  if (unknown.length > 0) {
    res.status(400).json({
      error: `Unknown filters: ${unknown.join(", ")}`,
      available: Object.keys(filters),
    });
    return;
  }

  const matched = applyFilters(allRoutes, graph, names);
  res.json(toGraphResponse(matched, graph));
});

// GET /filters
// Lists the filter names that /routes accepts.
app.get("/filters", (req, res) => {
  res.json({ filters: Object.keys(filters) });
});

app.listen(PORT, () => {
  console.log(`Loaded ${graph.nodes.size} nodes and ${allRoutes.length} routes`);
  console.log(`Server listening on http://localhost:${PORT}`);
});
