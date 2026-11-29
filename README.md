# Service Graph API

A REST API that loads a graph of the [Train Ticket](https://github.com/FudanSELab/train-ticket) microservices from a JSON file and returns the routes between services, with filters. The result is a graph structure that a client can draw directly.

Written in TypeScript with Node.js and Express.

## Running it

Requires Node.js 22 or newer.

```bash
npm install
npm start
```

The server runs on http://localhost:3000 (or the `PORT` environment variable).
Open it in a browser for a visual page that draws the routes.

`npm test` runs the tests.

## API

### `GET /routes`

Returns all routes, or only the ones that match **all** the filters given in `filters`:

```
GET /routes
GET /routes?filters=publicStart
GET /routes?filters=sinkEnd,vulnerable
```

| Filter        | Keeps routes that...                              |
|---------------|---------------------------------------------------|
| `publicStart` | start at a node with `"publicExposed": true`      |
| `sinkEnd`     | end at a sink (a node of kind `rds` or `sqs`)     |
| `vulnerable`  | have at least one node with vulnerabilities       |

Response:

```json
{
  "nodes": [
    { "name": "auth-service", "kind": "service", "vulnerabilities": [ ... ] },
    { "name": "prod-postgresdb", "kind": "rds" }
  ],
  "edges": [{ "from": "auth-service", "to": "prod-postgresdb" }],
  "routes": [["auth-service", "prod-postgresdb"]]
}
```

`nodes` and `edges` are the graph to draw (each one appears once). `routes` lists the matching routes as ordered node names.

Spaces and empty entries are ignored (`?filters=sinkEnd, vulnerable,` works). An unknown filter returns `400`:

```json
{ "error": "Unknown filters: bla", "available": ["publicStart", "sinkEnd", "vulnerable"] }
```

### `GET /graph`

Returns the whole graph as `{ nodes, edges }`, including nodes that are on no route (for example `gateway-service`, which has no edges).

### `GET /filters`

Lists the available filters: `{ "filters": ["publicStart", "sinkEnd", "vulnerable"] }`

## How it works

Each file in `src/` is one step of a pipeline:

| File          | Step                                                                                       |
|---------------|--------------------------------------------------------------------------------------------|
| `loader.ts`   | Reads the JSON, checks its shape, and splits edges with several targets into single edges |
| `validate.ts` | Checks node names and kinds, adds placeholders for unknown nodes, removes duplicate edges |
| `graph.ts`    | Builds lookup maps (nodes by name, adjacency list)                                         |
| `routes.ts`   | Finds all routes with a depth-first search                                                 |
| `filters.ts`  | The filter registry, and applying the selected filters                                     |
| `response.ts` | Builds the `{ nodes, edges, routes }` response                                             |
| `server.ts`   | Express server and endpoints                                                               |

The first four steps run once, when the server starts. Each request only filters the precomputed routes.

## Decisions and assumptions

- **Route:** any simple path (no repeated nodes) with at least one edge, including sub-paths.
- **Sink:** kind `rds` or `sqs`. The task says "rds/sql", but the data has no `sql` kind and does have an `sqs` queue, so I read it as rds/sqs (`sql` is still accepted). Placeholder nodes have kind `unknown`, so they are never sinks.
- **Filters are combined with AND.** OR would be a small change, since each filter is a `(nodes) => boolean` function: use `some` instead of `every`.
- **Adding a filter** is one new entry in the registry in `filters.ts`. It then works in `/routes`, `/filters` and the visual page without other changes.
- **Invalid input** (not an object, a node without a name or kind, duplicate names) stops the server at startup with a clear error.
  An edge to an unknown node (`assurance-service` is referenced but not defined) gets a placeholder node and a warning, instead of failing or dropping the edge. A duplicate edge is kept once.
- **Compute all routes, then filter.** Fine for this graph (440 routes). For a large graph the number of paths can grow exponentially, so I would apply the filters during the search instead.
- **Scaling (optional branch).** `main` is the submission. The [`bfs-pruning`](https://github.com/CoralCapelluto/service-graph-api/tree/bfs-pruning) branch ([diff](https://github.com/CoralCapelluto/service-graph-api/compare/main...bfs-pruning)) searches per request instead: two BFS passes find the nodes that can be on a matching route, and the DFS runs only inside them. Filters can declare optional start/end hints, so adding a filter is still one entry. Same API, and a test checks that it returns exactly the same routes as the simple approach for every filter combination.
- **Response has `routes` as well as `nodes`/`edges`**, because edges from different routes can join into a path that isn't a real match.

## Note on the provided data

Selecting all three filters returns no routes, and this is correct for this file. The only public nodes are `frontend`, which only leads to `admin-basic-info-service` and the services it calls (none of them is a sink or vulnerable), and `gateway-service`, which has no edges at all.

## Next steps

- More tests: the loader, the response builder and the HTTP endpoints.
- Compile with `tsc` for production instead of running with `tsx`.
- OR between filters, and paging for large results.
