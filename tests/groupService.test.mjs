import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { mkdtemp, writeFile, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const GROUP = { id: "g1", code: "a6ej88", name: "Viaje", created_at: "2026-12-05T00:00:00+00:00" };
const PARTICIPANTS = [
  { id: "p1", group_id: "g1", name: "Ana", created_at: "2026-12-05T00:00:00.001+00:00" },
  { id: "p2", group_id: "g1", name: "Beto", created_at: "2026-12-05T00:00:00.002+00:00" },
];
const FALLBACK = "No se pudo crear el grupo.";
const UPDATE_FALLBACK = "No se pudo actualizar el grupo.";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let base;
let server;
let service;
let calls = [];
let reply = () => json({}, 500);

globalThis.fetch = async (input, init) => {
  const headers = Object.fromEntries(new Headers(init?.headers ?? {}));
  calls.push({ url: String(input), method: init?.method ?? "GET", headers, body: init?.body ?? null });
  return reply(calls.at(-1));
};

const start = (envDir) =>
  createServer({
    configFile: false,
    root: process.cwd(),
    envDir,
    server: { middlewareMode: true },
    appType: "custom",
    logLevel: "silent",
  });

before(async () => {
  base = await mkdtemp(path.join(tmpdir(), "group-service-"));
  const envDir = path.join(base, "env");
  const emptyDir = path.join(base, "empty");
  await mkdir(envDir);
  await mkdir(emptyDir);
  await writeFile(
    path.join(envDir, ".env"),
    "VITE_SUPABASE_URL=http://127.0.0.1:9\nVITE_SUPABASE_ANON_KEY=test-key\n",
  );

  const missing = await start(emptyDir);
  await assert.rejects(() => missing.ssrLoadModule("/src/lib/supabase.ts"), {
    message: "Missing environment variable: VITE_SUPABASE_URL",
  });
  await missing.close();

  server = await start(envDir);
  service = await server.ssrLoadModule("/src/services/groupService.ts");
});

after(async () => {
  await server?.close();
  await rm(base, { recursive: true, force: true });
});

test("createGroup surfaces the exact HTTP body error (S8)", async () => {
  reply = () => json({ error: "Agrega al menos dos participantes." }, 400);
  await assert.rejects(service.createGroup({ name: "X", participants: [] }), {
    message: "Agrega al menos dos participantes.",
  });
});

test("createGroup returns the 201 body and posts the expected request (S8)", async () => {
  calls = [];
  reply = () => json({ group: GROUP, participants: PARTICIPANTS }, 201);
  const out = await service.createGroup({ name: "Viaje", participants: ["Ana", "Beto"] });
  assert.deepEqual(out, { group: GROUP, participants: PARTICIPANTS });
  assert.equal(typeof out.participants[0].created_at, "string");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "http://127.0.0.1:9/functions/v1/creat-grupo");
  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].headers.apikey, "test-key");
  assert.equal(calls[0].headers.authorization, "Bearer test-key");
  assert.equal(calls[0].body, JSON.stringify({ name: "Viaje", participants: ["Ana", "Beto"] }));
});

test("createGroup network failure uses the fallback message (A3)", async () => {
  reply = () => {
    throw new TypeError("fetch failed");
  };
  await assert.rejects(service.createGroup({ name: "X", participants: ["a", "b"] }), { message: FALLBACK });
});

test("updateGroup returns the updated group and posts the typed fields", async () => {
  calls = [];
  reply = () => json({ group: GROUP });
  const out = await service.updateGroup(GROUP);
  assert.deepEqual(out, GROUP);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "http://127.0.0.1:9/functions/v1/update-group");
  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].headers.apikey, "test-key");
  assert.equal(calls[0].body, JSON.stringify(GROUP));
});

test("updateGroup surfaces HTTP errors and falls back on network failures", async () => {
  reply = () => json({ error: "El grupo no existe." }, 404);
  await assert.rejects(service.updateGroup(GROUP), { message: "El grupo no existe." });
  reply = () => {
    throw new TypeError("fetch failed");
  };
  await assert.rejects(service.updateGroup(GROUP), { message: UPDATE_FALLBACK });
});

test("getGroupByCode normalizes the code and reads sorted participants (S9)", async () => {
  calls = [];
  reply = (r) => (r.url.includes("/rest/v1/groups") ? json([GROUP]) : json(PARTICIPANTS));
  const out = await service.getGroupByCode("  A6EJ88 ");
  assert.deepEqual(out, { group: GROUP, participants: PARTICIPANTS });
  const [u1, u2] = calls.map((c) => new URL(c.url));
  assert.equal(u1.pathname, "/rest/v1/groups");
  assert.equal(u1.searchParams.get("code"), "eq.a6ej88");
  assert.equal(u1.searchParams.get("select").replace(/\s+/g, ""), "id,code,name,created_at");
  assert.equal(u2.pathname, "/rest/v1/participants");
  assert.equal(u2.searchParams.get("group_id"), "eq.g1");
  assert.equal(u2.searchParams.get("select").replace(/\s+/g, ""), "id,group_id,name,created_at");
  assert.equal(u2.searchParams.get("order"), "created_at.asc");
});

test("getGroupByCode returns null for a missing group without querying participants (S9)", async () => {
  calls = [];
  reply = () => json([]);
  assert.equal(await service.getGroupByCode("aaaaaa"), null);
  assert.equal(calls.length, 1);
});
