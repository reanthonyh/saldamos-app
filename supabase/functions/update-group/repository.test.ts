import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { NotFoundError, type UpdateGroupInput } from "./domain.ts";
import { SupabaseGroupUpdateRepository } from "./repository.ts";

const INPUT: UpdateGroupInput = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  code: "ab12",
  name: "Viaje",
  created_at: "2026-12-05T14:00:00.000Z",
};

const GROUP = { ...INPUT };

function createRepository(responses: Response[]) {
  const requests: Array<{ url: URL; method: string; body: string | null }> = [];
  const client = createClient("http://127.0.0.1:54321", "service-role-test-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (request, init) => {
        requests.push({
          url: new URL(String(request)),
          method: init?.method ?? "GET",
          body: typeof init?.body === "string" ? init.body : null,
        });
        const response = responses.shift();
        if (!response) {
          throw new Error("No mocked response available.");
        }
        return response;
      },
    },
  });
  return { repository: new SupabaseGroupUpdateRepository(client), requests };
}

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("checks that the group exists before updating its three mutable fields", async () => {
  const { repository, requests } = createRepository([response({ id: INPUT.id }), response(GROUP)]);
  assert.deepEqual(await repository.update(INPUT), GROUP);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].method, "GET");
  assert.equal(requests[0].url.searchParams.get("id"), `eq.${INPUT.id}`);
  assert.equal(requests[1].method, "PATCH");
  assert.equal(requests[1].url.searchParams.get("id"), `eq.${INPUT.id}`);
  assert.deepEqual(JSON.parse(requests[1].body ?? "null"), {
    code: INPUT.code,
    name: INPUT.name,
    created_at: INPUT.created_at,
  });
});

test("throws NotFoundError if the group does not exist", async () => {
  const { repository, requests } = createRepository([response([])]);
  await assert.rejects(repository.update(INPUT), NotFoundError);
  assert.equal(requests.length, 1);
});

test("maps a groups.code unique violation to ValidationError", async () => {
  const { repository } = createRepository([
    response({ id: INPUT.id }),
    response({ code: "23505", message: "duplicate key value violates unique constraint" }, 409),
  ]);
  await assert.rejects(repository.update(INPUT), {
    name: "ValidationError",
    message: "El código del grupo ya está en uso.",
  });
});
