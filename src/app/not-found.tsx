import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col items-center justify-center px-4 py-8">
      <header className="mb-6 text-center">
        <div className="font-display text-[38px] leading-none font-bold tracking-[-0.02em] text-snow">
          Day Ones <span className="text-gold">&apos;26</span>
        </div>
      </header>

      <section className="story-card w-full rounded-[28px] p-7 text-center">
        <p className="font-display text-[54px] leading-none font-bold text-[#8f3542]">
          404
        </p>
        <h1 className="font-display mt-3 text-[26px] font-bold text-cocoa">
          Page not found
        </h1>
        <p className="mt-2.5 text-[15px] font-semibold text-cocoa-soft">
          That quiz link might have a typo or doesn&apos;t exist anymore.
        </p>
        <Link
          href="/"
          className="btn-cranberry font-display mt-6 flex min-h-[54px] w-full items-center justify-center rounded-2xl px-6 text-[18px] font-semibold transition"
        >
          Back to Home →
        </Link>
      </section>
    </main>
  );
}
