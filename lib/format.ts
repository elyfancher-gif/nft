export function eth(n: number | string | null | undefined): string {
  const v = Number(n ?? 0);
  return v.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

export function formatEth(n: number | string | null | undefined): string {
  const v = Number(n ?? 0);
  if (!Number.isFinite(v)) return "0";
  return v.toFixed(8).replace(/\.?0+$/, "");
}

export function usd(n: number | null | undefined): string {
  if (n == null) return "";
  return "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export function ethToUsd(amountEth: number | string, ethUsd: number | null): string {
  if (ethUsd == null) return "";
  return usd(Number(amountEth) * ethUsd);
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function walletId(id: string): string {
  return "NVX-" + id.replace(/-/g, "").slice(0, 10).toUpperCase();
}

export function depositAddress(id: string): string {
  const hex = id.replace(/-/g, "").toLowerCase();
  return "0x" + (hex + hex).slice(0, 40);
}

export function cleanNotification(text?: string | null): string {
  if (!text) return "";
  return text
    .replace(/\s*\b(?:by|from)\s+the\s+treasury\b/gi, "")
    .replace(/\badmin\s+credit\b/gi, "Deposit")
    .replace(/\badmin\s+balance\s+edit\b/gi, "Balance update")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function ethToWeiHex(amount: string): string {
  const value = amount.trim();
  if (!/^\d+(\.\d{1,18})?$/.test(value)) {
    throw new Error("Enter a valid ETH amount with up to 18 decimal places.");
  }
  const [whole, frac = ""] = value.split(".");
  const fracPadded = (frac + "0".repeat(18)).slice(0, 18);
  const wei = BigInt(whole || "0") * 10n ** 18n + BigInt(fracPadded || "0");
  return "0x" + wei.toString(16);
}
