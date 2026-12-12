import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { emptyResponse, errorResponse, isPreflight, jsonResponse, preflightResponse, upstreamResponse } from "../_shared/cors.ts";
const SUPABASE_URL = "https://ocbxrdybvflwqlgedznq.supabase.co";
const ANON_KEY = "sb_publishable_WHEa68JuHSkCkyLmzZfUKQ_xlhAGci2";
async function supabaseFetch(method, path, extraHeaders = {}, body, preferRepresentation = false) {
  const headers = {
    "Authorization": "Bearer " + ANON_KEY,
    "apikey": ANON_KEY,
    "Content-Type": "application/json",
    ...extraHeaders
  };
  if (preferRepresentation) headers["Prefer"] = "return=representation";
  const res = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  return {
    status: res.status,
    body: text
  };
}
function parsePathParts(urlStr) {
  try {
    const u = new URL(urlStr);
    return u.pathname.split("/").filter(Boolean);
  } catch  {
    return [];
  }
}
function parseRows(body) {
  try {
    const parsed = JSON.parse(body);
    return Array.isArray(parsed) ? parsed : [];
  } catch  {
    return [];
  }
}
async function getGroupByCode(groupCode) {
  const res = await supabaseFetch("GET", "groups?select=id,code,name&code=eq." + encodeURIComponent(groupCode), {}, undefined, true);
  if (res.status >= 400) return null;
  const rows = parseRows(res.body);
  return rows.length > 0 ? rows[0] : null;
}
async function getGroupIdByCode(groupCode) {
  const group = await getGroupByCode(groupCode);
  return group ? group.id : null;
}
async function verifyLeader(participantId, groupCode) {
  const groupId = await getGroupIdByCode(groupCode);
  if (!groupId) return false;
  const res = await supabaseFetch("GET", "participants?select=id&group_id=eq." + groupId + "&order=created_at.asc&limit=1", {}, undefined, true);
  if (res.status >= 400) return false;
  const rows = parseRows(res.body);
  return rows.length > 0 && rows[0].id === participantId;
}
function randomGroupCode() {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, (b)=>b.toString(16).padStart(2, "0")).join("");
}
serve(async (req)=>{
  if (isPreflight(req)) return preflightResponse();
  try {
    const parts = parsePathParts(req.url);
    const groupsIdx = parts.indexOf("groups");
    const rest = groupsIdx >= 0 ? parts.slice(groupsIdx + 1) : [];
    if (req.method === "POST" && rest.length === 0) {
      const { name, participants } = await req.json();
      if (!name || !name.trim()) {
        return errorResponse("name is required", 400);
      }
      if (!Array.isArray(participants) || participants.length < 2) {
        return errorResponse("at least 2 participants required", 400);
      }
      const code = randomGroupCode();
      const groupRes = await supabaseFetch("POST", "groups", {}, {
        code,
        name: name.trim()
      }, true);
      if (groupRes.status >= 400) {
        return upstreamResponse(groupRes.body, groupRes.status);
      }
      const group = parseRows(groupRes.body)[0];
      if (!group) {
        return errorResponse("could not create the group", 500);
      }
      const cleaned = participants.map((p)=>typeof p === "string" ? p.trim() : "").filter(Boolean);
      const partRows = cleaned.map((p)=>({
          group_id: group.id,
          name: p
        }));
      const partRes = await supabaseFetch("POST", "participants", {
        "x-group-code": code
      }, partRows);
      if (partRes.status >= 400) {
        await supabaseFetch("DELETE", "groups?id=eq." + group.id, {
          "x-group-code": code
        });
        return upstreamResponse(partRes.body, partRes.status);
      }
      return jsonResponse({
        group: {
          code: group.code,
          name: group.name,
          participants: cleaned
        }
      }, 201);
    }
    if (req.method === "GET" && rest.length === 1 && rest[0] === "recent") {
      const res = await supabaseFetch("GET", "groups?select=code,name&order=created_at.desc&limit=10", {}, undefined, true);
      if (res.status >= 400) {
        return upstreamResponse(res.body, res.status);
      }
      return jsonResponse(parseRows(res.body), 200);
    }
    if (req.method === "DELETE" && rest.length === 1 && rest[0] !== "recent") {
      const code = rest[0];
      const group = await getGroupByCode(code);
      if (!group) {
        return errorResponse("Group not found", 404);
      }
      const deleteRes = await supabaseFetch("DELETE", "groups?id=eq." + encodeURIComponent(group.id), {
        "x-group-code": code
      }, undefined, true);
      if (deleteRes.status >= 400) {
        return upstreamResponse(deleteRes.body, deleteRes.status);
      }
      if (parseRows(deleteRes.body).length === 0) {
        return errorResponse("Group not found", 404);
      }
      return emptyResponse();
    }
    if (req.method === "GET" && rest.length === 1) {
      const group = await getGroupByCode(rest[0]);
      if (!group) {
        return errorResponse("Group not found", 404);
      }
      const partRes = await supabaseFetch("GET", "participants?select=id,name&group_id=eq." + group.id + "&order=name.asc", {}, undefined, true);
      if (partRes.status >= 400) {
        return upstreamResponse(partRes.body, partRes.status);
      }
      const participants = parseRows(partRes.body).map((p)=>({
          id: p.id,
          name: p.name
        }));
      return jsonResponse({
        group: {
          code: group.code,
          name: group.name,
          participants
        }
      }, 200);
    }
    if (req.method === "POST" && rest.length === 2 && rest[1] === "join") {
      const code = rest[0];
      const group = await getGroupByCode(code);
      if (!group) {
        return errorResponse("Group not found", 404);
      }
      const partRes = await supabaseFetch("GET", "participants?select=name&group_id=eq." + group.id + "&order=name.asc", {}, undefined, true);
      const participants = parseRows(partRes.body).map((p)=>p.name);
      return jsonResponse({
        group: {
          code: group.code,
          name: group.name,
          participants
        }
      }, 200);
    }
    if (req.method === "POST" && rest.length === 2 && rest[1] === "regenerate") {
      const code = rest[0];
      const body = await req.json();
      const leaderId = body.leaderParticipantId;
      if (!leaderId) {
        return errorResponse("leaderParticipantId is required", 400);
      }
      if (!await verifyLeader(leaderId, code)) {
        return errorResponse("Solo el lider puede regenerar el codigo", 403);
      }
      const updRes = await supabaseFetch("PATCH", "groups?code=eq." + encodeURIComponent(code), {
        "x-group-code": code
      }, {
        code: randomGroupCode()
      }, true);
      if (updRes.status >= 400) {
        return upstreamResponse(updRes.body, updRes.status);
      }
      const updated = parseRows(updRes.body)[0];
      if (!updated) {
        return errorResponse("could not regenerate the group code", 500);
      }
      return jsonResponse({
        group: {
          code: updated.code,
          name: updated.name
        }
      }, 200);
    }
    if (req.method === "POST" && rest.length === 2 && rest[1] === "delegate") {
      const code = rest[0];
      const body = await req.json();
      const currentLeaderId = body.currentLeaderId;
      const newLeaderId = body.newLeaderId;
      if (!currentLeaderId || !newLeaderId) {
        return errorResponse("currentLeaderId and newLeaderId are required", 400);
      }
      if (!await verifyLeader(currentLeaderId, code)) {
        return errorResponse("Solo el lider puede delegar el liderazgo", 403);
      }
      const groupId = await getGroupIdByCode(code);
      if (!groupId) {
        return errorResponse("Group not found", 404);
      }
      const chkRes = await supabaseFetch("GET", "participants?select=id&id=eq." + newLeaderId + "&group_id=eq." + groupId, {}, undefined, true);
      if (parseRows(chkRes.body).length === 0) {
        return errorResponse("New leader is not a participant", 400);
      }
      const group = await getGroupByCode(code);
      return jsonResponse({
        group: {
          code: group ? group.code : code,
          name: group ? group.name : code,
          leaderId: newLeaderId
        }
      }, 200);
    }
    return errorResponse("Not found", 404);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return errorResponse(message, 500);
  }
});
