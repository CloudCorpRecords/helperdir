# Changelog

## 0.1.0 (2026-12-10)

- First release: a forwarding client for the hosted com.hireahelper/mcp MCP server (v1.2.0). All captured tools are answered locally for tools/list, and every tools/call is forwarded upstream over a streamable-HTTP JSON-RPC session (initialize, notifications/initialized, tools/call, honouring the Mcp-Session-Id header when the upstream issues one).
- Tools: `get_permit_coverage`, `get_provider_reviews`, `list_service_providers`, `rank_best_providers`, `get_move_size_recommendation`, `check_coverage`, `get_distance_between_coordinates`, `get_distance_between_zips`, `get_distance_between_zips_bulk`, `get_lfs_move_estimate`, `get_starting_price`, `get_provider_details`, `get_supported_service_types` — the kept captured surface, 13 tools.
- Upstream results pass through verbatim, including the isError flag; upstream failures surface as `helperdir error:` text results.
- One bin serves the CLI (one subcommand per tool, plus `--version`) and the stdio MCP server (`mcp` subcommand). The registry record declares no headers on the remote, so no auth header is ever sent.
