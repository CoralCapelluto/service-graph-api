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
| `graph.ts`    | Builds lookup maps (nodes by name, edges forward and backward) and a BFS helper            |
| `filters.ts`  | The filter registry: a check for a whole route, plus optional start/end hints              |
| `routes.ts`   | Depth-first search for routes, limited to given start nodes and allowed nodes              |
| `query.ts`    | The query engine: narrows the search with BFS, then runs the DFS with the filters          |
| `response.ts` | Builds the `{ nodes, edges, routes }` response                                             |
| `server.ts`   | Express server and endpoints                                                               |

The graph is built once, when the server starts. Routes are searched per request, only in the part of the graph that can match.

## Decisions and assumptions

- **Route:** any simple path (no repeated nodes) with at least one edge, including sub-paths.
- **Sink:** kind `rds` or `sqs`. The task says "rds/sql", but the data has no `sql` kind and does have an `sqs` queue, so I read it as rds/sqs (`sql` is still accepted). Placeholder nodes have kind `unknown`, so they are never sinks.
- **Filters are combined with AND.** OR would be a small change, since each filter has a `test(nodes) => boolean` function: use `some` instead of `every`.
- **Adding a filter** is one new entry in the registry in `filters.ts`. It then works in `/routes`, `/filters` and the visual page without other changes. Start/end hints are optional; a filter without them just doesn't narrow the search.
- **Invalid input** (not an object, a node without a name or kind, duplicate names) stops the server at startup with a clear error.
  An edge to an unknown node (`assurance-service` is referenced but not defined) gets a placeholder node and a warning, instead of failing or dropping the edge. A duplicate edge is kept once.
- **Search only where a match is possible.** A node can be on a matching route only if it can be reached from an allowed start (e.g. a public node) and can reach an allowed end (e.g. a sink). Two BFS passes (forward and backward, linear time) find those nodes, and the DFS runs only inside them. Every route is still checked with the filters, so the result is the same as filtering all routes; a test checks this for every filter combination. `vulnerable` gives no hint, since the vulnerable node can be anywhere on the route.
  The number of routes can still grow exponentially on a large graph, so the next step there would be a `limit` on `/routes`.
- **Response has `routes` as well as `nodes`/`edges`**, because edges from different routes can join into a path that isn't a real match.

## Note on the provided data

Selecting all three filters returns no routes, and this is correct for this file. The only public nodes are `frontend`, which only leads to `admin-basic-info-service` and the services it calls (none of them is a sink or vulnerable), and `gateway-service`, which has no edges at all.

## Next steps

- More tests: the loader, the response builder and the HTTP endpoints.
- Compile with `tsc` for production instead of running with `tsx`.
- OR between filters, and a `limit` / paging for large results.
