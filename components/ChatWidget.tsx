"use client";

import { useEffect, useRef, useState } from "react";
import { botReply } from "@/lib/support-bot";
import { SUPPORT_TELEGRAM, SUPPORT_WHATSAPP } from "@/lib/config";

type Msg = { from: "bot" | "user"; text: string; human?: boolean; chips?: string[] };

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      from: "bot",
      text: "Hi! I'm the support assistant. Ask me anything about minting, wallets, deposits or offers.",
      chips: ["How do I mint an NFT?", "How do I deposit ETH?", "Talk to a human"],
    },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, open, typing]);

  function send(text?: string) {
    const value = (text ?? input).trim();
    if (!value || typing) return;
    const reply = botReply(value);
    setMsgs((m) => [...m, { from: "user", text: value }]);
    setInput("");
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMsgs((m) => [...m, { from: "bot", text: reply.text, human: reply.human, chips: reply.chips }]);
    }, 600);
  }

  const humanButtons = (
    <div className="mt-2 flex flex-wrap gap-2">
      <a
        href={SUPPORT_WHATSAPP}
        target="_blank"
        rel="noreferrer"
        className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-600"
      >
        WhatsApp
      </a>
      <a
        href={SUPPORT_TELEGRAM}
        target="_blank"
        rel="noreferrer"
        className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-600"
      >
        Telegram
      </a>
    </div>
  );

  return (
    <>
      <button
        onClick={() => setOpen(!open)}
        aria-label="Open support chat"
        className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-white shadow-lg shadow-accent/30 transition hover:scale-105 hover:bg-accent-hover"
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
          </svg>
        )}
      </button>

      {open && (
        <div className="fixed bottom-24 right-5 z-50 flex max-h-[70vh] w-[calc(100vw-2.5rem)] max-w-sm flex-col overflow-hidden panel-3d rounded-3xl shadow-2xl shadow-black/40">
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-accent to-sky-400 text-sm font-black text-white">
              N
            </div>
            <div>
              <p className="text-sm font-bold text-fg">Support</p>
              <p className="flex items-center gap-1 text-[11px] text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                AI assistant · replies instantly
              </p>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {msgs.map((m, i) => {
              const isLast = i === msgs.length - 1;
              return (
                <div key={i} className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      m.from === "user"
                        ? "rounded-br-md bg-accent text-white"
                        : "rounded-bl-md bg-navy text-fg"
                    }`}
                  >
                    {m.text}
                    {m.from === "bot" && m.human && humanButtons}
                    {m.from === "bot" && isLast && m.chips && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.chips.map((c) => (
                          <button
                            key={c}
                            onClick={() => send(c)}
                            className="rounded-full border border-line px-2.5 py-1 text-[11px] text-muted transition hover:border-accent/50 hover:text-fg"
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {typing && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-md bg-navy px-4 py-3 text-muted">
                  <span className="inline-flex gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current [animation-delay:0.15s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current [animation-delay:0.3s]" />
                  </span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-line px-3 pb-3 pt-2">
            <div className="flex gap-2">
              <input suppressHydrationWarning
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") send();
                }}
                placeholder="Type your question..."
                className="flex-1 rounded-xl border border-line bg-navy px-3 py-2 text-sm text-fg placeholder-slate-500 outline-none focus:border-accent"
              />
              <button
                onClick={() => send()}
                disabled={!input.trim() || typing}
                className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
