import WalletHub from "@/components/WalletHub";

export const metadata = {
  title: "Connect Wallet | Nova NFT",
};

export default function WalletPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="title-3d text-3xl font-extrabold sm:text-4xl">Connect your wallet</h1>
      <p className="mt-1 text-muted">
        Link your crypto wallet to the marketplace and manage your funds in one place.
      </p>
      <div className="mt-8">
        <WalletHub />
      </div>
    </div>
  );
}
