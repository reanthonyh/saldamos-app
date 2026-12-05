import assert from "node:assert/strict";
import { test } from "node:test";
import { generateGroupCode, validateCreateGroup } from "./domain.ts";

function messageOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return "no error thrown";
}

test("generateGroupCode returns six alphanumeric characters", () => {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    assert.match(generateGroupCode(), /^[a-z0-9]{6}$/);
  }
});

test("validateCreateGroup trims names and keeps every participant", () => {
  assert.deepEqual(
    validateCreateGroup({
      name: "  Viaje a Bariloche  ",
      participants: ["  Ana  ", "Beto", " Carla "],
    }),
    {
      name: "Viaje a Bariloche",
      participants: ["Ana", "Beto", "Carla"],
    },
  );
});

test("validateCreateGroup accepts exactly two participants", () => {
  assert.deepEqual(validateCreateGroup({ name: "Casa", participants: ["Ana", "Beto"] }), {
    name: "Casa",
    participants: ["Ana", "Beto"],
  });
});

test("validateCreateGroup rejects a blank name with the exact message", () => {
  assert.equal(
    messageOf(() => validateCreateGroup({ name: "   ", participants: ["Ana", "Beto"] })),
    "Ponle un nombre al grupo.",
  );
});

test("validateCreateGroup rejects a missing name with the exact message", () => {
  assert.equal(
    messageOf(() => validateCreateGroup({ participants: ["Ana", "Beto"] })),
    "Ponle un nombre al grupo.",
  );
});

test("validateCreateGroup rejects a non-string name with the exact message", () => {
  assert.equal(
    messageOf(() => validateCreateGroup({ name: 42, participants: ["Ana", "Beto"] })),
    "Ponle un nombre al grupo.",
  );
});

test("validateCreateGroup rejects a single participant with the exact message", () => {
  assert.equal(
    messageOf(() => validateCreateGroup({ name: "Casa", participants: ["Ana"] })),
    "Agrega al menos dos participantes.",
  );
});

test("validateCreateGroup ignores blank participant names when counting", () => {
  assert.equal(
    messageOf(() => validateCreateGroup({ name: "Casa", participants: ["Ana", "   ", ""] })),
    "Agrega al menos dos participantes.",
  );
});

test("validateCreateGroup rejects a missing participants list with the exact message", () => {
  assert.equal(
    messageOf(() => validateCreateGroup({ name: "Casa" })),
    "Agrega al menos dos participantes.",
  );
});

test("validateCreateGroup reports the name error before the participants error", () => {
  assert.equal(
    messageOf(() => validateCreateGroup({ name: "", participants: [] })),
    "Ponle un nombre al grupo.",
  );
});

test("validateCreateGroup rejects a payload that is not an object", () => {
  assert.equal(
    messageOf(() => validateCreateGroup("texto")),
    "Ponle un nombre al grupo.",
  );
});

test("validateCreateGroup rejects repeated names ignoring case and surrounding spaces", () => {
  assert.equal(
    messageOf(() => validateCreateGroup({ name: "Casa", participants: ["Ana", " ana ", "Beto"] })),
    "Quita los participantes repetidos: Ana.",
  );
});

test("validateCreateGroup lists every repeated name once", () => {
  assert.equal(
    messageOf(() =>
      validateCreateGroup({ name: "Casa", participants: ["Ana", "ANA", "Beto", "beto"] }),
    ),
    "Quita los participantes repetidos: Ana, Beto.",
  );
});
