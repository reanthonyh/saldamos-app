import assert from "node:assert/strict";
import { test } from "node:test";
import { ValidationError } from "./domain.ts";
import { SupabaseGroupRepository } from "./repository.ts";

const GROUP = { id: "g-1", code: "abc234", name: "Casa", created_at: "2026-01-01T00:00:00Z" };
const PARTICIPANTS = [
  { id: "p-1", group_id: "g-1", name: "Ana", created_at: "2026-01-01T00:00:00Z" },
  { id: "p-2", group_id: "g-1", name: "Beto", created_at: "2026-01-01T00:00:00Z" },
];
const input = { name: "Casa", participants: ["Ana", "Beto"] };

function duplicateCodeError() {
  return {
    message: 'duplicate key value violates unique constraint "groups_code_key"',
    code: "23505",
  };
}

function duplicateParticipantError() {
  return {
    message: 'duplicate key value violates unique constraint "participants_group_id_name_key"',
    code: "23505",
  };
}

function fakeClient(script: {
  group: unknown[];
  participants: unknown[];
  cleanupError?: unknown;
}) {
  const calls: string[] = [];
  let groupCalls = 0;
  let participantCalls = 0;

  const pick = (list: unknown[], index: number) => list[Math.min(index, list.length - 1)];

  const client = {
    from(table: string) {
      return {
        insert() {
          calls.push(`insert:${table}`);
          const reply =
            table === "groups" ? pick(script.group, groupCalls++) : pick(script.participants, participantCalls++);
          const query = {
            then(onFulfilled: (value: unknown) => unknown) {
              return Promise.resolve(reply).then(onFulfilled);
            },
            single: () => Promise.resolve(reply),
          };
          return { select: () => query };
        },
        delete() {
          return {
            eq(column: string, value: unknown) {
              calls.push(`delete:${table}:${column}=${String(value)}`);
              return Promise.resolve({ error: script.cleanupError ?? null });
            },
          };
        },
      };
    },
  };

  return { calls, client: client as never };
}

test("creates the group and then one participants batch", async () => {
  const { client, calls } = fakeClient({
    group: [{ data: GROUP }],
    participants: [{ data: PARTICIPANTS }],
  });

  const result = await new SupabaseGroupRepository(client).create(input);

  assert.deepEqual(result, { group: GROUP, participants: PARTICIPANTS });
  assert.deepEqual(calls, ["insert:groups", "insert:participants"]);
});

test("retries a code collision with a new code and inserts participants only once", async () => {
  const { client, calls } = fakeClient({
    group: [{ error: duplicateCodeError() }, { data: GROUP }],
    participants: [{ data: PARTICIPANTS }],
  });

  let generated = 0;
  await new SupabaseGroupRepository(client, () => `code0${(generated += 1)}`).create(input);

  assert.deepEqual(calls, ["insert:groups", "insert:groups", "insert:participants"]);
  assert.equal(generated, 2);
});

test("gives up after five code collisions without touching participants", async () => {
  const { client, calls } = fakeClient({
    group: [{ error: duplicateCodeError() }],
    participants: [{ data: PARTICIPANTS }],
  });

  await assert.rejects(
    () => new SupabaseGroupRepository(client).create(input),
    /No se pudo asignar un código único al grupo/,
  );
  assert.deepEqual(calls, Array(5).fill("insert:groups"));
});

test("does not retry errors that are not unique violations", async () => {
  const { client, calls } = fakeClient({
    group: [{ error: { message: "permission denied", code: "42501" } }],
    participants: [],
  });

  await assert.rejects(() => new SupabaseGroupRepository(client).create(input), /permission denied/);
  assert.deepEqual(calls, ["insert:groups"]);
});

test("deletes exactly the created group when the participants insert fails", async () => {
  const { client, calls } = fakeClient({
    group: [{ data: GROUP }],
    participants: [{ error: { message: "fk violation", code: "23503" } }],
  });

  await assert.rejects(() => new SupabaseGroupRepository(client).create(input), /fk violation/);
  assert.deepEqual(calls, ["insert:groups", "insert:participants", "delete:groups:id=g-1"]);
});

test("reports a failing cleanup without losing the original error", async () => {
  const { client } = fakeClient({
    group: [{ data: GROUP }],
    participants: [{ error: { message: "fk violation", code: "23503" } }],
    cleanupError: { message: "denied" },
  });

  await assert.rejects(
    () => new SupabaseGroupRepository(client).create(input),
    /fk violation Limpieza fallida: denied/,
  );
});

test("maps a duplicate participant violation to a validation error and still deletes the group", async () => {
  const { client, calls } = fakeClient({
    group: [{ data: GROUP }],
    participants: [{ error: duplicateParticipantError() }],
  });

  const error = await new SupabaseGroupRepository(client).create(input).then(
    () => null,
    (caught: unknown) => caught,
  );

  assert.ok(error instanceof ValidationError);
  assert.equal(error.message, "Ya hay un participante con ese nombre.");
  assert.deepEqual(calls, ["insert:groups", "insert:participants", "delete:groups:id=g-1"]);
});
