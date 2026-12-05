import assert from "node:assert/strict";
import { test } from "node:test";
import { NotFoundError, ValidationError, type GroupRecord } from "./domain.ts";
import { createUpdateGroupHandler } from "./handler.ts";
import type { GroupUpdateRepository } from "./repository.ts";

const INPUT = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  code: "ab12",
  name: "Viaje",
  created_at: "2026-12-05T14:00:00.000Z",
};

function createHandler(update: GroupUpdateRepository["update"]) {
  return createUpdateGroupHandler({ update });
}

function request(method: string, body?: string): Request {
  return new Request("http://localhost/functions/v1/update-group", {
    method,
    headers: { "Content-Type": "application/json" },
    body,
  });
}

test("returns the updated group on success", async () => {
  const handler = createHandler(async () => INPUT satisfies GroupRecord);
  const response = await handler(request("POST", JSON.stringify(INPUT)));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { group: INPUT });
});

test("maps a missing group to 404", async () => {
  const handler = createHandler(async () => {
    throw new NotFoundError("El grupo no existe.");
  });
  const response = await handler(request("PATCH", JSON.stringify(INPUT)));
  assert.equal(response.status, 404);
});

test("maps code conflicts to 400", async () => {
  const handler = createHandler(async () => {
    throw new ValidationError("El código del grupo ya está en uso.");
  });
  const response = await handler(request("POST", JSON.stringify(INPUT)));
  assert.equal(response.status, 400);
});

test("returns 400 for invalid UUID and timestamptz inputs", async () => {
  const handler = createHandler(async () => {
    throw new Error("The repository should not be called for invalid input.");
  });
  const invalidId = await handler(request("POST", JSON.stringify({ ...INPUT, id: "invalid" })));
  const invalidTimestamp = await handler(
    request("PATCH", JSON.stringify({ ...INPUT, created_at: "not-a-timestamp" })),
  );
  assert.equal(invalidId.status, 400);
  assert.equal(invalidTimestamp.status, 400);
});

test("returns 405 for unsupported methods", async () => {
  const response = await createHandler(async () => INPUT)(request("DELETE"));
  assert.equal(response.status, 405);
});

test("handles OPTIONS with a 204 response and CORS headers", async () => {
  const response = await createHandler(async () => INPUT)(request("OPTIONS"));
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
});
