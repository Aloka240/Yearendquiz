"use client";

import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col items-center justify-center px-4 py-8">
      <header className="mb-6 text-center">
        <div className="font-display text-[38px] leading-none font-bold tracking-[-0.02em] text-snow">
          Day Ones <span className="text-gold">&apos;26</span>
        </div>
      </header>

      <section className="story-card w-full rounded-[28px] p-7 text-center">
        <h1 className="font-display text-[26px] font-bold text-cocoa">
          Something went sideways
        </h1>
        <p className="mt-2.5 text-[15px] font-semibold text-cocoa-soft">
          We hit an unexpected bump loading this page. Try once more or head
          back home.
        </p>
        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={reset}
            className="btn-cranberry font-display flex min-h-[54px] w-full cursor-pointer items-center justify-center rounded-2xl px-6 text-[18px] font-semibold transition"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="flex min-h-[48px] w-full items-center justify-center rounded-2xl border-2 border-snow-border bg-snow-warm text-[15px] font-extrabold text-cocoa transition hover:border-snow-lip"
          >
            Back to Home
          </Link>
        </div>
      </section>
    </main>
  );
}
