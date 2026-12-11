// Shared CORS contract for every Saldamos Edge Function.
//
// The browser blocks a cross-origin response that is missing
// Access-Control-Allow-Origin even when the request itself succeeded, so these
// headers must be present on the preflight (OPTIONS) AND on every actual
// response: success, 4xx and 5xx. See docs/edge-functions-communication.md for
// the incident that made this rule explicit.
//
// Access-Control-Allow-Headers must list every custom header a function reads
// (`x-group-code`) plus the ones the frontend client always sends
// (`authorization`, `apikey`, `content-type`, `x-client-info`).
export const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-group-code",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
};

/** Preflight answer: 200 with the CORS headers and no payload. */
export function preflightResponse(): Response {
  return new Response("ok", { status: 200, headers: corsHeaders });
}

/** JSON response that always carries the CORS headers. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** Business or transport error, same `{ error }` shape the controllers expect. */
export function errorResponse(message: string, status: number): Response {
  return jsonResponse({ error: message }, status);
}

/** Forward an upstream PostgREST body/status without losing the CORS headers. */
export function upstreamResponse(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** Success response without payload (204), still CORS-compliant. */
export function emptyResponse(status = 204): Response {
  return new Response(null, { status, headers: corsHeaders });
}

/** True when the request is the browser preflight. */
export function isPreflight(req: Request): boolean {
  return req.method === "OPTIONS";
}
