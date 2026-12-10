import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import {
  emptyResponse,
  errorResponse,
  isPreflight,
  jsonResponse,
  preflightResponse,
  upstreamResponse,
} from "../_shared/cors.ts";

const SUPABASE_URL = "https://ocbxrdybvflwqlgedznq.supabase.co";
const ANON_KEY = "sb_publishable_WHEa68JuHSkCkyLmzZfUKQ_xlhAGci2";

type ExpenseRow = {
  id: string;
  description: string;
  amount_cents: number;
  expense_date: string;
  created_at: string;
  paid_by: string;
};

async function supabaseFetch(
  method: string,
  path: string,
  extraHeaders: Record<string, string> = {},
  body?: unknown,
  preferRepresentation = false,
): Promise<{ status: number; body: string }> {
  const headers: Record<string, string> = {
    "Authorization": "Bearer " + ANON_KEY,
    "apikey": ANON_KEY,
    "Content-Type": "application/json",
    ...extraHeaders,
  };
  if (preferRepresentation) headers["Prefer"] = "return=representation";
  const res = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text };
}

function parseRows<T>(body: string): T[] {
  try {
    const parsed: unknown = JSON.parse(body);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function parseGroupCodeFromUrl(urlStr: string): string | null {
  try {
    const u = new URL(urlStr);
    return u.searchParams.get("groupCode") || null;
  } catch {
    return null;
  }
}

function parseExpenseIdFromUrl(urlStr: string): string | null {
  try {
    const u = new URL(urlStr);
    const parts = u.pathname.split("/").filter(Boolean);
    const idx = parts.indexOf("expenses");
    if (idx >= 0 && parts[idx + 1]) {
      return parts[idx + 1];
    }
    return null;
  } catch {
    return null;
  }
}

async function getGroupIdByCode(
  groupCode: string,
  xGroupCode?: string,
): Promise<string | null> {
  const res = await supabaseFetch(
    "GET",
    "groups?select=id&code=eq." + encodeURIComponent(groupCode),
    xGroupCode ? { "x-group-code": xGroupCode } : {},
    undefined,
    true,
  );
  if (res.status >= 400) return null;
  const data = parseRows<{ id: string }>(res.body);
  return data.length > 0 ? data[0].id : null;
}

async function verifyParticipantInGroup(
  participantId: string,
  groupId: string,
  xGroupCode?: string,
): Promise<boolean> {
  const res = await supabaseFetch(
    "GET",
    "participants?select=id&id=eq." + participantId + "&group_id=eq." + groupId,
    xGroupCode ? { "x-group-code": xGroupCode } : {},
    undefined,
    true,
  );
  if (res.status >= 400) return false;
  return parseRows(res.body).length > 0;
}

async function getParticipantName(
  participantId: string,
  xGroupCode?: string,
): Promise<string> {
  const res = await supabaseFetch(
    "GET",
    "participants?select=name&id=eq." + participantId,
    xGroupCode ? { "x-group-code": xGroupCode } : {},
    undefined,
    true,
  );
  if (res.status >= 400) return "Unknown";
  const data = parseRows<{ name: string }>(res.body);
  return data.length > 0 ? data[0].name : "Unknown";
}

serve(async (req) => {
  if (isPreflight(req)) return preflightResponse();

  const url = new URL(req.url);

  try {
    // ============ GET: List expenses ============
    if (req.method === "GET") {
      const groupCode = parseGroupCodeFromUrl(url.href);
      if (!groupCode) {
        return errorResponse("groupCode is required", 400);
      }
      const groupId = await getGroupIdByCode(groupCode);
      if (!groupId) {
        return errorResponse("Group not found", 404);
      }
      const expRes = await supabaseFetch(
        "GET",
        "expenses?select=id,description,amount_cents,expense_date,created_at,paid_by&group_id=eq." +
          groupId + "&order=created_at.desc",
        {},
        undefined,
        true,
      );
      if (expRes.status >= 400) {
        return upstreamResponse(expRes.body, expRes.status);
      }

      const expenses = parseRows<ExpenseRow>(expRes.body);
      const result = [];
      for (const e of expenses) {
        const shareRes = await supabaseFetch(
          "GET",
          "expense_shares?select=count&expense_id=eq." + e.id,
          {},
          undefined,
          true,
        );
        let participantCount = 0;
        if (shareRes.status === 200) {
          const countData = parseRows<{ count: number }>(shareRes.body);
          if (countData.length > 0) participantCount = countData[0].count;
        }
        const payerName = await getParticipantName(e.paid_by);
        result.push({
          id: e.id,
          description: e.description,
          payerName,
          amountCents: e.amount_cents,
          participantCount,
          createdByName: payerName,
          createdAt: e.created_at,
        });
      }
      return jsonResponse(result, 200);
    }

    // ============ POST: Create expense ============
    if (req.method === "POST") {
      const body = (await req.json()) as {
        description?: string;
        amountCents?: number;
        payerId?: string;
        splitParticipantIds?: string[];
      };
      const { description, amountCents, payerId, splitParticipantIds } = body;

      if (!description || !description.trim()) {
        return errorResponse("description is required", 400);
      }
      // Money rule: integer cents only. A float would silently split cents.
      if (
        typeof amountCents !== "number" || !Number.isInteger(amountCents) ||
        amountCents <= 0
      ) {
        return errorResponse("amountCents must be a positive integer", 400);
      }
      if (!Array.isArray(splitParticipantIds) || splitParticipantIds.length === 0) {
        return errorResponse("at least one participant required", 400);
      }
      if (!payerId) {
        return errorResponse("payerId is required", 400);
      }

      const groupCode = req.headers.get("x-group-code");
      if (!groupCode) {
        return errorResponse("x-group-code header required", 400);
      }
      const groupId = await getGroupIdByCode(groupCode, groupCode);
      if (!groupId) {
        return errorResponse("group not found", 404);
      }

      // Verify payer is a participant in this group
      if (!await verifyParticipantInGroup(payerId, groupId, groupCode)) {
        return errorResponse("payer not found in group", 400);
      }

      // Verify all split participants are in this group
      for (const pid of splitParticipantIds) {
        if (!await verifyParticipantInGroup(pid, groupId, groupCode)) {
          return errorResponse("participant not found in group: " + pid, 400);
        }
      }

      // Shares: integer cents, remainder distributed one cent per participant
      // (insertion order decides who absorbs it) so the sum is exact.
      const n = splitParticipantIds.length;
      const baseShare = Math.floor(amountCents / n);
      const remainder = amountCents % n;

      const expInsertRes = await supabaseFetch(
        "POST",
        "expenses",
        { "x-group-code": groupCode },
        {
          group_id: groupId,
          paid_by: payerId,
          description: description.trim(),
          amount_cents: amountCents,
        },
        true,
      );
      if (expInsertRes.status >= 400) {
        return upstreamResponse(expInsertRes.body, expInsertRes.status);
      }
      const expense = parseRows<ExpenseRow>(expInsertRes.body)[0];
      if (!expense) {
        return errorResponse("could not create the expense", 500);
      }

      const shareRows = splitParticipantIds.map((pid, index) => ({
        expense_id: expense.id,
        participant_id: pid,
        share_cents: baseShare + (index < remainder ? 1 : 0),
      }));
      const shareRes = await supabaseFetch(
        "POST",
        "expense_shares",
        { "x-group-code": groupCode },
        shareRows,
      );
      if (shareRes.status >= 400) {
        // Roll back the invoice so no expense ends up without shares.
        await supabaseFetch("DELETE", "expenses?id=eq." + expense.id, {
          "x-group-code": groupCode,
        });
        return upstreamResponse(shareRes.body, shareRes.status);
      }

      const payerName = await getParticipantName(payerId, groupCode);
      return jsonResponse(
        {
          expense: {
            id: expense.id,
            description: expense.description,
            payerName,
            amountCents: expense.amount_cents,
            participantCount: n,
            createdByName: payerName,
            createdAt: expense.created_at,
          },
        },
        201,
      );
    }

    // ============ DELETE: Delete expense ============
    if (req.method === "DELETE") {
      const expenseId = parseExpenseIdFromUrl(url.href);
      if (!expenseId) {
        return errorResponse("expense ID required", 400);
      }
      const groupCode = req.headers.get("x-group-code");
      if (!groupCode) {
        return errorResponse("x-group-code header required", 400);
      }
      const groupId = await getGroupIdByCode(groupCode, groupCode);
      if (!groupId) {
        return errorResponse("group not found", 404);
      }

      // Scope the lookup to the group the caller says they are in, so an id
      // from another group cannot be deleted through this function.
      const expRes = await supabaseFetch(
        "GET",
        "expenses?select=id&id=eq." + expenseId + "&group_id=eq." + groupId,
        { "x-group-code": groupCode },
        undefined,
        true,
      );
      if (parseRows(expRes.body).length === 0) {
        return errorResponse("expense not found", 404);
      }

      await supabaseFetch(
        "DELETE",
        "expense_shares?expense_id=eq." + expenseId,
        { "x-group-code": groupCode },
      );
      const delRes = await supabaseFetch(
        "DELETE",
        "expenses?id=eq." + expenseId,
        { "x-group-code": groupCode },
      );
      if (delRes.status >= 400) {
        return upstreamResponse(delRes.body, delRes.status);
      }
      return emptyResponse();
    }

    return errorResponse("Method not allowed", 405);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return errorResponse(message, 500);
  }
});
