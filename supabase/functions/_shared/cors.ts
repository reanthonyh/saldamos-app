export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-group-code",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS"
};
export function preflightResponse() {
  return new Response("ok", {
    status: 200,
    headers: corsHeaders
  });
}
export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json"
    }
  });
}
export function errorResponse(message, status) {
  return jsonResponse({
    error: message
  }, status);
}
export function upstreamResponse(body, status) {
  return new Response(body, {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json"
    }
  });
}
export function emptyResponse(status = 204) {
  return new Response(null, {
    status,
    headers: corsHeaders
  });
}
export function isPreflight(req) {
  return req.method === "OPTIONS";
}
