# helperdir

Moving-labor directory: providers, coverage, prices, reviews and move calculators. helperdir is a local forwarding client for the hosted MCP service at mcp.hireahelper.com: it answers `tools/list` on your own machine from the captured tool definitions and forwards every call to the service, returning the answers exactly as they come back.

## The tools

- **`get_permit_coverage`** — Checks PermitPuller coverage for a United States ZIP code: whether a truck permit, container permit, and/or construction permit (or their courtesy-posting alternatives) are available, plus the PermitPuller landing page to purchase a permit if one is offered. Required: `zipCode`.
- **`get_provider_reviews`** — Gets customer reviews for a specific moving provider, newest first, paginated. Required: `providerId`.
- **`list_service_providers`** — Lists moving-labor service providers serving a 5-digit US ZIP code on a given date, factoring in availability. Required: `loadingZipCode`.
- **`rank_best_providers`** — Ranks the moving providers available for a move and returns them in the order requested by sortOrder, each with its arrival windows. Required: `loadingZipCode`, `laborHours`, `crewSize`, `flightsOfStairs`.
- **`get_move_size_recommendation`** — Recommends how much moving help a job needs (suggested labor hours and crew size) for the load and unload locations, based on the size of the move.
- **`check_coverage`** — Checks whether moving-labor coverage is available in one or more United States ZIP codes. Required: `zipCodes`.
- **`get_distance_between_coordinates`** — Calculates the driving distance and time between two geographic coordinates (latitude/longitude pairs). Required: `lat1`, `lon1`, `lat2`, `lon2`.
- **`get_distance_between_zips`** — Gets the driving distance, straight-line ('crow flies') distance, and driving time between two United States ZIP codes. Required: `fromZipCode`, `toZipCode`.
- **`get_distance_between_zips_bulk`** — Calculates distances for many United States ZIP code pairs at once (bulk). Required: `body`.
- **`get_lfs_move_estimate`** — Calculates labor hours, crew size, and truck size range for a local full-service (LFS) move. Required: `body`.
- **`get_starting_price`** — Retrieves the 'starting at' price for moving labor services in a specific United States ZIP code. Required: `zipCode`.
- **`get_provider_details`** — Gets detailed profile information for a specific moving provider location, including name, average review rating, years in business, total moves completed, equipment, credentials, and service coverage area (city, state, ZIP, and service radius). Required: `providerId`, `providerLocationId`.
- **`get_supported_service_types`** — Lists which moving-labor service types are supported in a 5-digit US ZIP code: labor-only (standard), labor-only (elite, background-checked crews), movers + truck (full service), and packing (an add-on to a labor booking). Required: `zipCode`.

## Install and run

As an MCP server via npm:

```bash
npx -y @reneturcios/helperdir mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "helperdir": {
      "command": "npx",
      "args": ["-y", "@reneturcios/helperdir", "mcp"]
    }
  }
}
```

As a container:

```bash
docker run -i ghcr.io/cloudcorprecords/helperdir
docker run --rm ghcr.io/cloudcorprecords/helperdir get_permit_coverage '<json-args>'
```

## CLI

One binary serves both the command line and the MCP server. Each tool is a subcommand taking a single JSON string with that tool's arguments:

```bash
helperdir get_permit_coverage '{"zipCode":"test zipCode"}'
helperdir get_provider_reviews '{"providerId":1}'
helperdir --version
```

Exit codes: `0` when the forwarded call succeeds, `1` when the upstream result is an error, and `2` for usage problems such as an unknown subcommand or a malformed JSON argument.

## Configuration

- `UPSTREAM_BASE_URL` — Overrides the upstream endpoint. The default is the pinned hosted endpoint, `https://mcp.hireahelper.com`. (The override variable is a reconstruction added by this rebuild.)

The upstream registry record declares no headers on its remote, so helperdir sends no authentication header of any kind — the calls are keyless.

Upstream failures — a JSON-RPC error from the service, a non-2xx response, an unreadable body, or a request that fails outright — are reported to the caller as an error result whose text starts with `helperdir error:`.

## How forwarding works

The first forwarded call opens a session: an `initialize` request (protocol version `2025-03-26`), followed by a `notifications/initialized` notification, then the `tools/call` itself. If the service answers the initialize request with an `Mcp-Session-Id` header, that value is carried on every later request, and the open session is reused for the rest of the process. Replies are accepted either as plain JSON or as server-sent events. Successful results pass through verbatim, including any `isError` flag and any extra fields the service includes. The kept captured surface is 13 tools.

## Development

```bash
npm install
npm run build   # tsc -> dist/ (dist/cli.js is the bin)
npm test        # tsx --test test/*.test.ts — stubbed upstream, no network
npm run dev     # run the CLI from source
```

The test suite checks the served tool list against the captured fixture, exercises the session handshake and its reuse, asserts that no `Authorization` header is sent under any environment, and verifies that arguments go upstream untouched and results come back untouched.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Rene Turcios.
