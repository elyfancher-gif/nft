import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseWithJWT } from "@/lib/supabase/server";
import { getTreasuryInfo, verifyDepositTx, sendTreasuryEth } from "@/lib/treasury";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function checkAdmin(token: string) {
  const authClient = supabaseServer();
  const { data: userData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !userData.user) {
    throw new Error("Sign in again to continue.");
  }

  const sb = supabaseWithJWT(token);
  const { data: profile } = await sb
    .from("profiles")
    .select("is_admin")
    .eq("id", userData.user.id)
    .single();

  if (!profile?.is_admin) {
    throw new Error("Only admins can perform this action.");
  }

  return { sb, userId: userData.user.id };
}

function normalizeHex(hash: string): string {
  const trimmed = hash.trim().toLowerCase();
  return trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`;
}

export async function GET() {
  const info = await getTreasuryInfo();
  return NextResponse.json(info, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Missing authorization header" }, { status: 401 });
    }
    const token = authHeader.slice(7);

    const { sb, userId: adminId } = await checkAdmin(token);

    const body = await req.json();
    const action = body.action as "withdraw" | "confirm-deposit" | "send-withdrawal" | undefined;

    if (!action) {
      return NextResponse.json({ error: "Action required: withdraw, confirm-deposit, or send-withdrawal" }, { status: 400 });
    }

    switch (action) {
      case "withdraw": {
        const to = (body.to as string).trim();
        const amountEth = (body.amountEth as string).trim();
        if (!to || !amountEth || to.length < 10) throw new Error("Destination address and amount are required.");
        const hash = await sendTreasuryEth(to, amountEth);
        const info = await getTreasuryInfo();

        // Record as admin transaction
        try {
          await sb.from("transactions").insert({
            user_id: adminId,
            type: "withdraw",
            amount_eth: Number(amountEth),
            counterparty: to,
            status: "completed",
            meta: {
              network: info.network ?? "Ethereum Mainnet (ERC-20)",
              source: "backend wallet",
              tx_hash: hash,
            },
          });
        } catch {
          return NextResponse.json(
            {
              error: "ETH sent but transaction log failed.",
              tx_hash: hash,
            },
            { status: 500 }
          );
        }

        return NextResponse.json({ ok: true, txHash: hash });
      }

      case "confirm-deposit": {
        const txId = (body.txId as string).trim();
        if (!txId) throw new Error("Deposit transaction ID is required.");

        const { data: tx } = await sb
          .from("transactions")
          .select("*")
          .eq("id", txId)
          .single();

        if (!tx || tx.type !== "deposit" || tx.status !== "pending") {
          throw new Error("Deposit not found or already processed.");
        }

        const hash = normalizeHex((tx.meta?.tx_hash ?? tx.counterparty ?? "").trim());
        if (!hash) throw new Error("Deposit request has no transaction hash. Decline it and ask the user to resubmit.");

        // Prevent double credit, even if the hash was submitted with different casing or without 0x
        const { data: completedDeposits } = await sb
          .from("transactions")
          .select("id, counterparty, meta")
          .eq("type", "deposit")
          .eq("status", "completed")
          .neq("id", txId);
        const duplicate = (completedDeposits ?? []).some((row) => {
          const meta = row.meta as { tx_hash?: string | null } | null;
          const raw = String(meta?.tx_hash ?? row.counterparty ?? "").trim();
          return raw !== "" && normalizeHex(raw) === hash;
        });
        if (duplicate) {
          throw new Error("That transaction hash was already credited to another deposit.");
        }

        const verified = await verifyDepositTx(hash, tx.amount_eth);
        const { data: depositor } = await sb
          .from("profiles")
          .select("wallet_address")
          .eq("id", tx.user_id)
          .single();
        const linkedWallet =
          typeof depositor?.wallet_address === "string"
            ? depositor.wallet_address.trim().toLowerCase()
            : "";
        if (/^0x[0-9a-f]{40}$/.test(linkedWallet) && verified.from.toLowerCase() !== linkedWallet) {
          throw new Error(
            "This deposit was sent from a wallet that is not linked to the requesting account."
          );
        }

        const { error } = await sb.rpc("approve_deposit", { p_tx_id: txId });
        if (error) throw new Error(error.message);

        return NextResponse.json({
          ok: true,
          txHash: hash,
          depositedEth: verified.valueEth,
          from: verified.from,
          blockNumber: verified.blockNumber,
        });
      }

      case "send-withdrawal": {
        const txId = (body.txId as string).trim();
        if (!txId) throw new Error("Withdrawal transaction ID is required.");

        const { data: tx } = await sb
          .from("transactions")
          .select("*")
          .eq("id", txId)
          .single();

        if (!tx || tx.type !== "withdraw" || tx.status !== "pending") {
          throw new Error("Withdrawal not found or already processed.");
        }

        const meta = tx.meta as { network?: string } | null;
        const info = await getTreasuryInfo();
        if (meta?.network && meta.network !== info.network) {
          throw new Error(
            `This withdrawal was requested on ${meta.network} but the backend wallet is configured for ${info.network}. Ask the user to submit a new request on the correct network.`
          );
        }

        const to = tx.counterparty ?? "";
        if (!to || to.length < 10) throw new Error("Withdrawal destination address required.");

        const amountEth = tx.amount_eth;
        const hash = await sendTreasuryEth(to, String(amountEth));

        const { error } = await sb.rpc("approve_withdrawal", { p_tx_id: txId, p_tx_hash: hash });
        if (error) {
          return NextResponse.json(
            {
              error: "ETH sent but marking the request as completed failed.",
              tx_hash: hash,
            },
            { status: 500 }
          );
        }

        return NextResponse.json({ ok: true, txHash: hash });
      }
    }
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : typeof err === "string" ? err : "Request failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
