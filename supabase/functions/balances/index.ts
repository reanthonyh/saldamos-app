import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import {
  errorResponse,
  isPreflight,
  jsonResponse,
  preflightResponse,
  upstreamResponse,
} from "../_shared/cors.ts";

const SUPABASE_URL = "https://ocbxrdybvflwqlgedznq.supabase.co";
const ANON_KEY = "sb_publishable_WHEa68JuHSkCkyLmzZfUKQ_xlhAGci2";

type ParticipantRow = { id: string; name: string };
type ExpenseRow = { id: string; amount_cents: number; paid_by: string };
type ShareRow = { expense_id: string; participant_id: string; share_cents: number };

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

async function getGroupIdByCode(groupCode: string): Promise<string | null> {
  const res = await supabaseFetch(
    "GET",
    "groups?select=id&code=eq." + encodeURIComponent(groupCode),
    {},
    undefined,
    true,
  );
  if (res.status >= 400) return null;
  const data = parseRows<{ id: string }>(res.body);
  return data.length > 0 ? data[0].id : null;
}

serve(async (req) => {
  if (isPreflight(req)) return preflightResponse();

  try {
    if (req.method !== "GET") {
      return errorResponse("Method not allowed", 405);
    }

    const url = new URL(req.url);
    const groupCode = url.searchParams.get("groupCode");
    if (!groupCode) {
      return errorResponse("groupCode is required", 400);
    }

    const groupId = await getGroupIdByCode(groupCode);
    if (!groupId) {
      return errorResponse("Group not found", 404);
    }

    const partRes = await supabaseFetch(
      "GET",
      "participants?select=id,name&group_id=eq." + groupId,
      {},
      undefined,
      true,
    );
    if (partRes.status >= 400) {
      return upstreamResponse(partRes.body, partRes.status);
    }
    const participants = parseRows<ParticipantRow>(partRes.body);

    const expRes = await supabaseFetch(
      "GET",
      "expenses?select=id,amount_cents,paid_by&group_id=eq." + groupId,
      {},
      undefined,
      true,
    );
    if (expRes.status >= 400) {
      return upstreamResponse(expRes.body, expRes.status);
    }
    const expenses = parseRows<ExpenseRow>(expRes.body);

    // Shares only for this group's expenses: never aggregate foreign rows.
    const expenseIds = expenses.map((e) => e.id).join(",");
    let shares: ShareRow[] = [];
    if (expenseIds.length > 0) {
      const shareRes = await supabaseFetch(
        "GET",
        "expense_shares?select=expense_id,participant_id,share_cents&expense_id=in.(" +
          expenseIds + ")",
        {},
        undefined,
        true,
      );
      if (shareRes.status === 200) {
        shares = parseRows<ShareRow>(shareRes.body);
      }
    }

    // Integer cents in, integer cents out.
    const paidMap: Record<string, number> = {};
    const consumedMap: Record<string, number> = {};
    for (const p of participants) {
      paidMap[p.id] = 0;
      consumedMap[p.id] = 0;
    }
    for (const e of expenses) {
      if (e.paid_by && paidMap[e.paid_by] !== undefined) {
        paidMap[e.paid_by] += e.amount_cents;
      }
    }
    for (const s of shares) {
      if (consumedMap[s.participant_id] !== undefined) {
        consumedMap[s.participant_id] += s.share_cents;
      }
    }

    const result = participants.map((p) => ({
      participantId: p.id,
      participantName: p.name,
      amountPaidCents: paidMap[p.id] || 0,
      amountConsumedCents: consumedMap[p.id] || 0,
    }));

    return jsonResponse(result, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return errorResponse(message, 500);
  }
});
