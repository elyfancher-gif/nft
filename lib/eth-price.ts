const API_URL =
  "https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd";

let cached: { value: number | null; freshUntil: number } | null = null;
let lastGood: number | null = null;
let pending: Promise<number | null> | null = null;

async function fetchEthUsd(): Promise<number | null> {
  try {
    const res = await fetch(API_URL, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const price = json?.ethereum?.usd;
    return typeof price === "number" ? price : null;
  } catch {
    return null;
  }
}

export async function getEthUsd(): Promise<number | null> {
  if (cached && cached.freshUntil > Date.now()) return cached.value;
  if (!pending) {
    pending = fetchEthUsd()
      .then((price) => {
        if (price != null) lastGood = price;
        const value = price ?? lastGood;
        cached = {
          value,
          freshUntil: Date.now() + (price != null ? 5 * 60_000 : 15_000),
        };
        return value;
      })
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}
