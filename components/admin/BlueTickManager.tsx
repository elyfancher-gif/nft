"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import BlueTickBadge from "@/components/BlueTickBadge";
import { eth, timeAgo } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { BlueTickRequest, BlueTickSettings } from "@/lib/types";

type UserSummary = {
  id: string;
  username: string;
  display_name: string | null;
  blue_tick: boolean;
  balance_eth: number;
};

type RequestRow = BlueTickRequest & { user?: UserSummary };

async function fetchAdminBlueTickData() {
  const supabase = supabaseBrowser();
  const [{ data: settings }, { data: reqs }] = await Promise.all([
    supabase
      .from("blue_tick_settings")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("blue_tick_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  const nextPrice = Number((settings as BlueTickSettings | null)?.price_eth ?? 0.1);
  const list = (reqs as BlueTickRequest[]) ?? [];
  const ids = [...new Set(list.map((r) => r.user_id))];
  let users: UserSummary[] = [];
  if (ids.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, display_name, blue_tick, balance_eth")
      .in("id", ids);
    users = (profiles as UserSummary[]) ?? [];
  }
  const userMap = new Map(users.map((u) => [u.id, u]));
  return {
    price: nextPrice,
    requests: list.map((r) => ({ ...r, user: userMap.get(r.user_id) })),
  };
}

export default function BlueTickManager() {
  const [price, setPrice] = useState(0.1);
  const [priceInput, setPriceInput] = useState("0.1");
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingPrice, setSavingPrice] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const applyData = useCallback((priceValue: number, rows: RequestRow[]) => {
    setPrice(priceValue);
    setPriceInput(String(priceValue));
    setRequests(rows);
    setLoading(false);
  }, []);

  const load = useCallback(async () => {
    const data = await fetchAdminBlueTickData();
    applyData(data.price, data.requests);
  }, [applyData]);

  useEffect(() => {
    let active = true;
    fetchAdminBlueTickData().then((data) => {
      if (active) applyData(data.price, data.requests);
    });
    return () => {
      active = false;
    };
  }, [applyData]);

  const ordered = useMemo(
    () =>
      [...requests].sort((a, b) => {
        if (a.status === "pending" && b.status !== "pending") return -1;
        if (a.status !== "pending" && b.status === "pending") return 1;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }),
    [requests]
  );

  const pendingCount = requests.filter((r) => r.status === "pending").length;

  async function savePrice() {
    const value = Number(priceInput);
    if (priceInput.trim() === "" || !Number.isFinite(value) || value < 0) {
      setMsg({ ok: false, text: "Enter a valid blue tick price of 0 ETH or more." });
      return;
    }
    setSavingPrice(true);
    setMsg(null);
    const { error } = await supabaseBrowser().rpc("set_blue_tick_price", {
      p_price: value,
    });
    setSavingPrice(false);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setMsg({ ok: true, text: `Blue tick price updated to ${eth(value)} ETH` });
    await load();
  }

  async function review(request: RequestRow, approve: boolean) {
    setBusyId(request.id);
    setMsg(null);
    const { error } = await supabaseBrowser().rpc("review_blue_tick", {
      p_request_id: request.id,
      p_approve: approve,
      p_note: notes[request.id]?.trim() || null,
    });
    setBusyId(null);
    if (error) {
      setMsg({ ok: false, text: error.message });
      return;
    }
    setMsg({
      ok: true,
      text: approve
        ? `Approved blue tick for @${request.user?.username ?? "user"}`
        : `Declined request for @${request.user?.username ?? "user"}${Number(request.price_eth) > 0 ? ` and refunded ${eth(request.price_eth)} ETH` : ""}`,
    });
    setNotes((old) => ({ ...old, [request.id]: "" }));
    await load();
  }

  const input =
    "rounded-xl border border-line bg-navy px-3 py-2 text-sm text-fg placeholder-slate-500 outline-none transition focus:border-accent";

  if (loading) {
    return <div className="panel-3d rounded-3xl p-6 text-sm text-muted">Loading blue tick requests...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="panel-3d rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">Blue tick price</h2>
            <p className="mt-1 text-xs text-muted">
              Charged from the user&apos;s platform balance when they submit a request. Declined
              requests are refunded automatically.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-line bg-navy px-3 py-2">
              <input
                suppressHydrationWarning
                type="number"
                min="0"
                step="0.0001"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                inputMode="decimal"
                className="w-24 bg-transparent text-sm font-semibold text-fg outline-none"
              />
              <span className="text-xs font-semibold text-muted">ETH</span>
            </div>
            <button
              onClick={savePrice}
              disabled={savingPrice}
              className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
            >
              {savingPrice ? "Saving..." : "Save price"}
            </button>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">
          Current price: <span className="font-semibold text-fg">{eth(price)} ETH</span> · Pending
          requests: <span className="font-semibold text-fg">{pendingCount}</span>
        </p>
      </div>

      {msg && (
        <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>
      )}

      <div className="panel-3d rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">Blue tick requests</h2>
            <p className="mt-1 text-xs text-muted">
              Review the submitted phone number manually before approving. The user must also have a
              verified email.
            </p>
          </div>
          <button
            onClick={() => void load()}
            className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-muted transition hover:border-accent/50"
          >
            Refresh
          </button>
        </div>

        {ordered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-navy/40 p-10 text-center text-sm text-muted">
            No blue tick requests yet.
          </div>
        ) : (
          <ul className="space-y-3">
            {ordered.map((r) => (
              <li
                key={r.id}
                className="rounded-2xl border border-line bg-navy/60 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-fg">
                      @{r.user?.username ?? "unknown"}
                      {r.user?.blue_tick && <BlueTickBadge size={15} />}
                      {r.user?.display_name && (
                        <span className="font-normal text-muted">({r.user.display_name})</span>
                      )}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Phone:{" "}
                      <span className="font-mono font-semibold text-fg">{r.phone_number}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      Submitted {timeAgo(r.created_at)} · Fee: {eth(r.price_eth)} ETH · Balance:{" "}
                      {eth(r.user?.balance_eth)} ETH
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${
                      r.status === "approved"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : r.status === "rejected"
                          ? "bg-rose-500/15 text-rose-400"
                          : "bg-amber-500/15 text-amber-400"
                    }`}
                  >
                    {r.status}
                  </span>
                </div>

                {r.status === "pending" ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <input
                      suppressHydrationWarning
                      value={notes[r.id] ?? ""}
                      onChange={(e) => setNotes((old) => ({ ...old, [r.id]: e.target.value }))}
                      placeholder="Optional note to user"
                      maxLength={300}
                      className={`${input} min-w-0 flex-1`}
                    />
                    <button
                      disabled={busyId === r.id}
                      onClick={() => review(r, true)}
                      className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50"
                    >
                      {busyId === r.id ? "Working..." : "Approve badge"}
                    </button>
                    <button
                      disabled={busyId === r.id}
                      onClick={() => review(r, false)}
                      className="rounded-lg border border-rose-500/40 px-3.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-50"
                    >
                      Decline & refund
                    </button>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-muted">
                    Reviewed {r.reviewed_at ? timeAgo(r.reviewed_at) : ""}
                    {r.admin_note ? ` · Note: ${r.admin_note}` : ""}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
