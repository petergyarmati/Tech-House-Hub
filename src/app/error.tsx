"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto w-full max-w-xl px-4 py-16 text-center sm:px-6">
      <h1 className="text-xl font-semibold">Something went wrong loading this page.</h1>
      <p className="mt-2 text-sm text-muted">
        The library could not be reached. This is usually temporary.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-6 rounded-md bg-accent px-4 py-2 text-sm font-medium text-black hover:brightness-110"
      >
        Try again
      </button>
    </div>
  );
}
