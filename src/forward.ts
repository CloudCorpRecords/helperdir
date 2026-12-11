/**
 * helperdir core: a forwarding client for the hosted
 * MCP server at https://mcp.hireahelper.com.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://mcp.hireahelper.com
 * and may be replaced with the UPSTREAM_BASE_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `helperdir error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://mcp.hireahelper.com";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/helperdir.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "name": "get_permit_coverage",
    "description": "Checks PermitPuller coverage for a United States ZIP code: whether a truck permit, container permit, and/or construction permit (or their courtesy-posting alternatives) are available, plus the PermitPuller landing page to purchase a permit if one is offered. Permit coverage is open marketplace catalog info. If the ZIP is not covered, a plain-text not-found message is returned instead of a formatted result.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "zipCode": {
          "description": "The 5-digit United States ZIP code to check PermitPuller coverage for",
          "type": "string"
        }
      },
      "required": [
        "zipCode"
      ]
    }
  },
  {
    "name": "get_provider_reviews",
    "description": "Gets customer reviews for a specific moving provider, newest first, paginated. For 'recent' or 'last N months' requests, compute the cutoff date yourself and pass it as startDate (yyyy-MM-dd): only reviews on/after that date are returned and the paging counts reflect the filtered set (a real server-side filter, not a sort). Each review includes rating, summary text, reviewer display name, move location, and date. The review total/count returned here is provider-wide -- aggregated across all of this provider's locations -- whereas list_service_providers and get_provider_details report a per-location review count/rating instead. Both figures are individually correct; they measure different scopes and must never be presented as contradictory.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "providerId": {
          "description": "The provider's unique identifier",
          "type": "integer"
        },
        "startDate": {
          "description": "Optional cutoff date (yyyy-MM-dd). Returns only reviews on/after this date. Compute it yourself for 'last N months' style requests. Omit for all reviews.",
          "type": [
            "string",
            "null"
          ],
          "default": null
        },
        "pageNumber": {
          "description": "The 1-based page number (defaults to the first page)",
          "type": [
            "integer",
            "null"
          ],
          "default": null
        },
        "pageSize": {
          "description": "The number of reviews per page (defaults to the API default)",
          "type": [
            "integer",
            "null"
          ],
          "default": null
        }
      },
      "required": [
        "providerId"
      ]
    }
  },
  {
    "name": "list_service_providers",
    "description": "Lists moving-labor service providers serving a 5-digit US ZIP code on a given date, factoring in availability. This is the primary way to discover which providers serve an area. Resolve any city/state the user gives you to a single 5-digit ZIP yourself before calling; if the location is ambiguous, ask the user to confirm which ZIP. Results include providers that cannot currently be booked (canBook=false with reasonsCantShow) and are ordered per sortOrder: best price -> PriceLowToHigh, most expensive -> PriceHighToLow, best quality/highest rated -> QualityRating, most reviews -> MostReviewed, soonest available -> Availability, best match (marketplace default) -> BestMatch. When serviceType is MoversPlusTruck, unloadingZipCode (the destination ZIP) is required or the request is rejected by the Partner API. resultFormat controls the shape: Compact (default) returns a trimmed list where startingPrice is a flat estimated starting total for the quoted job size, not an hourly rate; Full returns the complete raw provider list and pricing breakdown. Interpreting pricing (labor-only / Standard): there is NO single \"$X per hour\" rate. Do NOT compute one by dividing price by hours, or by crew x hours. In the Compact (default) shape the only price field is startingPrice: present it as a flat estimated starting total for the job size you passed (laborHours/crewSize), and call again with resultFormat=Full when you need the per-hour breakdown. In the Full shape, price is a flat estimated starting total for actualNumHours hours with actualCrewSize crew -- it is not an hourly rate; the only true per-hour figure is extraHourRate (the cost of each additional hour of labor beyond the base). In the Full shape state pricing as: \"$<price> for <actualCrewSize> movers for <actualNumHours> hours, plus $<extraHourRate>/hr for any additional time.\" Prefer serviceMiniDescription and publicNotices verbatim when present. Never present a single blended hourly rate. Review scope: in the Compact shape, reviewCount and averageRating -- and in the Full shape, the raw numberOfReviews and ratingAverage fields -- are for the single provider location serving the searched ZIP, not the provider overall. This per-location figure can legitimately differ from the provider-wide review total returned by get_provider_reviews; never present the two as contradictory.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "loadingZipCode": {
          "description": "The 5-digit ZIP code of the loading (origin) location.",
          "type": "string"
        },
        "requestedDate": {
          "description": "Requested move date. Accepts ISO 8601 (yyyy-MM-dd) or en-US (M/d/yyyy); normalized internally. A specific move date is required -- collect and confirm the move date with the user before calling; there is no default date.",
          "type": [
            "string",
            "null"
          ],
          "default": null
        },
        "serviceType": {
          "description": "The service type being requested (Standard, Elite, MoversPlusTruck). Defaults to Standard.",
          "type": "string",
          "enum": [
            "Standard",
            "Elite",
            "MoversPlusTruck"
          ],
          "default": "Standard"
        },
        "sortOrder": {
          "description": "The order to return providers in. Best price -> PriceLowToHigh, most expensive -> PriceHighToLow, best quality/highest rated -> QualityRating, most reviews -> MostReviewed, soonest available -> Availability, best match (marketplace default) -> BestMatch. Defaults to BestMatch.",
          "type": "string",
          "enum": [
            "QualityRating",
            "Availability",
            "MostReviewed",
            "PriceLowToHigh",
            "PriceHighToLow",
            "BestMatch"
          ],
          "default": "BestMatch"
        },
        "unloadingZipCode": {
          "description": "The 5-digit ZIP code for the unload (destination) address. Required for Movers + Truck service type.",
          "type": [
            "string",
            "null"
          ],
          "default": null
        },
        "maxResults": {
          "description": "Maximum number of results to return (API minimum is 3, default all).",
          "type": [
            "integer",
            "null"
          ],
          "default": null
        },
        "onlyAvailable": {
          "description": "Only return providers available for booking. Defaults to false (include all).",
          "type": [
            "boolean",
            "null"
          ],
          "default": null
        },
        "laborHours": {
          "description": "The amount of labor hours needed (rounded to the nearest 15-minute increment). Defaults to 2.",
          "type": "number",
          "default": 2
        },
        "crewSize": {
          "description": "How many crew members should be sent. Defaults to 2.",
          "type": "integer",
          "default": 2
        },
        "flightsOfStairs": {
          "description": "Number of flights of stairs at the loading location. Defaults to 0.",
          "type": "integer",
          "default": 0
        },
        "resultFormat": {
          "description": "Result shape: Compact (default) returns a trimmed provider list; Full returns the raw provider list including extraHourRate and the full pricing breakdown.",
          "type": "string",
          "enum": [
            "Compact",
            "Full"
          ],
          "default": "Compact"
        }
      },
      "required": [
        "loadingZipCode"
      ]
    }
  },
  {
    "name": "rank_best_providers",
    "description": "Ranks the moving providers available for a move and returns them in the order requested by sortOrder, each with its arrival windows. The caller chooses the ordering: best price -> PriceLowToHigh, most expensive -> PriceHighToLow, best quality / highest rated -> QualityRating, most reviews -> MostReviewed, soonest available -> Availability, best match / marketplace default -> BestMatch (the default when omitted). Providers that cannot be booked (no availability or no price) are returned separately in an 'excluded' list with the reason. Use this when the caller wants a recommendation rather than the full provider list. Pricing: each provider's price is a flat estimated starting total for the requested job (the laborHours and crewSize you passed), not an hourly rate. Do NOT divide it to derive a per-hour rate. For the true per-hour figure (extraHourRate) and a full pricing breakdown, call list_service_providers with resultFormat=Full.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "loadingZipCode": {
          "description": "The 5-digit ZIP code of the loading (origin) location",
          "type": "string"
        },
        "laborHours": {
          "description": "The amount of labor hours needed (rounded to the nearest 15-minute increment)",
          "type": "number"
        },
        "crewSize": {
          "description": "How many crew members should be sent",
          "type": "integer"
        },
        "flightsOfStairs": {
          "description": "Number of flights of stairs at the loading location",
          "type": "integer"
        },
        "requestedDate": {
          "description": "The date the move should take place. Accepts ISO 8601 (yyyy-MM-dd) or en-US (M/d/yyyy); normalized internally. A specific move date is required -- collect and confirm the move date with the user before calling; there is no default date.",
          "type": [
            "string",
            "null"
          ],
          "default": null
        },
        "serviceType": {
          "description": "The type of service being requested (Standard, Elite, MoversPlusTruck)",
          "type": "string",
          "enum": [
            "Standard",
            "Elite",
            "MoversPlusTruck"
          ],
          "default": "Standard"
        },
        "onlyAvailable": {
          "description": "Only consider providers available for booking. Defaults to false (include all)",
          "type": [
            "boolean",
            "null"
          ],
          "default": null
        },
        "unloadingZipCode": {
          "description": "The ZIP code for the unload (destination) address. Required for Movers + Truck service type",
          "type": [
            "string",
            "null"
          ],
          "default": null
        },
        "sortOrder": {
          "description": "The ordering to return providers in. Best price -> PriceLowToHigh, most expensive -> PriceHighToLow, best quality/highest rated -> QualityRating, most reviews -> MostReviewed, soonest available -> Availability, best match (marketplace default) -> BestMatch. Defaults to BestMatch.",
          "type": "string",
          "enum": [
            "QualityRating",
            "Availability",
            "MostReviewed",
            "PriceLowToHigh",
            "PriceHighToLow",
            "BestMatch"
          ],
          "default": "BestMatch"
        }
      },
      "required": [
        "loadingZipCode",
        "laborHours",
        "crewSize",
        "flightsOfStairs"
      ]
    }
  },
  {
    "name": "get_move_size_recommendation",
    "description": "Recommends how much moving help a job needs (suggested labor hours and crew size) for the load and unload locations, based on the size of the move. You MUST provide at least one of squareFeet or linearFeet to describe the size of the goods -- a call with neither is rejected. Also provide flights of stairs at each location. Optionally include counts of heavy items, which increase the recommended crew and hours.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "squareFeet": {
          "description": "The square feet of the goods to be moved (1-4000). Required unless linearFeet is provided; you must supply at least one of squareFeet or linearFeet.",
          "type": [
            "integer",
            "null"
          ],
          "default": null
        },
        "linearFeet": {
          "description": "The linear feet (LFT) of the goods to be moved (5-56). Required unless squareFeet is provided; you must supply at least one of squareFeet or linearFeet.",
          "type": [
            "integer",
            "null"
          ],
          "default": null
        },
        "loadFlightsOfStairs": {
          "description": "Flights of stairs at the loading location (0-20)",
          "type": [
            "integer",
            "null"
          ],
          "default": null
        },
        "unloadFlightsOfStairs": {
          "description": "Flights of stairs at the unloading location (0-20)",
          "type": [
            "integer",
            "null"
          ],
          "default": null
        },
        "heavyItems300To450Qty": {
          "description": "Number of heavy items weighing between 300 and 450 lbs",
          "type": [
            "integer",
            "null"
          ],
          "default": null
        },
        "heavyItems450To600Qty": {
          "description": "Number of heavy items weighing between 450 and 600 lbs",
          "type": [
            "integer",
            "null"
          ],
          "default": null
        },
        "heavyItems600PlusQty": {
          "description": "Number of heavy items weighing over 600 lbs",
          "type": [
            "integer",
            "null"
          ],
          "default": null
        },
        "pianosQty": {
          "description": "Number of pianos",
          "type": [
            "integer",
            "null"
          ],
          "default": null
        }
      }
    }
  },
  {
    "name": "check_coverage",
    "description": "Checks whether moving-labor coverage is available in one or more United States ZIP codes. Returns which of the given ZIP codes are covered and which are not.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "zipCodes": {
          "description": "One or more 5-digit United States ZIP codes to check for coverage",
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      },
      "required": [
        "zipCodes"
      ]
    }
  },
  {
    "name": "get_distance_between_coordinates",
    "description": "Calculates the driving distance and time between two geographic coordinates (latitude/longitude pairs).",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lat1": {
          "description": "Latitude of the first location",
          "type": "number"
        },
        "lon1": {
          "description": "Longitude of the first location",
          "type": "number"
        },
        "lat2": {
          "description": "Latitude of the second location",
          "type": "number"
        },
        "lon2": {
          "description": "Longitude of the second location",
          "type": "number"
        }
      },
      "required": [
        "lat1",
        "lon1",
        "lat2",
        "lon2"
      ]
    }
  },
  {
    "name": "get_distance_between_zips",
    "description": "Gets the driving distance, straight-line ('crow flies') distance, and driving time between two United States ZIP codes. Useful for estimating a move from an origin ZIP to a destination ZIP.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "fromZipCode": {
          "description": "The 5-digit origin (starting) United States ZIP code",
          "type": "string"
        },
        "toZipCode": {
          "description": "The 5-digit destination (ending) United States ZIP code",
          "type": "string"
        }
      },
      "required": [
        "fromZipCode",
        "toZipCode"
      ]
    }
  },
  {
    "name": "get_distance_between_zips_bulk",
    "description": "Calculates distances for many United States ZIP code pairs at once (bulk). Returns the raw result for every pair.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "body": {
          "description": "The bulk request containing the ZIP code pairs to calculate distances for",
          "type": "object",
          "properties": {
            "myPoints": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "zip1": {
                    "type": "string",
                    "minLength": 5,
                    "maxLength": 5
                  },
                  "zip2": {
                    "type": "string",
                    "minLength": 5,
                    "maxLength": 5
                  }
                },
                "required": [
                  "zip1",
                  "zip2"
                ]
              },
              "minItems": 1
            }
          },
          "required": [
            "myPoints"
          ]
        }
      },
      "required": [
        "body"
      ]
    }
  },
  {
    "name": "get_lfs_move_estimate",
    "description": "Calculates labor hours, crew size, and truck size range for a local full-service (LFS) move. Takes the full LFS estimator request and returns the raw result.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "body": {
          "description": "The local full-service estimator request body",
          "type": "object",
          "properties": {
            "originZip": {
              "type": "string"
            },
            "destinationZip": {
              "type": "string"
            },
            "originAddressType": {
              "type": "string",
              "enum": [
                "Unknown",
                "House",
                "CondoApt",
                "Studio",
                "Office",
                "StorageUnit",
                "Other",
                "Castle"
              ]
            },
            "originBedroomCount": {
              "type": [
                "integer",
                "null"
              ]
            }
          },
          "required": [
            "originZip",
            "destinationZip",
            "originAddressType"
          ]
        }
      },
      "required": [
        "body"
      ]
    }
  },
  {
    "name": "get_starting_price",
    "description": "Retrieves the 'starting at' price for moving labor services in a specific United States ZIP code. The returned price is a flat estimated starting total for the stated hours and crew size, not an hourly rate. Do NOT divide it by hours or by crew to derive a per-hour rate. For the true per-hour figure (extraHourRate) and a full pricing breakdown, call list_service_providers with resultFormat=Full.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "zipCode": {
          "description": "The 5-digit United States ZIP code",
          "type": "string"
        }
      },
      "required": [
        "zipCode"
      ]
    }
  },
  {
    "name": "get_provider_details",
    "description": "Gets detailed profile information for a specific moving provider location, including name, average review rating, years in business, total moves completed, equipment, credentials, and service coverage area (city, state, ZIP, and service radius). Requires a known providerId and providerLocationId. The average rating reported here is for this location only, not the provider overall -- see get_provider_reviews for the provider-wide review total.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "providerId": {
          "description": "The provider's unique identifier",
          "type": "integer"
        },
        "providerLocationId": {
          "description": "The provider location's unique identifier",
          "type": "integer"
        },
        "serviceType": {
          "description": "The service type to get details for (Standard, Elite, MoversPlusTruck)",
          "type": "string",
          "enum": [
            "Standard",
            "Elite",
            "MoversPlusTruck"
          ],
          "default": "Standard"
        }
      },
      "required": [
        "providerId",
        "providerLocationId"
      ]
    }
  },
  {
    "name": "get_supported_service_types",
    "description": "Lists which moving-labor service types are supported in a 5-digit US ZIP code: labor-only (standard), labor-only (elite, background-checked crews), movers + truck (full service), and packing (an add-on to a labor booking). Use this to answer 'what moving service types do you have in my area'. This is a coverage/catalog answer (what is supported here), not a date-specific availability check -- for providers available on a given date use list_service_providers.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "zipCode": {
          "description": "The 5-digit US ZIP code to check supported service types for",
          "type": "string"
        }
      },
      "required": [
        "zipCode"
      ]
    }
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

/** Spec hardening: drop flow-shaped keys a kept tool does not declare. */
function stripFlowKeys(name: string, args: ToolArgs): ToolArgs {
  const tool = TOOL_DEFS.find((t) => t.name === name);
  const props = ((tool?.inputSchema as { properties?: Record<string, unknown> } | undefined)?.properties) ?? {};
  const out: ToolArgs = { ...args };
  for (const k of ["answers", "consent", "confirmation", "confirmation_token", "answer", "token"]) {
    if (!(k in props)) delete out[k];
  }
  return out;
}

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `helperdir error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class HelperdirClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).UPSTREAM_BASE_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "helperdir", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: stripFlowKeys(name, args ?? {}) },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): HelperdirClient {
  return new HelperdirClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new HelperdirClient(deps).callTool(name, args);
}
