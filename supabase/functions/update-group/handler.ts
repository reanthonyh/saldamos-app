import { NotFoundError, ValidationError, validateUpdateGroupInput, type GroupRecord } from "./domain.ts";
import type { GroupUpdateRepository } from "./repository.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "OPTIONS, POST, PATCH",
  "Content-Type": "application/json",
};

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS });
}

export function createUpdateGroupHandler(repository: GroupUpdateRepository) {
  return async function handle(request: Request): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method !== "POST" && request.method !== "PATCH") {
      return jsonResponse({ error: "Método no permitido." }, 405);
    }

    try {
      const raw: unknown = await request.json();
      const input = validateUpdateGroupInput(raw);
      const group: GroupRecord = await repository.update(input);
      return jsonResponse({ group }, 200);
    } catch (error) {
      if (error instanceof ValidationError) {
        return jsonResponse({ error: error.message }, 400);
      }

      if (error instanceof SyntaxError) {
        return jsonResponse({ error: "El cuerpo de la solicitud debe ser JSON válido." }, 400);
      }

      if (error instanceof NotFoundError) {
        return jsonResponse({ error: error.message }, 404);
      }

      console.error("Error al actualizar el grupo:", error);
      return jsonResponse({ error: "No se pudo actualizar el grupo." }, 500);
    }
  };
}
