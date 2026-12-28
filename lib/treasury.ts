import { isAddress, parseEther, formatEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import { createPublicClient, createWalletClient, http } from "viem";

const RPC_URL = process.env.ETH_RPC_URL || process.env.NEXT_PUBLIC_RPC_URL || "https://ethereum-rpc.publicnode.com";
const NETWORK = "Ethereum Mainnet (ERC-20)";

function normalizeKey(privateKey: string | undefined): `0x${string}` {
  if (!privateKey) throw new Error("TREASURY_PRIVATE_KEY not configured.");
  const trimmed = privateKey.trim();
  const prefixed = trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(prefixed)) {
    throw new Error("TREASURY_PRIVATE_KEY must be a valid 64-byte hexadecimal private key.");
  }
  return prefixed as `0x${string}`;
}

export async function getTreasuryInfo() {
  const privateKey = process.env.TREASURY_PRIVATE_KEY;
  if (!privateKey) {
    return {
      configured: false,
      address: null,
      network: NETWORK,
      balanceEth: null,
    };
  }

  try {
    const account = privateKeyToAccount(normalizeKey(privateKey));
    const publicClient = createPublicClient({ chain: mainnet, transport: http(RPC_URL) });
    const balanceWei = await publicClient.getBalance({ address: account.address });
    const balanceEth = formatEther(balanceWei);
    return {
      configured: true,
      address: account.address,
      network: NETWORK,
      balanceEth,
    };
  } catch {
    return {
      configured: true,
      address: null,
      network: NETWORK,
      balanceEth: null,
    };
  }
}

export async function verifyDepositTx(txHash: string, amountEth: number | string) {
  const privateKey = process.env.TREASURY_PRIVATE_KEY;
  if (!privateKey) throw new Error("Backend treasury is not configured.");

  const account = privateKeyToAccount(normalizeKey(privateKey));
  const publicClient = createPublicClient({ chain: mainnet, transport: http(RPC_URL) });
  const hash = txHash as `0x${string}`;

  const amount = typeof amountEth === "number" ? amountEth.toFixed(8) : amountEth;
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 45000 });
  if (receipt.status !== "success") {
    throw new Error("Transaction failed or was reverted.");
  }

  const tx = await publicClient.getTransaction({ hash });
  const expected = parseEther(amount);
  if (!tx.to || tx.to.toLowerCase() !== account.address.toLowerCase()) {
    throw new Error("Transaction was sent to the wrong address.");
  }
  if (tx.value < expected) {
    throw new Error(`Amount in transaction (${formatEther(tx.value)}) is less than requested (${amount} ETH).`);
  }

  return {
    valueEth: formatEther(tx.value),
    from: tx.from,
    blockNumber: receipt.blockNumber,
  };
}

export async function sendTreasuryEth(toAddress: string, amountEth: string) {
  const privateKey = process.env.TREASURY_PRIVATE_KEY;
  if (!privateKey) throw new Error("Backend treasury is not configured.");

  const account = privateKeyToAccount(normalizeKey(privateKey));
  const walletClient = createWalletClient({ account, chain: mainnet, transport: http(RPC_URL) });
  const amount = parseEther(amountEth);

  if (!isAddress(toAddress)) {
    throw new Error("Destination address is not valid.");
  }

  const hash = await walletClient.sendTransaction({
    account,
    to: toAddress as `0x${string}`,
    value: amount,
  });
  return hash;
}
