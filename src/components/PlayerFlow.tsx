"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { LeaderboardEntry, PublicQuestion } from "@/types/quiz";
import { downloadStoryCard } from "@/utils/storyCard";
import { personalizeQuestion } from "@/utils/personalize";
import {
  playChampionSound,
  playScorecardRevealSound,
  unlockCelebrationAudio,
} from "@/utils/celebrationSound";
import LeaderboardPodium from "@/components/LeaderboardPodium";
import WinterSnowglobe from "@/components/WinterSnowglobe";
import {
  buildQuizShareUrl,
  buildWhatsAppHref,
  copyTextToClipboard,
  isSavedCreatorQuiz,
  shareToInstagram,
} from "@/utils/share";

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
  selectedAnswers?: number[];
  correctAnswers?: number[];
}

type Stage =
  | "loading"
  | "error"
  | "not_found"
  | "creator_view"
  | "name_gate"
  | "playing"
  | "result";

function StarIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
    >
      <path d="M12 2.4l2.75 5.83 6.4.84-4.68 4.46 1.18 6.37L12 16.8l-5.65 3.1 1.18-6.37L2.85 9.07l6.4-.84L12 2.4z" />
    </svg>
  );
}

function GiftIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
    >
      <path d="M9.5 3.5a2.5 2.5 0 0 1 2.25 1.42L12 5.4l.25-.48a2.5 2.5 0 1 1 2.25 3.58H20a1 1 0 0 1 1 1v2.5a1 1 0 0 1-1 1h-7V8.5h-2V13H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1h5.5a2.5 2.5 0 0 1 0-5ZM4 14.5h7V21H5a1 1 0 0 1-1-1v-5.5Zm9 0h7V20a1 1 0 0 1-1 1h-6v-6.5Z" />
    </svg>
  );
}

function getRankBadge(score: number, total: number): {
  label: string;
  tagline: string;
  isBestFriends: boolean;
} {
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const isBestFriends =
    total === 10
      ? score > 8
      : total === 15
        ? score > 12
        : total > 0 && score / total > 0.8;

  if (isBestFriends) {
    return {
      label: "Best Friends",
      tagline: "certified best friend status — you know them inside out.",
      isBestFriends: true,
    };
  }
  if (pct <= 30) {
    return {
      label: "Do we even know each other?",
      tagline: "time to catch up before 2027.",
      isBestFriends: false,
    };
  }
  if (pct <= 60) {
    return {
      label: "Casual Friend",
      tagline: "solid vibes — room to climb the board.",
      isBestFriends: false,
    };
  }
  return {
    label: "2026 Inner Circle",
    tagline: "certified day one status.",
    isBestFriends: false,
  };
}

function isNumberArray(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.every((n) => typeof n === "number" && Number.isInteger(n))
  );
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
        attemptId: typeof parsed.attemptId === "string" ? parsed.attemptId : undefined,
        score: parsed.score,
        total: parsed.total,
        playerName: parsed.playerName,
        selectedAnswers: isNumberArray(parsed.selectedAnswers)
          ? parsed.selectedAnswers
          : undefined,
        correctAnswers: isNumberArray(parsed.correctAnswers)
          ? parsed.correctAnswers
          : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export default function PlayerFlow({ quizId }: { quizId: string }) {
  const [stage, setStage] = useState<Stage>("loading");
  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [loadError, setLoadError] = useState("");

  const [playerName, setPlayerName] = useState("");
  const [nameError, setNameError] = useState("");

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<(number | null)[]>([]);
  const [transitionKey, setTransitionKey] = useState(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const [result, setResult] = useState<SavedResult | null>(null);
  const [correctAnswers, setCorrectAnswers] = useState<number[] | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardTotal, setLeaderboardTotal] = useState(0);
  const [showPlayCount, setShowPlayCount] = useState(false);
  const [hasMoreLeaderboard, setHasMoreLeaderboard] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [showAnswers, setShowAnswers] = useState(false);
  const [isGeneratingCard, setIsGeneratingCard] = useState(false);
  const [cardSaved, setCardSaved] = useState(false);
  const [cardError, setCardError] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [igFeedback, setIgFeedback] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [isCreatorOwner, setIsCreatorOwner] = useState(false);

  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const igTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAdvanceTimer = () => {
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      if (cardTimerRef.current) clearTimeout(cardTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (igTimerRef.current) clearTimeout(igTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadQuiz() {
      try {
        const res = await fetch(`/api/quiz/${encodeURIComponent(quizId)}`, {
          cache: "no-store",
        });

        if (!active) return;

        if (res.status === 404) {
          setStage("not_found");
          return;
        }

        const data = (await res.json().catch(() => null)) as
          | (QuizData & { error?: string })
          | null;

        if (!res.ok || !data || !Array.isArray(data.questions)) {
          setLoadError(data?.error ?? "Couldn't load this quiz right now.");
          setStage("error");
          return;
        }

        setQuiz(data);
        setLeaderboard(data.leaderboard ?? []);
        setLeaderboardTotal(
          typeof data.leaderboard_total === "number"
            ? data.leaderboard_total
            : (data.leaderboard?.length ?? 0),
        );
        setShowPlayCount(Boolean(data.show_play_count));
        setHasMoreLeaderboard(Boolean(data.has_more));
        setSelectedAnswers(new Array(data.questions.length).fill(null));
        setShareUrl(buildQuizShareUrl(data.id));

        const saved = readSavedResult(quizId);
        const owner = isSavedCreatorQuiz(quizId);
        const wantsCreatorView =
          new URLSearchParams(window.location.search).get("view") === "creator";

        setIsCreatorOwner(owner);

        if (saved) {
          setResult(saved);
          setPlayerName(saved.playerName);
          if (
            saved.selectedAnswers &&
            saved.selectedAnswers.length === data.questions.length
          ) {
            setSelectedAnswers(saved.selectedAnswers);
          }
          if (
            saved.correctAnswers &&
            saved.correctAnswers.length === data.questions.length
          ) {
            setCorrectAnswers(saved.correctAnswers);
          }
        }

        if (wantsCreatorView && owner) {
          setStage("creator_view");
        } else if (saved) {
          setStage("result");
        } else if (owner) {
          setStage("creator_view");
        } else {
          setStage("name_gate");
        }
      } catch {
        if (!active) return;
        setLoadError("Connection hiccup — check your signal and refresh.");
        setStage("error");
      }
    }

    void loadQuiz();
    return () => {
      active = false;
    };
  }, [quizId]);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim()) {
      setNameError("Enter your name to join the leaderboard!");
      return;
    }
    setNameError("");
    setStage("playing");
    setTransitionKey((k) => k + 1);
  };

  const handleSelectOption = (optionIndex: number) => {
    if (!quiz || isSubmitting) return;
    clearAdvanceTimer();
    setSubmitError("");

    try {
      navigator.vibrate?.(35);
    } catch {
      // Ignore unsupported vibration APIs.
    }

    const updated = [...selectedAnswers];
    updated[currentIndex] = optionIndex;
    setSelectedAnswers(updated);

    const isLastQuestion = currentIndex === quiz.questions.length - 1;
    if (!isLastQuestion) {
      const nextIdx = currentIndex + 1;
      advanceTimerRef.current = setTimeout(() => {
        advanceTimerRef.current = null;
        setCurrentIndex(nextIdx);
        setTransitionKey((k) => k + 1);
      }, 240);
    }
  };

  const handleBack = () => {
    clearAdvanceTimer();
    setSubmitError("");
    if (currentIndex === 0) {
      setStage("name_gate");
      setTransitionKey((k) => k + 1);
      return;
    }
    setCurrentIndex((i) => i - 1);
    setTransitionKey((k) => k + 1);
  };

  const handleSubmit = async () => {
    if (!quiz || isSubmitting) return;
    clearAdvanceTimer();
    setSubmitError("");

    const unansweredIdx = selectedAnswers.findIndex((a) => a === null);
    if (unansweredIdx !== -1) {
      setCurrentIndex(unansweredIdx);
      setSubmitError("Pick an answer for this question first!");
      setTransitionKey((k) => k + 1);
      return;
    }

    const cleanName = playerName.trim();
    unlockCelebrationAudio();
    setIsSubmitting(true);
    try {
      const res = await fetch(
        `/api/quiz/${encodeURIComponent(quizId)}/submit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            player_name: cleanName,
            selected_answers: selectedAnswers as number[],
          }),
        },
      );

      const data = (await res.json().catch(() => null)) as {
        attempt_id?: string;
        score?: number;
        total?: number;
        correct_answers?: number[];
        leaderboard?: LeaderboardEntry[];
        leaderboard_total?: number;
        show_play_count?: boolean;
        has_more?: boolean;
        error?: string;
      } | null;

      if (
        !res.ok ||
        typeof data?.score !== "number" ||
        typeof data?.total !== "number"
      ) {
        setSubmitError(data?.error ?? "Couldn't check your score. Try again!");
        return;
      }

      const saved: SavedResult = {
        attemptId:
          typeof data.attempt_id === "string" ? data.attempt_id : undefined,
        score: data.score,
        total: data.total,
        playerName: cleanName,
        selectedAnswers: selectedAnswers as number[],
        correctAnswers: data.correct_answers ?? [],
      };

      try {
        window.localStorage.setItem(`played_${quizId}`, JSON.stringify(saved));
      } catch {
        // Ignore storage errors in restricted webviews.
      }

      setResult(saved);
      setCorrectAnswers(data.correct_answers ?? null);
      setLeaderboard(data.leaderboard ?? []);
      setLeaderboardTotal(
        typeof data.leaderboard_total === "number"
          ? data.leaderboard_total
          : (data.leaderboard?.length ?? 0),
      );
      setShowPlayCount(Boolean(data.show_play_count));
      setHasMoreLeaderboard(Boolean(data.has_more));
      setShowAnswers(false);
      setStage("result");
      setTransitionKey((k) => k + 1);
      playChampionSound();
    } catch {
      setSubmitError("Lost connection for a sec — try checking again!");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyShareLink = async () => {
    const url = shareUrl || buildQuizShareUrl(quizId);
    const didCopy = await copyTextToClipboard(url);
    if (didCopy) {
      setCopiedLink(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleLoadMoreLeaderboard = async () => {
    if (isLoadingMore || !hasMoreLeaderboard) return;
    setIsLoadingMore(true);
    try {
      const offset = leaderboard.length;
      const res = await fetch(
        `/api/quiz/${encodeURIComponent(quizId)}?limit=20&offset=${offset}&leaderboard_only=1`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as QuizData | null;
      if (data?.leaderboard) {
        setLeaderboard((prev) => {
          const seenIds = new Set(prev.map((e) => e.id).filter(Boolean));
          const fresh = data.leaderboard.filter(
            (e) => !e.id || !seenIds.has(e.id),
          );
          return [...prev, ...fresh];
        });
        if (typeof data.leaderboard_total === "number") {
          setLeaderboardTotal(data.leaderboard_total);
        }
        setHasMoreLeaderboard(Boolean(data.has_more));
      }
    } finally {
      setIsLoadingMore(false);
    }
  };

  const leaderboardCountRef = useRef(20);
  useEffect(() => {
    leaderboardCountRef.current = Math.min(100, Math.max(20, leaderboard.length));
  }, [leaderboard.length]);

  // Auto-refresh leaderboard every 30s while viewing the creator board (only when tab is visible).
  useEffect(() => {
    if (stage !== "creator_view") return;
    let active = true;

    const pullLatest = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const limit = leaderboardCountRef.current;
        const res = await fetch(
          `/api/quiz/${encodeURIComponent(quizId)}?limit=${limit}&offset=0&leaderboard_only=1`,
          { cache: "no-store" },
        );
        if (!res.ok || !active) return;
        const data = (await res.json().catch(() => null)) as QuizData | null;
        if (active && data?.leaderboard) {
          setLeaderboard(data.leaderboard);
          if (typeof data.leaderboard_total === "number") {
            setLeaderboardTotal(data.leaderboard_total);
          }
          if (typeof data.show_play_count === "boolean") {
            setShowPlayCount(data.show_play_count);
          }
          setHasMoreLeaderboard(Boolean(data.has_more));
        }
      } catch {
        // Silently ignore transient polling errors.
      }
    };

    const intervalId = window.setInterval(() => {
      void pullLatest();
    }, 30000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void pullLatest();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [stage, quizId]);

  const handleShareInstagram = async () => {
    const url = shareUrl || buildQuizShareUrl(quizId);
    const outcome = await shareToInstagram(url, quiz?.creator_name);
    if (outcome === "copied") {
      setIgFeedback(true);
      if (igTimerRef.current) clearTimeout(igTimerRef.current);
      igTimerRef.current = setTimeout(() => setIgFeedback(false), 3000);
    }
  };

  const whatsappHref = shareUrl
    ? buildWhatsAppHref(shareUrl, quiz?.creator_name)
    : "#";

  const badge = result ? getRankBadge(result.score, result.total) : null;

  const handleDownloadStoryCard = async () => {
    if (!quiz || !result || !badge || isGeneratingCard) return;
    unlockCelebrationAudio();
    playScorecardRevealSound();
    setCardError("");
    setIsGeneratingCard(true);

    try {
      await downloadStoryCard({
        playerName: result.playerName,
        creatorName: quiz.creator_name,
        score: result.score,
        total: result.total,
        badgeLabel: badge.label,
        badgeTagline: badge.tagline,
      });
      setCardSaved(true);
      if (cardTimerRef.current) clearTimeout(cardTimerRef.current);
      cardTimerRef.current = setTimeout(() => setCardSaved(false), 2600);
    } catch {
      setCardError("Couldn't generate image — try again or take a screenshot!");
    } finally {
      setIsGeneratingCard(false);
    }
  };

  const totalQuestions = quiz?.questions.length ?? 0;
  const currentQuestion = quiz?.questions[currentIndex];
  const progressPercent =
    totalQuestions > 0 ? Math.round(((currentIndex + 1) / totalQuestions) * 100) : 0;
  const isFinalQuestion =
    totalQuestions > 0 && currentIndex === totalQuestions - 1;
  const currentSelection = selectedAnswers[currentIndex] ?? null;

  return (
    <main className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col px-4 py-6 sm:py-9">
      {/* Subtle festive sparkle accents */}
      <span
        aria-hidden="true"
        className="animate-twinkle pointer-events-none absolute top-7 left-5 text-gold/75"
      >
        <StarIcon className="h-3.5 w-3.5" />
      </span>
      <span
        aria-hidden="true"
        className="animate-twinkle pointer-events-none absolute top-14 right-6 text-snow/55 [animation-delay:1.1s]"
      >
        <StarIcon className="h-3 w-3" />
      </span>

      {/* Brand Header */}
      <header className="mb-5 text-center">
        <Link href="/" className="inline-block">
          <div className="font-display text-[38px] leading-none font-bold tracking-[-0.02em] text-snow sm:text-[42px]">
            Day Ones <span className="text-gold">&apos;26</span>
          </div>
        </Link>
        <div className="mx-auto mt-2.5 flex max-w-[200px] items-center gap-3">
          <span className="h-[1.5px] flex-1 rounded-full bg-gold/40" />
          <span className="flex items-center gap-2">
            <GiftIcon className="h-3.5 w-3.5 text-ribbon" />
            <StarIcon className="h-3.5 w-3.5 text-gold" />
          </span>
          <span className="h-[1.5px] flex-1 rounded-full bg-gold/40" />
        </div>
      </header>

      {/* LOADING */}
      {stage === "loading" && (
        <section className="flex flex-1 flex-col justify-center">
          <div className="story-card rounded-[28px] p-7 text-center">
            <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-snow-border border-t-[#8f3542]" />
            <p className="font-display text-[19px] font-semibold text-cocoa">
              Loading quiz…
            </p>
          </div>
        </section>
      )}

      {/* NOT FOUND */}
      {stage === "not_found" && (
        <section className="animate-stage-in flex flex-1 flex-col justify-center">
          <div className="story-card rounded-[28px] p-7 text-center">
            <h1 className="font-display text-[26px] font-bold text-cocoa">
              Quiz not found
            </h1>
            <p className="mt-2.5 text-[15px] font-semibold text-cocoa-soft">
              This link might have a typo or doesn&apos;t exist anymore.
            </p>
            <Link
              href="/"
              className="btn-cranberry font-display mt-6 flex min-h-[54px] w-full items-center justify-center rounded-2xl px-6 text-[18px] font-semibold transition"
            >
              Create Your Own 2026 Quiz
            </Link>
          </div>
        </section>
      )}

      {/* ERROR */}
      {stage === "error" && (
        <section className="animate-stage-in flex flex-1 flex-col justify-center">
          <div className="story-card rounded-[28px] p-7 text-center">
            <h1 className="font-display text-[24px] font-bold text-cocoa">
              Something went sideways
            </h1>
            <p className="mt-2.5 text-[15px] font-semibold text-cocoa-soft">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-cranberry font-display mt-6 flex min-h-[54px] w-full cursor-pointer items-center justify-center rounded-2xl px-6 text-[18px] font-semibold transition"
            >
              Try Again
            </button>
          </div>
        </section>
      )}

      {/* CREATOR VIEW: Direct Leaderboard + Re-Share */}
      {stage === "creator_view" && quiz && (
        <section
          key={`creator-${transitionKey}`}
          className="animate-stage-in flex flex-1 flex-col gap-4 pb-6"
        >
          <div className="story-card rounded-[28px] p-6 text-center">
            <span className="rank-badge-frame bg-gold-lip/65">
              <span className="rank-badge-inner bg-gold-soft text-[12px] font-extrabold text-cocoa uppercase tracking-[0.06em]">
                Your Quiz
              </span>
            </span>

            <h1 className="font-display mt-3.5 text-[28px] leading-[1.15] font-bold text-cocoa">
              {quiz.creator_name}&apos;s Leaderboard
            </h1>
            <p className="mt-1.5 text-[14.5px] font-semibold text-cocoa-soft">
              {showPlayCount && leaderboardTotal > 5
                ? `${leaderboardTotal} friends have played so far`
                : "Share your link to see who knows you best!"}
            </p>

            {/* Clickable Share URL bar */}
            <a
              href={shareUrl}
              className="group mt-5 block rounded-2xl border-2 border-snow-border bg-snow-warm px-4 py-3 text-left transition hover:border-[#8f3542]/60 hover:bg-[#f7ede2]"
            >
              <span className="mb-1 flex items-center justify-between text-[12px] font-bold text-cocoa-muted">
                <span>Quiz link</span>
                <span className="text-[#3f627a] transition group-hover:translate-x-0.5">
                  Preview ↗
                </span>
              </span>
              <p className="truncate font-mono text-[13px] font-semibold text-cocoa">
                {shareUrl}
              </p>
            </a>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className={`font-display flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 text-[17px] font-semibold transition ${
                  copiedLink
                    ? "border-2 border-[#4d7b99] bg-[#d8e6f0] text-[#284a61]"
                    : "btn-cranberry"
                }`}
              >
                {copiedLink ? (
                  <>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="h-5 w-5"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.25 7.3a1 1 0 0 1-1.42.004L3.29 9.258a1 1 0 1 1 1.414-1.414l4.04 4.04 6.543-6.588a1 1 0 0 1 1.417-.006Z"
                        clipRule="evenodd"
                      />
                    </svg>
                    Link copied
                  </>
                ) : (
                  <>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="h-4.5 w-4.5"
                    >
                      <path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h6A1.5 1.5 0 0 1 16 3.5v8a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 7 11.5v-8ZM4 6.5A1.5 1.5 0 0 1 5.5 5H6v6.5A2.5 2.5 0 0 0 8.5 14H13v1.5A1.5 1.5 0 0 1 11.5 17h-6A1.5 1.5 0 0 1 4 15.5v-9Z" />
                    </svg>
                    Copy link
                  </>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-gold font-display flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-[16px] font-semibold transition"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="h-4.5 w-4.5 shrink-0"
                  >
                    <path d="M12 2a9.9 9.9 0 0 0-8.5 15l-1.3 4.7 4.8-1.3A9.9 9.9 0 1 0 12 2Zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-2.8.8.8-2.7-.2-.3A8 8 0 1 1 12 20Zm4.4-5.9c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.6.1-.2.2-.7.8-.8 1-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-1.9-1.2 7 7 0 0 1-1.3-1.6c-.1-.2 0-.4.1-.5l.4-.4c.1-.2.2-.3.3-.5.1-.2 0-.3 0-.5l-.7-1.7c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.3s1 2.7 1.1 2.9c.2.2 2 3 4.8 4.2.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.6-.1 1.4-.6 1.6-1.1.2-.5.2-1 .1-1.1 0-.1-.2-.2-.5-.3Z" />
                  </svg>
                  WhatsApp
                </a>

                <button
                  type="button"
                  onClick={() => void handleShareInstagram()}
                  className="font-display flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#8f3542] via-[#a6445d] to-[#c47a4c] px-4 text-[16px] font-semibold text-[#fdf5eb] shadow-[0_5px_0_#5d1e27] transition hover:brightness-105 active:translate-y-[3px] active:shadow-[0_2px_0_#5d1e27]"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    className="h-4.5 w-4.5 shrink-0"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                  </svg>
                  {igFeedback ? "Copied for IG" : "Instagram"}
                </button>
              </div>
            </div>
          </div>

          <div className="story-card rounded-[28px] p-5 sm:p-6">
            <h2 className="font-display mb-4 text-center text-[22px] font-bold text-cocoa">
              Live Leaderboard
            </h2>
            <LeaderboardPodium
              entries={leaderboard}
              totalQuestions={quiz.questions.length}
              totalCount={leaderboardTotal}
              showPlayCount={showPlayCount}
              highlightIndex={-1}
              hasMore={hasMoreLeaderboard}
              isLoadingMore={isLoadingMore}
              onLoadMore={() => void handleLoadMoreLeaderboard()}
            />
            <Link
              href={`/q/${quiz.id}/leaderboard`}
              onClick={() => {
                unlockCelebrationAudio();
                playScorecardRevealSound();
              }}
              className="btn-plum font-display mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-[16px] font-semibold transition"
            >
              Open Full Leaderboard →
            </Link>
          </div>

          {result && (
            <button
              type="button"
              onClick={() => {
                setStage("result");
                setTransitionKey((k) => k + 1);
              }}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-2xl border-2 border-snow/25 bg-cranberry-deep/70 text-[14.5px] font-bold text-snow transition hover:border-gold hover:text-gold"
            >
              View My Score →
            </button>
          )}

          <Link
            href="/"
            className="btn-gold font-display flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl px-6 text-[18px] font-bold transition"
          >
            Create Another Quiz
            <span aria-hidden="true">→</span>
          </Link>
        </section>
      )}

      {/* STAGE 1: NAME GATE */}
      {stage === "name_gate" && quiz && (
        <section
          key={`gate-${transitionKey}`}
          className="animate-stage-in flex flex-1 flex-col justify-center pb-14 sm:pb-16"
        >
          <div className="story-card rounded-[28px] p-6 sm:p-7">
            <div className="mb-5 text-center">
              <WinterSnowglobe />

              <h1 className="font-display text-[26px] leading-[1.18] font-bold text-cocoa sm:text-[28px]">
                How well do you know{" "}
                <span className="text-[#8f3542]">{quiz.creator_name}</span> in
                2026?
              </h1>
              <p className="mt-2.5 text-[15px] font-semibold text-cocoa-soft">
                {quiz.questions.length} quick questions · One shot at the
                leaderboard.
              </p>
            </div>

            <form onSubmit={handleStart} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="player-name"
                  className="mb-1.5 block text-[13.5px] font-bold text-cocoa"
                >
                  Write your name
                </label>
                <input
                  id="player-name"
                  type="text"
                  autoComplete="given-name"
                  maxLength={32}
                  placeholder="e.g. Sam, Priya, Leo..."
                  value={playerName}
                  onChange={(e) => {
                    setPlayerName(e.target.value);
                    if (nameError) setNameError("");
                  }}
                  className="w-full rounded-2xl border-2 border-snow-border bg-snow-warm px-4 py-3.5 text-[16px] font-bold text-cocoa placeholder:text-cocoa-muted/75 outline-none transition focus:border-[#8f3542] focus:bg-[#f7ede2] focus:ring-4 focus:ring-[#8f3542]/12"
                />
                {nameError && (
                  <p
                    role="alert"
                    className="mt-2 text-[13px] font-bold text-[#8f3542]"
                  >
                    {nameError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="btn-cranberry font-display flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 text-[19px] font-semibold transition"
              >
                Start Quiz
                <span aria-hidden="true">→</span>
              </button>
            </form>

            {showPlayCount && leaderboardTotal > 5 && (
              <p className="mt-4 text-center text-[13px] font-bold text-cocoa-muted">
                {leaderboardTotal} friends have already played
              </p>
            )}
          </div>
        </section>
      )}

      {/* STAGE 2: ANSWERING FLOW */}
      {stage === "playing" && quiz && currentQuestion && (
        <section
          key={`play-${currentIndex}-${transitionKey}`}
          className="animate-stage-in flex flex-1 flex-col"
        >
          {/* Top Bar */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-full bg-cranberry-deep/70 px-3.5 py-1.5 text-[14px] font-bold text-ribbon transition hover:bg-cranberry-deep hover:text-snow active:scale-95"
            >
              <span aria-hidden="true">←</span> Back
            </button>

            <span className="font-display text-[15.5px] font-semibold text-snow">
              Question <span className="text-gold">{currentIndex + 1}</span> of{" "}
              {totalQuestions}
            </span>

            <span className="w-[72px]" aria-hidden="true" />
          </div>

          {/* Progress Bar */}
          <div
            role="progressbar"
            aria-valuenow={currentIndex + 1}
            aria-valuemin={1}
            aria-valuemax={totalQuestions}
            aria-label={`Question ${currentIndex + 1} of ${totalQuestions}`}
            className="mb-5 h-3.5 w-full overflow-hidden rounded-full bg-cranberry-deep/85 p-0.5"
          >
            <div
              className="progress-fill h-full rounded-full transition-[width] duration-400 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Question Card */}
          <div className="story-card flex flex-1 flex-col rounded-[28px] p-5 sm:p-6">
            <span className="mb-2 text-[12px] font-extrabold tracking-[0.06em] text-[#8f3542] uppercase">
              {quiz.creator_name}&apos;s Quiz
            </span>

            <h2 className="font-display mb-6 text-[23px] leading-[1.24] font-semibold text-cocoa sm:text-[25px]">
              {personalizeQuestion(currentQuestion.question, quiz.creator_name)}
            </h2>

            <div className="space-y-3">
              {currentQuestion.options.map((opt, idx) => {
                const isSelected = currentSelection === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleSelectOption(idx)}
                    className={`flex min-h-[60px] w-full cursor-pointer items-center gap-3 rounded-2xl border-2 px-3.5 py-3 text-left transition active:scale-[0.985] ${
                      isSelected
                        ? "border-gold-lip bg-gold-soft shadow-[0_4px_0_rgba(168,126,52,0.35)]"
                        : "border-snow-border bg-snow-warm hover:border-snow-lip hover:bg-[#f7ede2]"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-[13.5px] font-extrabold transition ${
                        isSelected
                          ? "border-gold-lip bg-gold text-[#2b1217]"
                          : "border-snow-lip bg-[#e4d3c2] text-cocoa-soft"
                      }`}
                    >
                      {isSelected ? "✓" : String.fromCharCode(65 + idx)}
                    </span>
                    <span className="text-[16px] leading-snug font-bold text-cocoa">
                      {personalizeQuestion(opt, quiz.creator_name)}
                    </span>
                  </button>
                );
              })}
            </div>

            {submitError && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-[#8f3542]/30 bg-[#8f3542]/10 px-3 py-2 text-center text-[13.5px] font-bold text-[#8f3542]"
              >
                {submitError}
              </p>
            )}

            {isFinalQuestion && currentSelection !== null ? (
              <div className="mt-auto pt-6">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleSubmit()}
                  className="btn-cranberry font-display flex min-h-[58px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 text-[19px] font-semibold transition disabled:opacity-70"
                >
                  {isSubmitting ? "Checking your score…" : "Check Score →"}
                </button>
              </div>
            ) : (
              <p className="mt-auto pt-6 text-center text-[12.5px] font-bold text-cocoa-muted">
                {isFinalQuestion
                  ? "Pick your final answer to check your score"
                  : "Tap an option to lock in & move ahead"}
              </p>
            )}
          </div>
        </section>
      )}

      {/* STAGE 3: RESULT, CHECK ANSWERS & LIVE LEADERBOARD */}
      {stage === "result" && quiz && result && badge && (
        <section
          key={`result-${transitionKey}`}
          className="animate-stage-in flex flex-1 flex-col gap-4 pb-6"
        >
          {/* Score Card */}
          <div
            className={`story-card rounded-[28px] p-6 text-center ${
              badge.isBestFriends
                ? "ring-2 ring-gold/80 shadow-[0_8px_0_rgba(24,7,12,0.42),0_0_32px_-6px_rgba(216,178,110,0.48)]"
                : ""
            }`}
          >
            <div
              className={
                badge.isBestFriends
                  ? "inline-block drop-shadow-[0_4px_10px_rgba(143,53,66,0.28)]"
                  : "inline-block"
              }
            >
              <span
                className={`rank-badge-frame ${
                  badge.isBestFriends
                    ? "rank-badge-frame-best bg-gradient-to-r from-[#b8862e] via-[#f0cf85] to-[#b8862e]"
                    : "bg-gold-lip/65"
                }`}
              >
                <span
                  className={`rank-badge-inner text-[12px] font-extrabold uppercase tracking-[0.08em] ${
                    badge.isBestFriends
                      ? "rank-badge-inner-best bg-gradient-to-r from-[#7d2436] via-[#983146] to-[#7d2436] text-[#fdf6ee]"
                      : "bg-gold-soft text-cocoa"
                  }`}
                >
                  {badge.label}
                </span>
              </span>
            </div>

            <div
              className={`font-display mt-4 text-[56px] leading-none font-bold tracking-[-0.03em] ${
                badge.isBestFriends ? "text-[#8f3542]" : "text-cocoa"
              }`}
            >
              {result.score}
              <span className="text-[30px] text-cocoa-muted">
                {" "}
                / {result.total}
              </span>
            </div>

            {badge.isBestFriends && (
              <div
                aria-hidden="true"
                className="mx-auto mt-2.5 h-1 w-14 rounded-full bg-gold"
              />
            )}

            <p className="mt-2 text-[15px] font-bold text-[#3f627a]">
              {result.playerName}, {badge.tagline}
            </p>
            <p className="mt-1 text-[13px] font-semibold text-cocoa-soft">
              How well you know {quiz.creator_name} in 2026
            </p>

            {/* Download 9:16 Story Card */}
            <button
              type="button"
              disabled={isGeneratingCard}
              onClick={() => void handleDownloadStoryCard()}
              className={`font-display mt-5 flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 text-[17px] font-semibold transition disabled:opacity-70 ${
                cardSaved
                  ? "border-2 border-[#4b9a6b] bg-[#d9efe0] text-[#1f5c3a]"
                  : "btn-cranberry"
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-5 w-5"
              >
                <path d="M10 2.5a.75.75 0 0 1 .75.75v7.69l2.47-2.47a.75.75 0 1 1 1.06 1.06l-3.75 3.75a.75.75 0 0 1-1.06 0L5.72 9.53a.75.75 0 0 1 1.06-1.06l2.47 2.47V3.25A.75.75 0 0 1 10 2.5ZM3.75 13.5a.75.75 0 0 1 .75.75v1.5c0 .414.336.75.75.75h9.5a.75.75 0 0 0 .75-.75v-1.5a.75.75 0 0 1 1.5 0v1.5A2.25 2.25 0 0 1 14.75 18h-9.5A2.25 2.25 0 0 1 3 15.75v-1.5a.75.75 0 0 1 .75-.75Z" />
              </svg>
              {isGeneratingCard
                ? "Creating Story Card…"
                : cardSaved
                  ? "Saved! Ready for Stories ✓"
                  : "Download Story Card"}
            </button>
            {cardError && (
              <p
                role="alert"
                className="mt-2 text-[12.5px] font-bold text-[#8f3542]"
              >
                {cardError}
              </p>
            )}

            {/* Collapsible Check Answers */}
            {correctAnswers && correctAnswers.length === quiz.questions.length && (
              <div className="mt-3">
                <button
                  type="button"
                  aria-expanded={showAnswers}
                  onClick={() => setShowAnswers((prev) => !prev)}
                  className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-snow-border bg-snow-warm px-4 text-[14.5px] font-extrabold text-cocoa transition hover:border-snow-lip active:scale-[0.99]"
                >
                  {showAnswers ? "Hide Answers" : "Check Answers"}
                  <span aria-hidden="true">{showAnswers ? "▲" : "▼"}</span>
                </button>

                {showAnswers && (
                  <div className="mt-3 space-y-3 text-left">
                    {quiz.questions.map((q, idx) => {
                      const picked = selectedAnswers[idx];
                      const correct = correctAnswers[idx];
                      const isRight = picked === correct;

                      return (
                        <div
                          key={q.id ?? idx}
                          className="rounded-2xl border-2 border-snow-border bg-snow-warm p-3.5"
                        >
                          <p className="font-display text-[15.5px] leading-snug font-semibold text-cocoa">
                            {idx + 1}.{" "}
                            {personalizeQuestion(q.question, quiz.creator_name)}
                          </p>

                          <div className="mt-2.5 space-y-1.5 text-[13.5px] font-bold">
                            <div
                              className={`flex items-start gap-2 rounded-xl border px-3 py-2 ${
                                isRight
                                  ? "border-[#4b9a6b] bg-[#d9efe0] text-[#1f5c3a]"
                                  : "border-[#c05561] bg-[#f3d8da] text-[#84242f]"
                              }`}
                            >
                              <span aria-hidden="true">
                                {isRight ? "✓" : "✕"}
                              </span>
                              <span>
                                You picked:{" "}
                                {picked !== null && picked !== undefined
                                  ? personalizeQuestion(
                                      q.options[picked] ?? "",
                                      quiz.creator_name,
                                    )
                                  : "—"}
                              </span>
                            </div>

                            {!isRight && (
                              <div className="flex items-start gap-2 rounded-xl border border-[#4b9a6b] bg-[#d9efe0] px-3 py-2 text-[#1f5c3a]">
                                <span aria-hidden="true">✓</span>
                                <span>
                                  Right answer:{" "}
                                  {personalizeQuestion(
                                    q.options[correct] ?? "",
                                    quiz.creator_name,
                                  )}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Separate Live Leaderboard Page Button (signature velvet plum!) */}
          <Link
            href={`/q/${quiz.id}/leaderboard`}
            onClick={() => {
              unlockCelebrationAudio();
              playScorecardRevealSound();
            }}
            className="btn-plum font-display flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl px-6 text-[18.5px] font-semibold transition"
          >
            <span>Live Leaderboard</span>
            <span aria-hidden="true">→</span>
          </Link>

          {isCreatorOwner && (
            <button
              type="button"
              onClick={() => {
                setStage("creator_view");
                setTransitionKey((k) => k + 1);
              }}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-2xl border-2 border-snow/25 bg-cranberry-deep/70 text-[14.5px] font-bold text-snow transition hover:border-gold hover:text-gold"
            >
              Creator Leaderboard &amp; Share →
            </button>
          )}

          {/* Viral Handoff CTA (button stays still; words gently wiggle inside) */}
          <Link
            href="/"
            className="btn-gold font-display flex min-h-[60px] w-full items-center justify-center rounded-2xl px-6 text-[19px] font-bold transition"
          >
            <span className="cta-text-nudge">
              Create Your Own 2026 Quiz
              <span aria-hidden="true">→</span>
            </span>
          </Link>
        </section>
      )}
    </main>
  );
}
