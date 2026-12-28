import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="text-7xl font-black text-accent">404</p>
      <h1 className="mt-3 text-2xl font-extrabold">Page not found</h1>
      <p className="mt-2 text-muted">
        The page or NFT you are looking for does not exist or was removed.
      </p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-xl bg-accent px-6 py-3 font-semibold text-white hover:bg-accent-hover"
      >
        Back to home
      </Link>
    </div>
  );
}
