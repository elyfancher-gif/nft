"use client";

import { supabaseBrowser } from "@/lib/supabase/client";
import { cleanNotification, eth, timeAgo } from "@/lib/format";
import type { Notification, Transaction } from "@/lib/types";

const typeColors: Record<string, string> = {
  deposit: "text-emerald-400",
  receive: "text-emerald-400",
  sale: "text-emerald-400",
  royalty: "text-emerald-400",
  withdraw: "text-amber-400",
  send: "text-rose-400",
  buy: "text-rose-400",
  mint: "text-blue-400",
  mint_fee: "text-blue-400",
  blue_tick: "text-sky-400",
  refund: "text-emerald-400",
};

export default function TxHistory({
  txs,
  notifs,
  onChanged,
}: {
  txs: Transaction[];
  notifs: Notification[];
  onChanged: () => Promise<void>;
}) {
  async function markRead(n: Notification) {
    await supabaseBrowser().from("notifications").update({ read: true }).eq("id", n.id);
    await onChanged();
  }

  function exportCsv() {
    const header = "date,type,amount_eth,counterparty,status";
    const rows = txs.map((t) =>
      [
        new Date(t.created_at).toISOString(),
        t.type,
        t.amount_eth,
        `"${(t.counterparty ?? "").replace(/"/g, '""')}"`,
        t.status,
      ].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "transactions.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="panel-3d rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold">Transaction history</h2>
          <button
            onClick={exportCsv}
            disabled={txs.length === 0}
            className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition hover:border-accent/50 hover:text-fg disabled:opacity-50"
          >
            Export CSV
          </button>
        </div>
        {txs.length === 0 ? (
          <p className="text-sm text-muted">No transactions yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {txs.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className={`text-sm font-semibold capitalize ${typeColors[t.type] ?? "text-fg"}`}>
                    {t.type.replace(/_/g, " ")}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {[
                      t.counterparty && !/admin|treasury/i.test(t.counterparty)
                        ? cleanNotification(t.counterparty)
                        : "",
                      timeAgo(t.created_at),
                      t.status,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <span className="text-sm font-bold text-fg">{eth(t.amount_eth)} ETH</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel-3d rounded-3xl p-5">
        <h2 className="mb-4 font-bold">Notifications</h2>
        {notifs.length === 0 ? (
          <p className="text-sm text-muted">No notifications.</p>
        ) : (
          <ul className="space-y-2">
            {notifs.map((n) => (
              <li
                key={n.id}
                className={`rounded-xl border border-line px-4 py-3 text-sm ${
                  n.read ? "bg-navy/50 opacity-60" : "bg-navy"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-fg">{n.title}</p>
                    {n.message && <p className="text-muted">{cleanNotification(n.message)}</p>}
                    <p className="mt-1 text-xs text-slate-500">{timeAgo(n.created_at)}</p>
                  </div>
                  {!n.read && !n.is_broadcast && (
                    <button onClick={() => markRead(n)} className="shrink-0 text-xs text-accent hover:underline">
                      Mark read
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
