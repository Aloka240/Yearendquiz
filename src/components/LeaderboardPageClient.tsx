"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { LeaderboardEntry, PublicQuestion } from "@/types/quiz";
import LeaderboardPodium, {
  getZoneCutoff,
} from "@/components/LeaderboardPodium";
import { isSavedCreatorQuiz } from "@/utils/share";
import { playScorecardRevealSound } from "@/utils/celebrationSound";

interface QuizData {
  id: string;
  creator_name: string;
  questions: PublicQuestion[];
  leaderboard: LeaderboardEntry[];
  leaderboard_total?: number;
  show_play_count?: boolean;
  has_more?: boolean;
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

function getPersonalCheer(
  entries: LeaderboardEntry[],
  highlightIndex: number,
  totalCount: number,
  name: string,
): { text: string; tone: "champion" | "podium" | "mid" | "danger" } {
  const rank = highlightIndex + 1;
  const cutoff = getZoneCutoff(entries.length);
  const current = entries[highlightIndex];
  const above = highlightIndex > 0 ? entries[highlightIndex - 1] : null;
  const diffAbove = current && above ? above.score - current.score : 0;

  if (rank === 1) {
    return {
      text: `${name}, you're #1 — undisputed champion!`,
      tone: "champion",
    };
  }
  if (rank === 2 || rank === 3) {
    return {
      text: `${name}, #${rank} on the podium — Inner Circle status!`,
      tone: "podium",
    };
  }
  if (rank === totalCount && totalCount >= 4) {
    return {
      text: `${name}, dead last (#${rank} of ${totalCount})... do you two even text?`,
      tone: "danger",
    };
  }
  if (highlightIndex >= cutoff) {
    const gap =
      above && diffAbove > 0
        ? ` Only ${diffAbove} ${diffAbove === 1 ? "pt" : "pts"} behind ${above.player_name}!`
        : "";
    return {
      text: `${name}, #${rank} of ${totalCount} — caught lacking!${gap}`,
      tone: "danger",
    };
  }
  const top3 = entries[2];
  const gapToPodium = current && top3 ? top3.score - current.score : 0;
  const podiumNote =
    gapToPodium > 0
      ? ` ${gapToPodium} ${gapToPodium === 1 ? "pt" : "pts"} from the Top 3.`
      : "";
  return {
    text: `${name}, #${rank} of ${totalCount} — holding strong.${podiumNote}`,
    tone: "mid",
  };
}

export default function LeaderboardPageClient({
  quizId,
}: {
  quizId: string;
}) {
  const [status, setStatus] = useState<
    "loading" | "ready" | "not_found" | "error"
  >("loading");
  const [creatorName, setCreatorName] = useState("");
  const [totalQuestions, setTotalQuestions] = useState(10);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [showPlayCount, setShowPlayCount] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [savedResult, setSavedResult] = useState<SavedResult | null>(null);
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
        const res = await fetch(
          `/api/quiz/${encodeURIComponent(quizId)}?limit=20&offset=0`,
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

        setCreatorName(data.creator_name);
        setTotalQuestions(data.questions?.length || 10);
        setEntries(data.leaderboard);
        setTotalCount(
          typeof data.leaderboard_total === "number"
            ? data.leaderboard_total
            : data.leaderboard.length,
        );
        setShowPlayCount(Boolean(data.show_play_count));
        setHasMore(Boolean(data.has_more));
        setSavedResult(readSavedResult(quizId));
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

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const limit = countRef.current;
      const res = await fetch(
        `/api/quiz/${encodeURIComponent(quizId)}?limit=${limit}&offset=0`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as QuizData | null;
      if (data?.leaderboard) {
        setEntries(data.leaderboard);
        if (typeof data.leaderboard_total === "number") {
          setTotalCount(data.leaderboard_total);
        }
        if (typeof data.show_play_count === "boolean") {
          setShowPlayCount(data.show_play_count);
        }
        setHasMore(Boolean(data.has_more));
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleLoadMore = async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      const res = await fetch(
        `/api/quiz/${encodeURIComponent(quizId)}?limit=20&offset=${entries.length}`,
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

  // Auto-refresh every 15s while tab is visible.
  useEffect(() => {
    if (status !== "ready") return;
    let active = true;

    const pull = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(
          `/api/quiz/${encodeURIComponent(quizId)}?limit=${countRef.current}&offset=0`,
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
        }
      } catch {
        // Ignore transient polling hiccups.
      }
    };

    const id = window.setInterval(() => void pull(), 15000);
    const onVis = () => {
      if (document.visibilityState === "visible") void pull();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      active = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [status, quizId]);

  const handleJumpToMe = () => {
    document
      .getElementById("my-rank-row")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const cheer =
    savedResult && highlightIndex !== -1
      ? getPersonalCheer(
          entries,
          highlightIndex,
          totalCount,
          savedResult.playerName,
        )
      : null;

  const ctaLabel = "Make Your Own Quiz";

  const backHref =
    isCreator && !savedResult ? `/q/${quizId}?view=creator` : `/q/${quizId}`;

  return (
    <div className="leaderboard-backdrop min-h-[100dvh] w-full">
      <main className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col px-4 py-6 pb-24 sm:py-9">
        {/* Soft plum/pink/gold ambient dots — clear of the Back button */}
        <span
          aria-hidden="true"
          className="animate-twinkle pointer-events-none absolute top-4 right-5 h-2.5 w-2.5 rounded-full bg-[#e9be5e]/75"
        />
        <span
          aria-hidden="true"
          className="animate-twinkle pointer-events-none absolute top-28 right-6 h-2 w-2 rounded-full bg-[#efb3c4]/75 [animation-delay:0.9s]"
        />
        <span
          aria-hidden="true"
          className="animate-twinkle pointer-events-none absolute top-52 left-3 h-2 w-2 rounded-full bg-[#c896c0]/70 [animation-delay:1.6s]"
        />

        {/* Brand wordmark */}
        <div className="mb-3 text-center">
          <Link
            href="/"
            className="font-display inline-block text-[29px] leading-none font-bold tracking-[-0.02em] text-[#f8f0f4]"
          >
            Day Ones <span className="text-[#e9be5e]">&apos;26</span>
          </Link>
        </div>

        {/* Back button row positioned cleanly below wordmark */}
        <div className="mb-3 flex items-center justify-between">
          <Link
            href={backHref}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#f8e6ee]/20 bg-[#220d1a]/65 px-3.5 py-1.5 text-[13.5px] font-bold text-[#f0dbe6] transition hover:border-[#e9be5e]/60 hover:text-[#fff3cf]"
          >
            <span aria-hidden="true">←</span> Back
          </Link>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#e9be5e]/45 bg-[#e9be5e]/15 px-3.5 py-1 text-[11px] font-extrabold tracking-[0.08em] text-[#fae6b4] uppercase">
            Live Leaderboard
          </div>

          <span className="w-[68px]" aria-hidden="true" />
        </div>

        {/* Header */}
        <header className="mb-5 text-center">
          <h1 className="font-display text-[29px] leading-[1.12] font-bold tracking-[-0.02em] text-[#fdf6f9] sm:text-[31px]">
            Hall of Fame
          </h1>
          {creatorName && (
            <p className="mt-1.5 text-[15px] font-semibold text-[#e6cede]">
              <span className="font-display text-[19px] font-bold text-[#fae6b4]">
                {/s$/i.test(creatorName) ? `${creatorName}'` : `${creatorName}'s`}
              </span>{" "}
              top crew in 2026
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
            {/* Personal Victory / Roast Banner */}
            {cheer && (
              <div
                className={`rounded-2xl border px-4 py-3 text-center ${
                  cheer.tone === "champion"
                    ? "border-[#e9be5e]/70 bg-gradient-to-r from-[#e9be5e]/28 via-[#f4cf72]/22 to-[#e9be5e]/28 text-[#fff6dc]"
                    : cheer.tone === "podium"
                      ? "border-[#e3a8b8]/60 bg-[#d88aa4]/22 text-[#fff0f5]"
                      : cheer.tone === "danger"
                        ? "border-[#d86b86]/65 bg-[#8f2944]/40 text-[#ffe6ed]"
                        : "border-[#c896c0]/45 bg-[#643056]/40 text-[#f8eaf3]"
                }`}
              >
                <p className="text-[14px] font-bold">{cheer.text}</p>
              </div>
            )}

            {/* Main Stepped Podium + Neighbor Window + Catch-Up Zone Card */}
            <div className="story-card rounded-[28px] p-5 sm:p-6">
              <LeaderboardPodium
                entries={entries}
                totalQuestions={totalQuestions}
                totalCount={totalCount}
                showPlayCount={showPlayCount}
                highlightIndex={highlightIndex}
                hasMore={hasMore}
                isLoadingMore={isLoadingMore}
                isRefreshing={isRefreshing}
                onRefresh={() => void handleRefresh()}
                onLoadMore={() => void handleLoadMore()}
              />
            </div>

            <p className="px-2 text-center text-[13px] font-semibold text-[#d9bdcd]">
              {cheer?.tone === "danger"
                ? "Maybe grab a coffee and catch up before 2027."
                : "Every score is a memory worth keeping in 2026."}
            </p>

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
