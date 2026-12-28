import MintForm from "@/components/MintForm";

export default function CreatePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="mb-8">
        <h1 className="title-3d text-3xl font-extrabold sm:text-4xl">NFT Creator Studio</h1>
        <p className="mt-1 text-muted">
          Upload your artwork, configure rarity and publish it to the marketplace.
        </p>
      </div>
      <MintForm />
    </div>
  );
}
