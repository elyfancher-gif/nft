"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cleanNotification, timeAgo } from "@/lib/format";
import type { Notification } from "@/lib/types";

export default function NotificationBell() {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);

  useEffect(() => {
    if (!profile) return;
    const supabase = supabaseBrowser();
    supabase
      .from("notifications")
      .select("*")
      .or(`user_id.eq.${profile.id},is_broadcast.eq.true`)
      .order("created_at", { ascending: false })
      .limit(30)
      .then(({ data }) => setItems((data as Notification[]) ?? []));

    const channel = supabase
      .channel("notifications-bell")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications" },
        (payload) => {
          const n = payload.new as Notification;
          if (n.user_id === profile.id || n.is_broadcast) {
            setItems((prev) =>
              prev.some((x) => x.id === n.id) ? prev : [n, ...prev].slice(0, 30)
            );
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile]);

  async function markAllRead() {
    if (!profile) return;
    const ids = items.filter((n) => !n.read && n.user_id === profile.id).map((n) => n.id);
    if (ids.length === 0) return;
    await supabaseBrowser().from("notifications").update({ read: true }).in("id", ids);
    setItems((prev) => prev.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)));
  }

  if (!profile) return null;
  const unread = items.filter((n) => !n.read).length;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-label="Notifications"
        className="relative rounded-lg border border-line bg-card p-2 text-muted transition hover:border-accent/50 hover:text-fg"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="panel-3d fixed left-4 right-4 top-[calc(100%+0.5rem)] z-50 w-auto overflow-hidden rounded-2xl shadow-2xl shadow-black/50 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-sm font-bold">Notifications</p>
              <button onClick={markAllRead} className="text-xs text-accent hover:underline">
                Mark all read
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {items.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted">Nothing yet.</p>
              ) : (
                items.map((n) => (
                  <div
                    key={n.id}
                    className={`border-b border-line/60 px-4 py-3 text-sm last:border-0 ${
                      n.read ? "opacity-60" : ""
                    }`}
                  >
                    <p className="font-semibold text-fg">{n.title}</p>
                    {n.message && <p className="mt-0.5 text-xs text-muted">{cleanNotification(n.message)}</p>}
                    <p className="mt-1 text-[10px] text-slate-500">{timeAgo(n.created_at)}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
