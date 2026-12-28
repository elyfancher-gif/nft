export type BotReply = { text: string; human?: boolean; chips?: string[] };

type Entry = { keys: string[]; reply: string; human?: boolean; chips?: string[] };

const ENTRIES: Entry[] = [
  {
    keys: ["what can you do", "help me", "capabilities", "what do you know"],
    reply:
      "I can help with minting NFTs, deposits, withdrawals, sending ETH, buying, offers, royalties, wallet connection, collections, rarity, notifications and account questions. I can also bring in a human.",
    chips: ["How do I mint an NFT?", "How do I deposit ETH?", "Talk to a human"],
  },
  {
    keys: ["mint", "create nft", "upload", "publish", "sell my art"],
    reply:
      "To mint an NFT: sign in, open Create, upload your image, set a title, price, category and rarity, then click Mint & Publish. It appears on Explore instantly.",
    chips: ["How do I sell an NFT?", "What is rarity?"],
  },
  {
    keys: ["deposit", "add funds", "top up", "add crypto", "add eth", "fund my account"],
    reply:
      "To deposit: go to Wallet, send ETH on Ethereum Mainnet to the platform’s backend wallet address shown, enter the amount and transaction hash, then click I have sent it. Your balance is credited after on-chain confirmation.",
    chips: ["How do I withdraw?", "Where is my wallet ID?"],
  },
  {
    keys: ["withdraw", "cash out", "take out", "payout"],
    reply:
      "To withdraw: Wallet -> Withdraw ETH. Enter the amount, destination address and network. When approved, the treasury sends real ETH from its backend wallet on Ethereum Mainnet.",
  },
  {
    keys: ["send", "transfer", "p2p", "wallet id", "nvx"],
    reply:
      "Send ETH to another user from Wallet -> Send P2P using their username or NVX wallet ID (e.g., NVX-XXXXXXXXXX). It's instant with zero gas fees inside the platform. Your own wallet ID is on the Wallet page.",
  },
  {
    keys: ["buy", "purchase", "checkout"],
    reply:
      "Open any NFT and click Buy. The ETH moves from your balance to the seller, and a 20% royalty goes to the creator automatically.",
    chips: ["How do offers work?"],
  },
  {
    keys: ["offer", "bid"],
    reply:
      "On any NFT page you can make an ETH offer. The owner is notified and can accept or decline. If accepted, ownership and funds transfer automatically.",
  },
  {
    keys: ["royalt", "fee", "commission", "gas"],
    reply:
      "Creators earn a 20% royalty every time their NFT is resold. Trading inside the platform has no gas fees. Only external withdrawals touch the blockchain.",
  },
  {
    keys: ["connect", "metamask", "qr", "walletconnect", "wallet connect", "trust wallet", "coinbase wallet", "phantom", "rainbow"],
    reply:
      "On the Wallet page you can connect with a browser wallet extension, scan a QR code with your phone wallet (WalletConnect), paste your public address, or create and import an embedded wallet that stays encrypted in your browser. Never share your seed phrase or private key with anyone, including support.",
    chips: ["Is this site safe?"],
  },
  {
    keys: ["password", "sign in", "login", "log in", "account", "sign up", "register", "forgot"],
    reply:
      "Click Sign In at the top right to log in or create an account. Each account gets its own profile, wallet and notifications. If you forgot your password, contact support and a human will help.",
    human: true,
  },
  {
    keys: ["theme", "dark mode", "light mode", "background"],
    reply:
      "Use the sun/moon button in the navigation bar to switch between light and dark mode. Your preference is remembered.",
  },
  {
    keys: ["collection"],
    reply:
      "Collections group your NFTs. When minting you can pick an existing collection or type a new name, and it will be created automatically. Your collections show on your public profile.",
  },
  {
    keys: ["rarity", "rare", "legendary", "mythic"],
    reply:
      "Rarity grades run from Common to Mythic (Common, Uncommon, Rare, Epic, Legendary, Mythic) and are shown as badges on each NFT card.",
  },
  {
    keys: ["notification", "bell", "alert"],
    reply:
      "The bell in the navigation bar shows live notifications: sales, purchases, offers, views of your NFTs, deposit and withdrawal updates. You can mark them all read from there.",
  },
  {
    keys: ["price", "usd", "how much", "value", "worth"],
    reply:
      "Prices are set in ETH and converted to USD live using the current ETH rate. You can see both on every NFT card and detail page.",
  },
  {
    keys: ["sell", "list", "unlist"],
    reply:
      "To sell: your NFTs are listed when you mint them. From Dashboard -> My NFTs you can change the price, unlist or re-list any piece you own.",
  },
  {
    keys: ["profile", "avatar", "bio", "display name", "username"],
    reply:
      "Your profile is public at /profile/yourname. Edit your avatar, display name and bio in Dashboard -> Settings. Usernames can't be changed once picked.",
  },
  {
    keys: ["safe", "secure", "scam", "legit", "trust"],
    reply:
      "Stay safe: never share your seed phrase or private key with anyone. No legitimate marketplace will ever ask for them through chat, email or support. The embedded wallet encrypts keys locally in your browser, and external wallet connections remain read-only. Internal trades do not touch the blockchain.",
  },
  {
    keys: ["what is an nft", "what is nft", "nft mean"],
    reply:
      "An NFT is a unique digital collectible such as artwork, music or photography, with ownership recorded so it can be bought, sold and collected. Here you can mint, trade and manage them all in one place.",
  },
  {
    keys: ["admin", "is_admin", "staff"],
    reply:
      "Admin tools are private and only available to the platform owner.",
  },
  {
    keys: ["human", "support", "agent", "contact", "person", "whatsapp", "telegram", "real person"],
    reply:
      "I can connect you with a real person. Use the WhatsApp or Telegram buttons below to reach the support team directly.",
    human: true,
  },
];

function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function botReply(input: string): BotReply {
  const text = normalize(input);

  if (/^(hi|hello|hey|yo|sup|hola|good (morning|afternoon|evening))\b/.test(text) && text.split(" ").length <= 5) {
    return {
      text: "Hey, welcome to Nova! I can help you mint NFTs, manage your wallet, deposit or withdraw ETH, make offers, or bring in a human. What would you like to do?",
      chips: ["How do I mint an NFT?", "How do I deposit ETH?", "Talk to a human"],
    };
  }

  if (/how are you|how s it going|how are things|what s up/.test(text)) {
    return { text: "Doing great, ready to help! What can I do for you today?" };
  }

  if (/\b(thank|thanks|thx|appreciate)/.test(text)) {
    return {
      text: "You're welcome! Anything else I can help with?",
      chips: ["Explore features", "Talk to a human"],
    };
  }

  if (/^(bye|goodbye|see you|good night|later|cya)\b/.test(text)) {
    return {
      text: "Goodbye! Come back any time. The WhatsApp and Telegram buttons are always here if you need a human.",
    };
  }

  if (text.length <= 3 && /^(ok|okay|cool|nice|yes|no)$/.test(text)) {
    return {
      text: "Got it. Anything else you'd like help with?",
      chips: ["How do I deposit ETH?", "How do offers work?", "Talk to a human"],
    };
  }

  let best: Entry | null = null;
  let bestScore = 0;
  for (const entry of ENTRIES) {
    let score = 0;
    for (const key of entry.keys) {
      if (text.includes(key)) score += key.split(" ").length * 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }

  if (best) return { text: best.reply, human: best.human, chips: best.chips };

  return {
    text: "I'm not sure about that one yet. I can help with minting, deposits, withdrawals, sending ETH, buying, offers, royalties, wallet connection and account questions, or I can bring in a human.",
    human: true,
    chips: ["How do I mint an NFT?", "How do I deposit ETH?"],
  };
}
