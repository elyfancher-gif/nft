"use client";

import {
  createPublicClient,
  createWalletClient,
  http,
  toHex,
  type Address,
  type Hex,
} from "viem";
import { english, generateMnemonic, mnemonicToAccount, privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import { syncWalletAddress } from "@/lib/walletProfile";

const STORAGE_KEY = "nova_embedded_wallet_v1";
const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "https://ethereum-rpc.publicnode.com";
const PBKDF2_ITERATIONS = 310000;
const MIN_PASSWORD_LENGTH = 8;

export const EMBEDDED_WALLET_EVENT = "nova-wallet-changed";

export type EmbeddedKeystore = {
  version: 1;
  address: Address;
  ciphertext: string;
  iv: string;
  salt: string;
  iterations: number;
  createdAt: string;
};

type UnlockedWallet = {
  privateKey: Hex;
  address: Address;
};

let unlocked: UnlockedWallet | null = null;

function assertBrowser() {
  if (typeof window === "undefined") {
    throw new Error("Embedded wallet is only available in the browser.");
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function asBufferSource(bytes: Uint8Array): BufferSource {
  return new Uint8Array(bytes).buffer as ArrayBuffer;
}

async function deriveKey(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: asBufferSource(salt),
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encryptPrivateKey(privateKey: Hex, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, PBKDF2_ITERATIONS);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: asBufferSource(iv) },
    key,
    new TextEncoder().encode(privateKey)
  );
  return {
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
    iv: bytesToBase64(iv),
    salt: bytesToBase64(salt),
    iterations: PBKDF2_ITERATIONS,
  };
}

function validatePassword(password: string) {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
}

function normalizePrivateKey(value: string): Hex {
  const trimmed = value.trim();
  const prefixed = trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(prefixed)) {
    throw new Error("That private key is not valid. It should be 64 hexadecimal characters.");
  }
  return prefixed as Hex;
}

function derivePrivateKeyFromMnemonic(value: string): Hex {
  const phrase = value.trim().toLowerCase().split(/\s+/).join(" ");
  if (!phrase) {
    throw new Error("Enter your 12 or 24 word recovery phrase.");
  }
  let account: ReturnType<typeof mnemonicToAccount>;
  try {
    account = mnemonicToAccount(phrase);
  } catch {
    throw new Error("That recovery phrase is not valid. Check the words and try again.");
  }
  const hdKey = account.getHdKey();
  if (!hdKey.privateKey) {
    throw new Error("Unable to derive a private key from this recovery phrase.");
  }
  return toHex(hdKey.privateKey);
}

export function getStoredKeystore(): EmbeddedKeystore | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<EmbeddedKeystore>;
    if (
      parsed.version !== 1 ||
      typeof parsed.address !== "string" ||
      !/^0x[0-9a-fA-F]{40}$/.test(parsed.address) ||
      typeof parsed.ciphertext !== "string" ||
      typeof parsed.iv !== "string" ||
      typeof parsed.salt !== "string" ||
      typeof parsed.iterations !== "number" ||
      !Number.isInteger(parsed.iterations) ||
      parsed.iterations < 100000 ||
      parsed.iterations > 1000000
    ) {
      return null;
    }
    return parsed as EmbeddedKeystore;
  } catch {
    return null;
  }
}

function notifyWalletChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(EMBEDDED_WALLET_EVENT));
  }
}

function setActiveAddress(address: Address | null) {
  if (typeof window === "undefined") return;
  if (address) {
    window.localStorage.setItem("wallet_address", address);
    void syncWalletAddress(address);
    return;
  }
  const stored = getStoredKeystore();
  const current = window.localStorage.getItem("wallet_address");
  if (stored && current && current.toLowerCase() === stored.address.toLowerCase()) {
    window.localStorage.removeItem("wallet_address");
  }
}

async function storeWallet(privateKey: Hex, password: string) {
  const account = privateKeyToAccount(privateKey);
  const encrypted = await encryptPrivateKey(privateKey, password);
  const keystore: EmbeddedKeystore = {
    version: 1,
    address: account.address,
    ...encrypted,
    createdAt: new Date().toISOString(),
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(keystore));
  unlocked = { privateKey, address: account.address };
  setActiveAddress(account.address);
  notifyWalletChange();
  return { keystore, address: account.address };
}

export async function createEmbeddedWallet(password: string) {
  assertBrowser();
  validatePassword(password);
  const mnemonic = generateMnemonic(english);
  const privateKey = derivePrivateKeyFromMnemonic(mnemonic);
  const result = await storeWallet(privateKey, password);
  return { address: result.address, mnemonic };
}

export async function importEmbeddedWalletFromMnemonic(phrase: string, password: string) {
  assertBrowser();
  validatePassword(password);
  const privateKey = derivePrivateKeyFromMnemonic(phrase);
  const result = await storeWallet(privateKey, password);
  return result.address;
}

export async function importEmbeddedWalletFromPrivateKey(
  privateKeyInput: string,
  password: string
) {
  assertBrowser();
  validatePassword(password);
  const privateKey = normalizePrivateKey(privateKeyInput);
  try {
    privateKeyToAccount(privateKey);
  } catch {
    throw new Error("That private key is not valid. Please check it and try again.");
  }
  const result = await storeWallet(privateKey, password);
  return result.address;
}

export async function unlockEmbeddedWallet(password: string): Promise<Address> {
  assertBrowser();
  const keystore = getStoredKeystore();
  if (!keystore) {
    throw new Error("No embedded wallet was found in this browser.");
  }
  if (!password) {
    throw new Error("Enter your wallet password.");
  }
  let privateKey: Hex;
  try {
    const salt = base64ToBytes(keystore.salt);
    const iv = base64ToBytes(keystore.iv);
    const key = await deriveKey(password, salt, keystore.iterations);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: asBufferSource(iv) },
      key,
      asBufferSource(base64ToBytes(keystore.ciphertext))
    );
    privateKey = new TextDecoder().decode(plain) as Hex;
  } catch {
    throw new Error("Incorrect password. Please try again.");
  }
  const account = privateKeyToAccount(privateKey);
  if (account.address.toLowerCase() !== keystore.address.toLowerCase()) {
    throw new Error("The stored wallet could not be verified.");
  }
  unlocked = { privateKey, address: account.address };
  setActiveAddress(account.address);
  notifyWalletChange();
  return account.address;
}

export function lockEmbeddedWallet() {
  unlocked = null;
  setActiveAddress(null);
  notifyWalletChange();
}

export function removeEmbeddedWallet() {
  if (typeof window === "undefined") return;
  unlocked = null;
  setActiveAddress(null);
  window.localStorage.removeItem(STORAGE_KEY);
  notifyWalletChange();
}

export function getEmbeddedAddress(): Address | null {
  return unlocked?.address ?? null;
}

export function isEmbeddedUnlocked(): boolean {
  return unlocked !== null;
}

export function activateEmbeddedWallet() {
  if (!unlocked) {
    throw new Error("Unlock the embedded wallet first.");
  }
  setActiveAddress(unlocked.address);
  notifyWalletChange();
}

export async function getEmbeddedBalance(address: Address): Promise<string> {
  const client = createPublicClient({ chain: mainnet, transport: http(RPC_URL) });
  const wei = await client.getBalance({ address });
  const whole = wei / 10n ** 18n;
  const frac = (wei % 10n ** 18n) / 10n ** 14n;
  return `${whole}.${frac.toString().padStart(4, "0")}`;
}

export async function sendFromEmbeddedWallet(to: Address, valueWei: bigint): Promise<Hex> {
  if (!unlocked) {
    throw new Error("Unlock your embedded wallet on the Wallet page first.");
  }
  if (valueWei <= 0n) {
    throw new Error("Enter a valid amount greater than zero.");
  }
  const account = privateKeyToAccount(unlocked.privateKey);
  const client = createWalletClient({ account, chain: mainnet, transport: http(RPC_URL) });
  return client.sendTransaction({ to, value: valueWei });
}
