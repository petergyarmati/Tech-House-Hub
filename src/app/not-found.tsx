import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-16 text-center sm:px-6">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="mt-2 text-sm text-muted">
        This tutorial or category is not in the library, or it is no longer published.
      </p>
      <Link
        href="/browse"
        className="mt-6 inline-block rounded-md bg-accent px-4 py-2 text-sm font-medium text-black hover:brightness-110"
      >
        Browse tutorials
      </Link>
    </div>
  );
}
