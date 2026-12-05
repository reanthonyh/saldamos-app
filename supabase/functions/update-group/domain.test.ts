import assert from "node:assert/strict";
import { test } from "node:test";
import { ValidationError, validateUpdateGroupInput } from "./domain.ts";

const VALID_INPUT = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  code: " AB12 ",
  name: "  Viaje  ",
  created_at: "2026-12-05T14:00:00.000Z",
};

test("validates and normalizes group update input", () => {
  assert.deepEqual(validateUpdateGroupInput(VALID_INPUT), {
    id: "550e8400-e29b-41d4-a716-446655440000",
    code: "ab12",
    name: "Viaje",
    created_at: "2026-12-05T14:00:00.000Z",
  });
});

test("rejects an invalid RFC 4122 UUID", () => {
  assert.throws(() => validateUpdateGroupInput({ ...VALID_INPUT, id: "not-a-uuid" }), ValidationError);
});

test("rejects a code outside the alphanumeric length constraint", () => {
  assert.throws(() => validateUpdateGroupInput({ ...VALID_INPUT, code: "ab-1" }), ValidationError);
});

test("rejects an empty name with the specified message", () => {
  assert.throws(
    () => validateUpdateGroupInput({ ...VALID_INPUT, name: "   " }),
    { name: "ValidationError", message: "Ponle un nombre al grupo." },
  );
});

test("rejects an invalid timestamptz value", () => {
  assert.throws(
    () => validateUpdateGroupInput({ ...VALID_INPUT, created_at: "2026-12-05T14:00:00Z invalid" }),
    ValidationError,
  );
});
