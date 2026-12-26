"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import type { LeaderboardEntry, PublicQuestion } from "@/types/quiz";
import LeaderboardPodium from "@/components/LeaderboardPodium";
import { isSavedCreatorQuiz } from "@/utils/share";
import { playScorecardRevealSound } from "@/utils/celebrationSound";

interface QuizData {
  id: string;
  creator_name?: string;
  questions?: PublicQuestion[];
  leaderboard: LeaderboardEntry[];
  leaderboard_total?: number;
  show_play_count?: boolean;
  has_more?: boolean;
  my_rank?: {
    rank: number;
    entry: LeaderboardEntry;
  };
}

interface SavedResult {
  attemptId?: string;
  score: number;
  total: number;
  playerName: string;
}

function readSavedResult(quizId: string): SavedResult | null {
  try {
    const raw = window.localStorage.getItem(`played_${quizId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedResult>;
    if (
      typeof parsed.score === "number" &&
      typeof parsed.total === "number" &&
      typeof parsed.playerName === "string"
    ) {
      return {
        attemptId:
          typeof parsed.attemptId === "string" ? parsed.attemptId : undefined,
        score: parsed.score,
        total: parsed.total,
        playerName: parsed.playerName,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function getRankStatus(
  entries: LeaderboardEntry[],
  highlightIndex: number,
  totalCount: number,
): { text: string; tone: "champion" | "podium" | "mid" } {
  const rank = highlightIndex + 1;
  const current = entries[highlightIndex];
  const above = highlightIndex > 0 ? entries[highlightIndex - 1] : null;
  const diffAbove = current && above ? above.score - current.score : 0;

  if (rank === 1) {
    return {
      text: "You're in 1st place",
      tone: "champion",
    };
  }

  const gap =
    above && diffAbove > 0
      ? ` · ${diffAbove} ${diffAbove === 1 ? "pt" : "pts"} behind ${above.player_name}`
      : "";

  if (rank === 2 || rank === 3) {
    return {
      text: `You're #${rank} right now${gap}`,
      tone: "podium",
    };
  }

  return {
    text: `You're #${rank} of ${totalCount}${gap}`,
    tone: "mid",
  };
}

export default function LeaderboardPageClient({
  quizId,
}: {
  quizId: string;
}) {
  const uid = useId();
  const topWashId = `podium-sky-wash-${uid}`;
  const centerHaloId = `podium-sun-halo-${uid}`;
  const bokehBlurId = `podium-bokeh-blur-${uid}`;
  const fadeMaskId = `podium-bottom-fade-${uid}`;
  const [status, setStatus] = useState<
    "loading" | "ready" | "not_found" | "error"
  >("loading");
  const [creatorName, setCreatorName] = useState("");
  const [totalQuestions, setTotalQuestions] = useState(10);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [showPlayCount, setShowPlayCount] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [savedResult, setSavedResult] = useState<SavedResult | null>(null);
  const [myRank, setMyRank] = useState<{
    rank: number;
    entry: LeaderboardEntry;
  } | null>(null);
  const [isCreator, setIsCreator] = useState(false);
  const [myRowOffscreen, setMyRowOffscreen] = useState(false);
  const revealedSoundRef = useRef(false);

  const countRef = useRef(20);
  useEffect(() => {
    countRef.current = Math.min(100, Math.max(20, entries.length));
  }, [entries.length]);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const localSaved = readSavedResult(quizId);
        const attemptParam = localSaved?.attemptId
          ? `&attempt_id=${encodeURIComponent(localSaved.attemptId)}`
          : "";
        const res = await fetch(
          `/api/quiz/${encodeURIComponent(quizId)}?limit=20&offset=0${attemptParam}`,
          { cache: "no-store" },
        );
        if (!active) return;

        if (res.status === 404) {
          setStatus("not_found");
          return;
        }

        const data = (await res.json().catch(() => null)) as QuizData | null;
        if (!res.ok || !data || !Array.isArray(data.leaderboard)) {
          setStatus("error");
          return;
        }

        setCreatorName(data.creator_name ?? "");
        setTotalQuestions(data.questions?.length || 10);
        setEntries(data.leaderboard);
        setTotalCount(
          typeof data.leaderboard_total === "number"
            ? data.leaderboard_total
            : data.leaderboard.length,
        );
        setShowPlayCount(Boolean(data.show_play_count));
        setHasMore(Boolean(data.has_more));
        setMyRank(data.my_rank ?? null);
        setSavedResult(localSaved);
        setIsCreator(isSavedCreatorQuiz(quizId));
        setStatus("ready");
        if (!revealedSoundRef.current) {
          revealedSoundRef.current = true;
          playScorecardRevealSound();
        }
      } catch {
        if (!active) return;
        setStatus("error");
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [quizId]);

  const highlightIndex = savedResult
    ? savedResult.attemptId
      ? entries.findIndex((e) => e.id === savedResult.attemptId)
      : entries.findIndex(
          (e) =>
            e.player_name.trim().toLowerCase() ===
              savedResult.playerName.trim().toLowerCase() &&
            e.score === savedResult.score,
        )
    : -1;

  // Track if the viewer's own row (#4+) is scrolled off-screen to show sticky "Jump to You" pill.
  useEffect(() => {
    if (status !== "ready" || highlightIndex < 3) {
      return;
    }
    const target = document.getElementById("my-rank-row");
    if (!target || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (obsEntries) => {
        const entry = obsEntries[0];
        if (entry) {
          setMyRowOffscreen(!entry.isIntersecting);
        }
      },
      { threshold: 0.2 },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [status, highlightIndex, entries.length]);

  const handleLoadMore = async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      const res = await fetch(
        `/api/quiz/${encodeURIComponent(quizId)}?limit=20&offset=${entries.length}&leaderboard_only=1`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as QuizData | null;
      if (data?.leaderboard) {
        setEntries((prev) => {
          const seenIds = new Set(prev.map((e) => e.id).filter(Boolean));
          const fresh = data.leaderboard.filter(
            (e) => !e.id || !seenIds.has(e.id),
          );
          return [...prev, ...fresh];
        });
        if (typeof data.leaderboard_total === "number") {
          setTotalCount(data.leaderboard_total);
        }
        setHasMore(Boolean(data.has_more));
      }
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Auto-refresh every 30s while tab is visible.
  useEffect(() => {
    if (status !== "ready") return;
    let active = true;

    const pull = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const attemptParam = savedResult?.attemptId
          ? `&attempt_id=${encodeURIComponent(savedResult.attemptId)}`
          : "";
        const res = await fetch(
          `/api/quiz/${encodeURIComponent(quizId)}?limit=${countRef.current}&offset=0&leaderboard_only=1${attemptParam}`,
          { cache: "no-store" },
        );
        if (!res.ok || !active) return;
        const data = (await res.json().catch(() => null)) as QuizData | null;
        if (active && data?.leaderboard) {
          setEntries(data.leaderboard);
          if (typeof data.leaderboard_total === "number") {
            setTotalCount(data.leaderboard_total);
          }
          if (typeof data.show_play_count === "boolean") {
            setShowPlayCount(data.show_play_count);
          }
          setHasMore(Boolean(data.has_more));
          setMyRank(data.my_rank ?? null);
        }
      } catch {
        // Ignore transient polling hiccups.
      }
    };

    const id = window.setInterval(() => void pull(), 30000);
    const onVis = () => {
      if (document.visibilityState === "visible") void pull();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      active = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [status, quizId, savedResult?.attemptId]);

  const handleJumpToMe = () => {
    document
      .getElementById("my-rank-row")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const rankStatus =
    savedResult && highlightIndex !== -1
      ? getRankStatus(entries, highlightIndex, totalCount)
      : myRank
        ? {
            text: `You're #${myRank.rank} of ${totalCount}`,
            tone: "mid" as const,
          }
        : null;

  const ctaLabel = "Make Your Own Quiz";

  const backHref =
    isCreator && !savedResult ? `/q/${quizId}?view=creator` : `/q/${quizId}`;

  return (
    <div className="leaderboard-backdrop min-h-[100dvh] w-full">
      <main className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col px-4 py-7 pb-24 sm:py-10">
        {/* Subtle ambient stars & dots */}
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="animate-twinkle pointer-events-none absolute top-7 left-5 h-3.5 w-3.5 text-[#e9be5e]/70"
        >
          <path d="M12 2.4l2.75 5.83 6.4.84-4.68 4.46 1.18 6.37L12 16.8l-5.65 3.1 1.18-6.37L2.85 9.07l6.4-.84L12 2.4z" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="animate-twinkle pointer-events-none absolute top-14 right-6 h-3 w-3 text-[#f8f0f4]/55 [animation-delay:1.1s]"
        >
          <path d="M12 2.4l2.75 5.83 6.4.84-4.68 4.46 1.18 6.37L12 16.8l-5.65 3.1 1.18-6.37L2.85 9.07l6.4-.84L12 2.4z" />
        </svg>
        <span
          aria-hidden="true"
          className="animate-twinkle pointer-events-none absolute top-24 left-9 h-1.5 w-1.5 rounded-full bg-[#efb3c4]/65 [animation-delay:0.5s]"
        />
        <span
          aria-hidden="true"
          className="animate-twinkle pointer-events-none absolute top-32 right-8 h-2 w-2 rounded-full bg-[#e9be5e]/60 [animation-delay:1.4s]"
        />
        <span
          aria-hidden="true"
          className="animate-twinkle pointer-events-none absolute top-56 left-3 h-2 w-2 rounded-full bg-[#c896c0]/65 [animation-delay:1.8s]"
        />
        <span
          aria-hidden="true"
          className="animate-twinkle pointer-events-none absolute top-72 right-4 h-1.5 w-1.5 rounded-full bg-[#f8f0f4]/45 [animation-delay:0.9s]"
        />

        {/* Brand wordmark + Title */}
        <header className="mb-5 text-center">
          <Link
            href="/"
            className="font-display inline-block text-[38px] leading-none font-bold tracking-[-0.02em] text-[#f8f0f4] sm:text-[42px]"
          >
            Day Ones <span className="text-[#e9be5e]">&apos;26</span>
          </Link>

          <div className="mx-auto mt-3 flex max-w-[160px] items-center gap-2.5">
            <span className="h-[1.5px] flex-1 rounded-full bg-[#e9be5e]/35" />
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[#e9be5e]/75"
            />
            <span className="h-[1.5px] flex-1 rounded-full bg-[#e9be5e]/35" />
          </div>

          <h1 className="font-display mt-3.5 text-[27px] leading-[1.15] font-bold tracking-[-0.02em] text-[#fdf6f9] sm:text-[29px]">
            {creatorName
              ? `${/s$/i.test(creatorName) ? `${creatorName}'` : `${creatorName}'s`} Leaderboard`
              : "Leaderboard"}
          </h1>
          {showPlayCount && totalCount > 5 && (
            <p className="mt-1 text-[13.5px] font-semibold text-[#d9bdcd]">
              {totalCount} friends played
            </p>
          )}
        </header>

        {/* LOADING */}
        {status === "loading" && (
          <section className="flex flex-1 flex-col justify-center">
            <div className="story-card rounded-[28px] p-7 text-center">
              <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-snow-border border-t-[#743a64]" />
              <p className="font-display text-[19px] font-semibold text-cocoa">
                Gathering the podium…
              </p>
            </div>
          </section>
        )}

        {/* NOT FOUND */}
        {status === "not_found" && (
          <section className="flex flex-1 flex-col justify-center">
            <div className="story-card rounded-[28px] p-7 text-center">
              <h2 className="font-display text-[24px] font-bold text-cocoa">
                Leaderboard not found
              </h2>
              <p className="mt-2 text-[14.5px] font-semibold text-cocoa-soft">
                This quiz link doesn&apos;t seem to exist.
              </p>
              <Link
                href="/"
                className="btn-gold font-display mt-5 flex min-h-[54px] w-full items-center justify-center rounded-2xl px-6 text-[18px] font-bold"
              >
                Create Your Own 2026 Quiz →
              </Link>
            </div>
          </section>
        )}

        {/* ERROR */}
        {status === "error" && (
          <section className="flex flex-1 flex-col justify-center">
            <div className="story-card rounded-[28px] p-7 text-center">
              <h2 className="font-display text-[24px] font-bold text-cocoa">
                Couldn&apos;t load scores
              </h2>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="btn-plum font-display mt-5 flex min-h-[52px] w-full cursor-pointer items-center justify-center rounded-2xl px-6 text-[17.5px] font-semibold"
              >
                Try Again
              </button>
            </div>
          </section>
        )}

        {/* READY */}
        {status === "ready" && (
          <section className="animate-stage-in flex flex-1 flex-col gap-4">
            {/* Personal Rank Strip */}
            {rankStatus && (
              <div
                className={`rounded-xl border px-4 py-2.5 text-center ${
                  rankStatus.tone === "champion"
                    ? "border-[#e9be5e]/65 bg-[#e9be5e]/20 text-[#fff6dc]"
                    : rankStatus.tone === "podium"
                      ? "border-[#e3a8b8]/50 bg-[#d88aa4]/18 text-[#fff0f5]"
                      : "border-[#c896c0]/40 bg-[#643056]/35 text-[#f8eaf3]"
                }`}
              >
                <p className="text-[13.5px] font-bold">{rankStatus.text}</p>
              </div>
            )}

            {/* Main Stepped Podium + List Card */}
            <div className="story-card relative overflow-hidden rounded-[28px] p-5 sm:p-6">
              {/* Full-bleed soothing twilight horizon panorama filling the top margin */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[154px] select-none"
                style={{
                  maskImage:
                    "linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.72) 52%, transparent 100%)",
                  WebkitMaskImage:
                    "linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.72) 52%, transparent 100%)",
                }}
              >
                <svg
                  viewBox="0 0 400 154"
                  preserveAspectRatio="xMidYMin slice"
                  className="h-full w-full"
                  fill="none"
                >
                  <defs>
                    <linearGradient
                      id={topWashId}
                      x1="200"
                      y1="0"
                      x2="200"
                      y2="154"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0%" stopColor="#582a4b" stopOpacity="0.34" />
                      <stop offset="42%" stopColor="#9c5468" stopOpacity="0.2" />
                      <stop offset="76%" stopColor="#d8b26e" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#efe4d8" stopOpacity="0" />
                    </linearGradient>

                    <radialGradient
                      id={centerHaloId}
                      cx="50%"
                      cy="46%"
                      r="46%"
                    >
                      <stop offset="0%" stopColor="#f2cb77" stopOpacity="0.52" />
                      <stop offset="50%" stopColor="#d89d58" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#d89d58" stopOpacity="0" />
                    </radialGradient>

                    <linearGradient
                      id={fadeMaskId}
                      x1="200"
                      y1="74"
                      x2="200"
                      y2="154"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop offset="0%" stopColor="#efe4d8" stopOpacity="0" />
                      <stop offset="100%" stopColor="#efe4d8" stopOpacity="0.95" />
                    </linearGradient>

                    <filter
                      id={bokehBlurId}
                      x="-20%"
                      y="-20%"
                      width="140%"
                      height="140%"
                    >
                      <feGaussianBlur stdDeviation="2.6" />
                    </filter>
                  </defs>

                  {/* Dusk sky gradient & warm center horizon glow */}
                  <rect width="400" height="154" fill={`url(#${topWashId})`} />
                  <ellipse
                    cx="200"
                    cy="70"
                    rx="155"
                    ry="62"
                    fill={`url(#${centerHaloId})`}
                  />

                  {/* Soft horizon mist band */}
                  <ellipse
                    cx="200"
                    cy="92"
                    rx="190"
                    ry="24"
                    fill="#f5dfc0"
                    opacity="0.35"
                    filter={`url(#${bokehBlurId})`}
                  />

                  {/* Distant twilight clouds */}
                  <g opacity="0.26" filter={`url(#${bokehBlurId})`}>
                    <ellipse cx="78" cy="30" rx="54" ry="10" fill="#c795ab" />
                    <ellipse cx="318" cy="34" rx="58" ry="11" fill="#c795ab" />
                    <ellipse cx="204" cy="22" rx="44" ry="8" fill="#ebd2aa" />
                  </g>

                  {/* Quiet evening stars & soft glowing crescent */}
                  <path
                    d="M324 20a9 9 0 1 0 10.2 11.8 7.5 7.5 0 0 1-10.2-11.8Z"
                    fill="#f4d898"
                    opacity="0.7"
                  />
                  <circle cx="52" cy="22" r="1.2" fill="#fdf6ee" opacity="0.7" />
                  <circle cx="118" cy="16" r="1.4" fill="#f4d898" opacity="0.75" />
                  <circle cx="164" cy="28" r="1" fill="#fdf6ee" opacity="0.55" />
                  <circle cx="242" cy="19" r="1.3" fill="#f4d898" opacity="0.7" />
                  <circle cx="288" cy="26" r="1.1" fill="#fdf6ee" opacity="0.6" />
                  <circle cx="364" cy="24" r="1.2" fill="#f4d898" opacity="0.65" />

                  {/* Far mountain range silhouette */}
                  <path
                    d="M0 94 L46 66 L96 82 L152 60 L206 78 L264 58 L322 80 L368 64 L400 76 L400 154 L0 154 Z"
                    fill="#6c405c"
                    opacity="0.2"
                  />

                  {/* Mid ridge silhouette */}
                  <path
                    d="M0 108 Q68 82 142 98 T284 94 Q346 84 400 98 L400 154 L0 154 Z"
                    fill="#542c44"
                    opacity="0.24"
                  />

                  {/* Soft foreground conifer silhouettes framing left & right edges */}
                  <g fill="#3f1e2e" opacity="0.28">
                    <path d="M18 68 L4 114 H32 Z" />
                    <path d="M36 78 L24 116 H48 Z" />
                    <path d="M54 88 L44 118 H64 Z" />
                    <path d="M382 66 L368 114 H396 Z" />
                    <path d="M362 78 L350 116 H374 Z" />
                    <path d="M342 88 L332 118 H352 Z" />
                  </g>

                  {/* Warm out-of-focus evening bokeh lights near the horizon */}
                  <g filter={`url(#${bokehBlurId})`}>
                    <circle cx="72" cy="84" r="5" fill="#f3c66f" opacity="0.45" />
                    <circle cx="98" cy="92" r="3.5" fill="#f7deb0" opacity="0.4" />
                    <circle cx="144" cy="86" r="4" fill="#f3c66f" opacity="0.35" />
                    <circle cx="258" cy="85" r="4.2" fill="#f3c66f" opacity="0.38" />
                    <circle cx="302" cy="91" r="3.5" fill="#e89aa8" opacity="0.36" />
                    <circle cx="330" cy="82" r="5" fill="#f3c66f" opacity="0.45" />
                  </g>

                  {/* Bottom smooth cream merge */}
                  <rect
                    y="74"
                    width="400"
                    height="80"
                    fill={`url(#${fadeMaskId})`}
                  />
                </svg>
              </div>

              <div className="relative z-10 pt-9 sm:pt-10">
                <LeaderboardPodium
                  entries={entries}
                  totalQuestions={totalQuestions}
                  totalCount={totalCount}
                  showPlayCount={showPlayCount}
                  highlightIndex={highlightIndex}
                  hasMore={hasMore}
                  isLoadingMore={isLoadingMore}
                  onLoadMore={() => void handleLoadMore()}
                />
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="mt-auto space-y-2.5 pt-2">
              <Link
                href="/"
                className="btn-gold font-display flex min-h-[58px] w-full items-center justify-center rounded-2xl px-6 text-[18px] font-bold transition"
              >
                <span className="cta-text-nudge">
                  {ctaLabel}
                  <span aria-hidden="true">→</span>
                </span>
              </Link>

              <Link
                href={backHref}
                className="flex min-h-[44px] w-full items-center justify-center rounded-2xl text-[14px] font-bold text-[#e5cedb] transition hover:text-[#fff3cf]"
              >
                {savedResult ? "Back to My Score & Answers" : "Back to Quiz"}
              </Link>
            </div>
          </section>
        )}

        {/* Sticky "Jump to You" Pill when #4+ row scrolls off-screen */}
        {status === "ready" && savedResult && highlightIndex >= 3 && myRowOffscreen && (
          <button
            type="button"
            onClick={handleJumpToMe}
            className="fixed bottom-4 left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-[398px] -translate-x-1/2 cursor-pointer items-center justify-between gap-3 rounded-full border-2 border-[#e9be5e]/60 bg-[#3a162b]/95 px-4 py-2.5 text-[#fdf3f7] shadow-[0_12px_28px_-8px_rgba(12,4,10,0.75)] backdrop-blur-md transition active:scale-[0.98]"
          >
            <span className="truncate text-[13.5px] font-extrabold">
              #{highlightIndex + 1} {savedResult.playerName} (You) ·{" "}
              <span className="text-[#fae6b4]">
                {savedResult.score}/{savedResult.total}
              </span>
            </span>
            <span className="shrink-0 text-[12px] font-bold text-[#fae6b4]">
              Jump ↕
            </span>
          </button>
        )}
      </main>
    </div>
  );
}
