# Service Graph API

A REST API that loads a graph of the [Train Ticket](https://github.com/FudanSELab/train-ticket) microservices from a JSON file and returns the routes between services, with filters. The result is a graph structure that a client can draw directly.

Written in TypeScript with Node.js and Express.

## Running it

Requires Node.js 20 or newer.

```bash
npm install
npm start
```

The server runs on http://localhost:3000 (or the `PORT` environment variable).
Open it in a browser for a visual page that draws the routes.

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

An unknown filter returns `400`:

```json
{ "error": "Unknown filters: bla", "available": ["publicStart", "sinkEnd", "vulnerable"] }
```

### `GET /filters`

Lists the available filters: `{ "filters": ["publicStart", "sinkEnd", "vulnerable"] }`

## How it works

Each file in `src/` is one step of a pipeline:

| File          | Step                                                                  |
|---------------|-----------------------------------------------------------------------|
| `loader.ts`   | Reads the JSON and splits edges with several targets into single edges |
| `validate.ts` | Checks the nodes, and adds a placeholder for edges to unknown nodes    |
| `graph.ts`    | Builds lookup maps (nodes by name, adjacency list)                    |
| `routes.ts`   | Finds all routes with a depth-first search                            |
| `filters.ts`  | The filter registry, and applying the selected filters                |
| `response.ts` | Builds the `{ nodes, edges, routes }` response                        |
| `server.ts`   | Express server and endpoints                                          |

The first four steps run once, when the server starts. Each request only filters the precomputed routes.

## Decisions and assumptions

- **Route:** any simple path (no repeated nodes) with at least one edge, including sub-paths.
- **Sink:** kind `rds` or `sqs`. 
- **Filters are combined with AND.** OR would be a small change, since each filter is a `(nodes) => boolean` function: use `some` instead of `every`.
- **Adding a filter** is one new entry in the registry in `filters.ts`. It then works in `/routes`, `/filters` and the visual page without other changes.
- **Edges to unknown nodes** (`assurance-service` is referenced but not defined): I add a placeholder node with a warning, instead of failing or silently dropping the edges.
- **Compute all routes, then filter.** Fine for this graph (440 routes). For a large graph the number of paths can grow exponentially, so I would apply the filters during the search instead.
- **Response has `routes` as well as `nodes`/`edges`**, because edges from different routes can join into a path that isn't a real match.

## Next steps

- Automated tests for the route search and the filters.
- Compile with `tsc` for production instead of running with `tsx`.
- OR between filters, and paging for large results.
