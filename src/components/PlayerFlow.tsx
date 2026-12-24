"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { LeaderboardEntry, PublicQuestion } from "@/types/quiz";
import { downloadStoryCard } from "@/utils/storyCard";

interface QuizData {
  id: string;
  creator_name: string;
  questions: PublicQuestion[];
  leaderboard: LeaderboardEntry[];
}

interface SavedResult {
  score: number;
  total: number;
  playerName: string;
}

type Stage = "loading" | "error" | "not_found" | "name_gate" | "playing" | "result";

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
} {
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  if (pct <= 30) {
    return {
      label: "Do we even know each other?",
      tagline: "Time to catch up before 2027.",
    };
  }
  if (pct <= 60) {
    return {
      label: "Casual Friend",
      tagline: "Solid vibes — room to climb the board.",
    };
  }
  if (pct <= 85) {
    return {
      label: "Real One",
      tagline: "You actually pay attention.",
    };
  }
  return {
    label: "2026 Inner Circle",
    tagline: "Certified day one status.",
  };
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
  const [showAnswers, setShowAnswers] = useState(false);
  const [isGeneratingCard, setIsGeneratingCard] = useState(false);
  const [cardSaved, setCardSaved] = useState(false);
  const [cardError, setCardError] = useState("");

  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
        setSelectedAnswers(new Array(data.questions.length).fill(null));

        const saved = readSavedResult(quizId);
        if (saved) {
          setResult(saved);
          setPlayerName(saved.playerName);
          setStage("result");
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
        score?: number;
        total?: number;
        correct_answers?: number[];
        leaderboard?: LeaderboardEntry[];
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
        score: data.score,
        total: data.total,
        playerName: cleanName,
      };

      try {
        window.localStorage.setItem(`played_${quizId}`, JSON.stringify(saved));
      } catch {
        // Ignore storage errors in restricted webviews.
      }

      setResult(saved);
      setCorrectAnswers(data.correct_answers ?? null);
      setLeaderboard(data.leaderboard ?? []);
      setShowAnswers(false);
      setStage("result");
      setTransitionKey((k) => k + 1);
    } catch {
      setSubmitError("Lost connection for a sec — try checking again!");
    } finally {
      setIsSubmitting(false);
    }
  };

  const badge = result ? getRankBadge(result.score, result.total) : null;

  const handleDownloadStoryCard = async () => {
    if (!quiz || !result || !badge || isGeneratingCard) return;
    setCardError("");
    setIsGeneratingCard(true);

    try {
      const shareLabel = `${window.location.host}/q/${quiz.id}`;
      await downloadStoryCard({
        playerName: result.playerName,
        creatorName: quiz.creator_name,
        score: result.score,
        total: result.total,
        badgeLabel: badge.label,
        badgeTagline: badge.tagline,
        shareLabel,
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

  // Highlight the matching leaderboard row for the current player.
  const highlightIndex = result
    ? leaderboard.findIndex(
        (entry) =>
          entry.player_name.trim().toLowerCase() ===
            result.playerName.trim().toLowerCase() &&
          entry.score === result.score,
      )
    : -1;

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

      {/* STAGE 1: NAME GATE */}
      {stage === "name_gate" && quiz && (
        <section
          key={`gate-${transitionKey}`}
          className="animate-stage-in flex flex-1 flex-col justify-center"
        >
          <div className="story-card rounded-[28px] p-6 sm:p-7">
            <div className="mb-5 text-center">
              <div
                aria-hidden="true"
                className="animate-bob mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-[20px] bg-gold-soft/90 ring-2 ring-gold-lip/55"
              >
                <StarIcon className="h-8 w-8 text-gold-lip" />
              </div>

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

            {leaderboard.length > 0 && (
              <p className="mt-4 text-center text-[13px] font-bold text-cocoa-muted">
                {leaderboard.length}{" "}
                {leaderboard.length === 1 ? "friend has" : "friends have"}{" "}
                already played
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
              {currentQuestion.question}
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
                      {opt}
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
          <div className="story-card rounded-[28px] p-6 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-lip/55 bg-gold-soft px-3.5 py-1 text-[12px] font-extrabold text-cocoa uppercase tracking-[0.06em]">
              <StarIcon className="h-3.5 w-3.5 text-gold-lip" />
              {badge.label}
            </span>

            <div className="font-display mt-4 text-[56px] leading-none font-bold tracking-[-0.03em] text-cocoa">
              {result.score}
              <span className="text-[30px] text-cocoa-muted">
                {" "}
                / {result.total}
              </span>
            </div>

            <p className="mt-2 text-[15px] font-bold text-[#8f3542]">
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
                            {idx + 1}. {q.question}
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
                                  ? q.options[picked]
                                  : "—"}
                              </span>
                            </div>

                            {!isRight && (
                              <div className="flex items-start gap-2 rounded-xl border border-[#4b9a6b] bg-[#d9efe0] px-3 py-2 text-[#1f5c3a]">
                                <span aria-hidden="true">✓</span>
                                <span>Right answer: {q.options[correct]}</span>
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

          {/* Live Leaderboard */}
          <div className="story-card rounded-[28px] p-5 sm:p-6">
            <div className="mb-3.5 flex items-center justify-between">
              <h2 className="font-display text-[20px] font-bold text-cocoa">
                Live Leaderboard
              </h2>
              <span className="rounded-full bg-gold-soft px-2.5 py-1 text-[11.5px] font-extrabold text-cocoa">
                Top {Math.max(leaderboard.length, 1)}
              </span>
            </div>

            {leaderboard.length === 0 ? (
              <p className="py-4 text-center text-[14px] font-semibold text-cocoa-soft">
                No scores yet — share the link to kick things off!
              </p>
            ) : (
              <ol className="space-y-2">
                {leaderboard.map((entry, idx) => {
                  const isMe = idx === highlightIndex;
                  return (
                    <li
                      key={`${entry.player_name}-${entry.created_at}-${idx}`}
                      className={`flex items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5 ${
                        isMe
                          ? "border-gold-lip bg-gold-soft shadow-[0_3px_0_rgba(168,126,52,0.3)]"
                          : "border-snow-border bg-snow-warm"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12.5px] font-extrabold ${
                            idx === 0
                              ? "bg-gold text-[#2b1217]"
                              : idx === 1
                                ? "bg-[#d6cfd2] text-[#2f2328]"
                                : idx === 2
                                  ? "bg-[#c89674] text-[#2b160e]"
                                  : "bg-[#e2d0be] text-cocoa-soft"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="truncate text-[15px] font-bold text-cocoa">
                          {entry.player_name}
                          {isMe && (
                            <span className="ml-1.5 text-[11.5px] font-extrabold text-[#8f3542]">
                              (You)
                            </span>
                          )}
                        </span>
                      </div>

                      <span className="font-display shrink-0 text-[16px] font-bold text-cocoa">
                        {entry.score}/{result.total}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {/* Viral Handoff CTA */}
          <Link
            href="/"
            className="btn-gold font-display flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl px-6 text-[19px] font-bold transition"
          >
            Create Your Own 2026 Quiz
            <span aria-hidden="true">→</span>
          </Link>
        </section>
      )}
    </main>
  );
}
