export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent">
        Tech House Learning Hub
      </p>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Find the technique, not just the video.
      </h1>
      <p className="max-w-prose text-base leading-7 text-muted">
        A curated library of production tutorials organised by sound, instrument and technique:
        rolling basslines, minimal percussion, FM hits, groove, arrangement and more.
      </p>
      <p className="text-sm text-muted">
        The library is being set up. Browse and search arrive in the next release.
      </p>
    </main>
  );
}
