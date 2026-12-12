import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { errorResponse, isPreflight, jsonResponse, preflightResponse, upstreamResponse } from "../_shared/cors.ts";
const SUPABASE_URL = "https://ocbxrdybvflwqlgedznq.supabase.co";
const ANON_KEY = "sb_publishable_WHEa68JuHSkCkyLmzZfUKQ_xlhAGci2";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ANON_KEY;
const RECEIPT_BUCKET = "settlement-receipts";
const RECEIPT_PUBLIC_PREFIX = `${SUPABASE_URL}/storage/v1/object/public/${RECEIPT_BUCKET}/`;
async function supabaseFetch(method, path, extraHeaders = {}, body, preferRepresentation = false) {
  const headers = {
    "Authorization": "Bearer " + SERVICE_ROLE_KEY,
    "apikey": SERVICE_ROLE_KEY,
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
function parseRows(body) {
  try {
    const parsed = JSON.parse(body);
    return Array.isArray(parsed) ? parsed : [];
  } catch  {
    return [];
  }
}
function parseSettlementIdFromUrl(urlStr) {
  try {
    const parts = new URL(urlStr).pathname.split("/").filter(Boolean);
    const index = parts.indexOf("settlements");
    return index >= 0 && parts[index + 1] ? parts[index + 1] : null;
  } catch  {
    return null;
  }
}
async function parseBody(req) {
  try {
    const parsed = await req.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed;
    }
    return null;
  } catch  {
    return null;
  }
}
async function getGroupIdByCode(groupCode) {
  const res = await supabaseFetch("GET", "groups?select=id&code=eq." + encodeURIComponent(groupCode), {}, undefined, true);
  if (res.status >= 400) return null;
  const rows = parseRows(res.body);
  return rows.length > 0 ? rows[0].id : null;
}
async function verifyParticipantInGroup(participantId, groupId) {
  const res = await supabaseFetch("GET", "participants?select=id&id=eq." + encodeURIComponent(participantId) + "&group_id=eq." + groupId, {}, undefined, true);
  if (res.status >= 400) return false;
  return parseRows(res.body).length > 0;
}
function isSettlementStatus(value) {
  return value === "OWE" || value === "PAID";
}
function isValidImageUrl(value) {
  if (value === null) return true;
  return typeof value === "string" && value.startsWith(RECEIPT_PUBLIC_PREFIX);
}
function hasOwn(body, key) {
  return Object.prototype.hasOwnProperty.call(body, key);
}
function transferKey(fromParticipantId, toParticipantId, amountCents) {
  return `${fromParticipantId}|${toParticipantId}|${amountCents}`;
}
function toSettlementDto(row) {
  return {
    id: row.id,
    fromParticipantId: row.from_participant_id,
    toParticipantId: row.to_participant_id,
    amountCents: row.amount_cents,
    status: row.status,
    imageUrl: row.image_url,
    createdAt: row.created_at ?? null
  };
}
serve(async (req)=>{
  if (isPreflight(req)) return preflightResponse();
  const url = new URL(req.url);
  try {
    if (req.method === "GET") {
      const groupCode = req.headers.get("x-group-code")?.trim() || url.searchParams.get("groupCode")?.trim();
      if (!groupCode) {
        return errorResponse("x-group-code header required", 400);
      }
      const groupId = await getGroupIdByCode(groupCode);
      if (!groupId) {
        return errorResponse("Group not found", 404);
      }
      const partRes = await supabaseFetch("GET", "participants?select=id,name&group_id=eq." + groupId, {}, undefined, true);
      if (partRes.status >= 400) {
        return upstreamResponse(partRes.body, partRes.status);
      }
      const participants = parseRows(partRes.body);
      const expRes = await supabaseFetch("GET", "expenses?select=id,amount_cents,paid_by&group_id=eq." + groupId, {}, undefined, true);
      if (expRes.status >= 400) {
        return upstreamResponse(expRes.body, expRes.status);
      }
      const expenses = parseRows(expRes.body);
      const expenseIds = expenses.map((expense)=>expense.id).join(",");
      let shares = [];
      if (expenseIds.length > 0) {
        const shareRes = await supabaseFetch("GET", "expense_shares?select=expense_id,participant_id,share_cents&expense_id=in.(" + expenseIds + ")", {}, undefined, true);
        if (shareRes.status === 200) {
          shares = parseRows(shareRes.body);
        }
      }
      const settlementRes = await supabaseFetch("GET", "settlements?select=id,from_participant_id,to_participant_id,amount_cents,status,image_url,created_at&group_id=eq." + groupId, {}, undefined, true);
      if (settlementRes.status >= 400) {
        return upstreamResponse(settlementRes.body, settlementRes.status);
      }
      const savedSettlements = parseRows(settlementRes.body);
      const savedByKey = new Map();
      for (const saved of savedSettlements){
        savedByKey.set(transferKey(saved.from_participant_id, saved.to_participant_id, saved.amount_cents), saved);
      }
      const paidMap = {};
      const consumedMap = {};
      for (const participant of participants){
        paidMap[participant.id] = 0;
        consumedMap[participant.id] = 0;
      }
      for (const expense of expenses){
        if (expense.paid_by && paidMap[expense.paid_by] !== undefined) {
          paidMap[expense.paid_by] += expense.amount_cents;
        }
      }
      for (const share of shares){
        if (consumedMap[share.participant_id] !== undefined) {
          consumedMap[share.participant_id] += share.share_cents;
        }
      }
      const debtors = [];
      const creditors = [];
      for (const participant of participants){
        const net = paidMap[participant.id] - consumedMap[participant.id];
        if (net < 0) {
          debtors.push({
            id: participant.id,
            name: participant.name,
            amount: -net
          });
        } else if (net > 0) {
          creditors.push({
            id: participant.id,
            name: participant.name,
            amount: net
          });
        }
      }
      const transfers = [];
      let counter = 0;
      while(debtors.length > 0 && creditors.length > 0){
        debtors.sort((a, b)=>b.amount - a.amount);
        creditors.sort((a, b)=>b.amount - a.amount);
        const debtor = debtors[0];
        const creditor = creditors[0];
        const transferAmount = Math.min(debtor.amount, creditor.amount);
        const saved = savedByKey.get(transferKey(debtor.id, creditor.id, transferAmount));
        transfers.push({
          id: "t" + ++counter,
          debtorName: debtor.name,
          creditorName: creditor.name,
          amountCents: transferAmount,
          fromParticipantId: debtor.id,
          toParticipantId: creditor.id,
          settlementId: saved ? saved.id : null,
          status: saved ? saved.status : "OWE",
          imageUrl: saved ? saved.image_url : null
        });
        debtor.amount -= transferAmount;
        creditor.amount -= transferAmount;
        if (debtor.amount === 0) debtors.shift();
        if (creditor.amount === 0) creditors.shift();
      }
      return jsonResponse(transfers, 200);
    }
    if (req.method === "POST") {
      const groupCode = req.headers.get("x-group-code")?.trim();
      if (!groupCode) {
        return errorResponse("x-group-code header required", 400);
      }
      const body = await parseBody(req);
      if (!body) {
        return errorResponse("invalid JSON body", 400);
      }
      const fromParticipantId = body.fromParticipantId;
      const toParticipantId = body.toParticipantId;
      const amountCents = body.amountCents;
      const status = body.status === undefined ? "OWE" : body.status;
      const imageUrl = body.imageUrl === undefined ? null : body.imageUrl;
      if (typeof fromParticipantId !== "string" || !fromParticipantId) {
        return errorResponse("fromParticipantId is required", 400);
      }
      if (typeof toParticipantId !== "string" || !toParticipantId) {
        return errorResponse("toParticipantId is required", 400);
      }
      if (fromParticipantId === toParticipantId) {
        return errorResponse("participants must differ", 400);
      }
      if (typeof amountCents !== "number" || !Number.isInteger(amountCents) || amountCents <= 0) {
        return errorResponse("amountCents must be a positive integer", 400);
      }
      if (!isSettlementStatus(status)) {
        return errorResponse("status must be OWE or PAID", 400);
      }
      if (!isValidImageUrl(imageUrl)) {
        return errorResponse("imageUrl must be null or a settlement-receipts public URL", 400);
      }
      const groupId = await getGroupIdByCode(groupCode);
      if (!groupId) {
        return errorResponse("Group not found", 404);
      }
      if (!await verifyParticipantInGroup(fromParticipantId, groupId)) {
        return errorResponse("fromParticipantId not found in group", 400);
      }
      if (!await verifyParticipantInGroup(toParticipantId, groupId)) {
        return errorResponse("toParticipantId not found in group", 400);
      }
      const insertRes = await supabaseFetch("POST", "settlements", {
        "x-group-code": groupCode
      }, {
        group_id: groupId,
        from_participant_id: fromParticipantId,
        to_participant_id: toParticipantId,
        amount_cents: amountCents,
        status,
        image_url: imageUrl
      }, true);
      if (insertRes.status >= 400) {
        return upstreamResponse(insertRes.body, insertRes.status);
      }
      const settlement = parseRows(insertRes.body)[0];
      if (!settlement) {
        return errorResponse("could not create the settlement", 500);
      }
      return jsonResponse({
        settlement: toSettlementDto(settlement)
      }, 201);
    }
    if (req.method === "PATCH") {
      const settlementId = parseSettlementIdFromUrl(url.href);
      if (!settlementId) {
        return errorResponse("settlement ID required", 400);
      }
      const groupCode = req.headers.get("x-group-code")?.trim();
      if (!groupCode) {
        return errorResponse("x-group-code header required", 400);
      }
      const body = await parseBody(req);
      if (!body) {
        return errorResponse("invalid JSON body", 400);
      }
      const update = {};
      if (hasOwn(body, "status")) {
        if (!isSettlementStatus(body.status)) {
          return errorResponse("status must be OWE or PAID", 400);
        }
        update.status = body.status;
      }
      if (hasOwn(body, "imageUrl")) {
        if (!isValidImageUrl(body.imageUrl)) {
          return errorResponse("imageUrl must be null or a settlement-receipts public URL", 400);
        }
        update.image_url = body.imageUrl;
      }
      if (Object.keys(update).length === 0) {
        return errorResponse("status or imageUrl is required", 400);
      }
      const groupId = await getGroupIdByCode(groupCode);
      if (!groupId) {
        return errorResponse("Group not found", 404);
      }
      const existingRes = await supabaseFetch("GET", "settlements?select=id&id=eq." + encodeURIComponent(settlementId) + "&group_id=eq." + groupId, {
        "x-group-code": groupCode
      }, undefined, true);
      if (existingRes.status >= 400) {
        return upstreamResponse(existingRes.body, existingRes.status);
      }
      if (parseRows(existingRes.body).length === 0) {
        return errorResponse("settlement not found", 404);
      }
      const updateRes = await supabaseFetch("PATCH", "settlements?id=eq." + encodeURIComponent(settlementId) + "&group_id=eq." + groupId, {
        "x-group-code": groupCode
      }, update, true);
      if (updateRes.status >= 400) {
        return upstreamResponse(updateRes.body, updateRes.status);
      }
      const settlement = parseRows(updateRes.body)[0];
      if (!settlement) {
        return errorResponse("could not update the settlement", 500);
      }
      return jsonResponse({
        settlement: toSettlementDto(settlement)
      }, 200);
    }
    return errorResponse("Method not allowed", 405);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return errorResponse(message, 500);
  }
});
