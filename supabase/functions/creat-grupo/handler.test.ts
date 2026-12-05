import assert from "node:assert/strict";
import { test } from "node:test";
import { createGroupHandler } from "./handler.ts";
import type { CreateGroupInput } from "./domain.ts";
import type { CreateGroupResult, GroupRepository } from "./repository.ts";

const GROUP = { id: "g-1", code: "abc234", name: "Viaje", created_at: "2026-01-01T00:00:00Z" };
const PARTICIPANTS = [
  { id: "p-1", group_id: "g-1", name: "Ana", created_at: "2026-01-01T00:00:00Z" },
  { id: "p-2", group_id: "g-1", name: "Beto", created_at: "2026-01-01T00:00:00Z" },
];
const RESULT: CreateGroupResult = { group: GROUP, participants: PARTICIPANTS };

const FUNCTION_URL = "http://127.0.0.1:54321/functions/v1/creat-grupo";

function fakeRepository(reply: () => Promise<CreateGroupResult>) {
  const received: CreateGroupInput[] = [];
  const repository: GroupRepository = {
    async create(input) {
      received.push(input);
      return reply();
    },
  };
  return { received, repository };
}

function post(body: string): Request {
  return new Request(FUNCTION_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

async function bodyOf(response: Response): Promise<unknown> {
  return JSON.parse(await response.text());
}

function assertCors(response: Response) {
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal(
    response.headers.get("Access-Control-Allow-Headers"),
    "authorization, x-client-info, apikey, content-type",
  );
  assert.equal(response.headers.get("Access-Control-Allow-Methods"), "POST, OPTIONS");
}

test("answers the CORS preflight with 204 and the CORS headers", async () => {
  const { received, repository } = fakeRepository(async () => RESULT);
  const response = await createGroupHandler(repository)(
    new Request(FUNCTION_URL, { method: "OPTIONS" }),
  );

  assert.equal(response.status, 204);
  assertCors(response);
  assert.equal(await response.text(), "");
  assert.deepEqual(received, []);
});

test("rejects a non-POST method with 405, the exact message and CORS", async () => {
  const { received, repository } = fakeRepository(async () => RESULT);
  const response = await createGroupHandler(repository)(new Request(FUNCTION_URL));

  assert.equal(response.status, 405);
  assertCors(response);
  assert.deepEqual(await bodyOf(response), { error: "Método no permitido." });
  assert.deepEqual(received, []);
});

test("rejects a body that is not JSON with 400 and the exact message", async () => {
  const { received, repository } = fakeRepository(async () => RESULT);
  const response = await createGroupHandler(repository)(post("esto no es json"));

  assert.equal(response.status, 400);
  assertCors(response);
  assert.deepEqual(await bodyOf(response), {
    error: "El cuerpo de la petición no es JSON válido.",
  });
  assert.deepEqual(received, []);
});

test("rejects a blank name with 400 before touching the repository", async () => {
  const { received, repository } = fakeRepository(async () => RESULT);
  const response = await createGroupHandler(repository)(
    post(JSON.stringify({ name: "   ", participants: ["Ana", "Beto"] })),
  );

  assert.equal(response.status, 400);
  assert.deepEqual(await bodyOf(response), { error: "Ponle un nombre al grupo." });
  assert.deepEqual(received, []);
});

test("rejects fewer than two participants with 400 before touching the repository", async () => {
  const { received, repository } = fakeRepository(async () => RESULT);
  const response = await createGroupHandler(repository)(
    post(JSON.stringify({ name: "Viaje", participants: ["Ana", "  ", ""] })),
  );

  assert.equal(response.status, 400);
  assert.deepEqual(await bodyOf(response), { error: "Agrega al menos dos participantes." });
  assert.deepEqual(received, []);
});

test("rejects repeated participants with 400 before touching the repository", async () => {
  const { received, repository } = fakeRepository(async () => RESULT);
  const response = await createGroupHandler(repository)(
    post(JSON.stringify({ name: "Viaje", participants: ["Ana", " ana "] })),
  );

  assert.equal(response.status, 400);
  assert.deepEqual(await bodyOf(response), { error: "Quita los participantes repetidos: Ana." });
  assert.deepEqual(received, []);
});

test("returns 201 with the created group and writes the normalized input", async () => {
  const { received, repository } = fakeRepository(async () => RESULT);
  const response = await createGroupHandler(repository)(
    post(JSON.stringify({ name: "  Viaje  ", participants: [" Ana ", "", "Beto "] })),
  );

  assert.equal(response.status, 201);
  assertCors(response);
  assert.match(response.headers.get("Content-Type") ?? "", /^application\/json/);
  assert.deepEqual(await bodyOf(response), RESULT);
  assert.deepEqual(received, [{ name: "Viaje", participants: ["Ana", "Beto"] }]);
});

test("returns 500 with the fallback message and hides the repository error", async () => {
  const { repository } = fakeRepository(async () => {
    throw new Error("permission denied for table groups");
  });

  const logged: unknown[] = [];
  const originalConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    logged.push(args);
  };

  try {
    const response = await createGroupHandler(repository)(
      post(JSON.stringify({ name: "Viaje", participants: ["Ana", "Beto"] })),
    );

    assert.equal(response.status, 500);
    assertCors(response);
    const body = await bodyOf(response);
    assert.deepEqual(body, { error: "No se pudo crear el grupo." });
    assert.doesNotMatch(JSON.stringify(body), /permission denied/);
    assert.equal(logged.length, 1);
  } finally {
    console.error = originalConsoleError;
  }
});
