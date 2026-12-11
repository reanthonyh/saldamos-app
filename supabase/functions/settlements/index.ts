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
type Balance = { id: string; name: string; amount: number };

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

    const groupRes = await supabaseFetch(
      "GET",
      "groups?select=id&code=eq." + encodeURIComponent(groupCode),
      {},
      undefined,
      true,
    );
    if (groupRes.status >= 400) {
      return upstreamResponse(groupRes.body, groupRes.status);
    }
    const groups = parseRows<{ id: string }>(groupRes.body);
    if (groups.length === 0) {
      return errorResponse("Group not found", 404);
    }
    const groupId = groups[0].id;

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

    // Greedy largest-debtor -> largest-creditor matching keeps the whole
    // settlement in integer cents and produces at most n-1 transfers.
    const debtors: Balance[] = [];
    const creditors: Balance[] = [];
    for (const p of participants) {
      const net = paidMap[p.id] - consumedMap[p.id];
      if (net < 0) {
        debtors.push({ id: p.id, name: p.name, amount: -net });
      } else if (net > 0) {
        creditors.push({ id: p.id, name: p.name, amount: net });
      }
    }

    const transfers = [];
    let counter = 0;
    while (debtors.length > 0 && creditors.length > 0) {
      debtors.sort((a, b) => b.amount - a.amount);
      creditors.sort((a, b) => b.amount - a.amount);
      const debtor = debtors[0];
      const creditor = creditors[0];
      const transferAmount = Math.min(debtor.amount, creditor.amount);
      transfers.push({
        id: "t" + ++counter,
        debtorName: debtor.name,
        creditorName: creditor.name,
        amountCents: transferAmount,
      });
      debtor.amount -= transferAmount;
      creditor.amount -= transferAmount;
      if (debtor.amount === 0) debtors.shift();
      if (creditor.amount === 0) creditors.shift();
    }

    return jsonResponse(transfers, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return errorResponse(message, 500);
  }
});
