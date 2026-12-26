"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { BONUS_QUESTIONS, DEFAULT_QUESTIONS } from "@/data/questionBank";
import type { PublicQuestion, QuizQuestion } from "@/types/quiz";

import WavingSnowman from "@/components/WavingSnowman";
import LiveQuizBadge from "@/components/LiveQuizBadge";
import {
  buildQuizShareUrl,
  buildWhatsAppHref,
  copyTextToClipboard,
  getSavedQuizzesRawSnapshot,
  markCreatedQuiz,
  parseSavedQuizzesSnapshot,
  shareToInstagram,
  type SavedQuizSummary,
} from "@/utils/share";

function subscribeToSavedQuiz(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getSavedQuizzesServerSnapshot(): string {
  return "[]";
}

type Stage = "intro" | "building" | "checkpoint" | "share";

interface DraftQuestion {
  id: number;
  question: string;
  options: [string, string, string, string];
  correct_index: number | null;
}

function toDrafts(source: PublicQuestion[]): DraftQuestion[] {
  return source.map((q) => ({
    id: q.id,
    question: q.question,
    options: [
      q.options[0] ?? "",
      q.options[1] ?? "",
      q.options[2] ?? "",
      q.options[3] ?? "",
    ],
    correct_index: null,
  }));
}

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

function SnowflakeDot({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
    >
      <path d="M12 2c.5 4.6 3.4 7.5 8 8-4.6.5-7.5 3.4-8 8-.5-4.6-3.4-7.5-8-8 4.6-.5 7.5-3.4 8-8z" />
    </svg>
  );
}

export default function CreatorFlow() {
  const [stage, setStage] = useState<Stage>("intro");
  const [creatorName, setCreatorName] = useState("");
  const [nameError, setNameError] = useState("");
  const savedQuizzesRaw = useSyncExternalStore(
    subscribeToSavedQuiz,
    getSavedQuizzesRawSnapshot,
    getSavedQuizzesServerSnapshot,
  );
  const [sessionQuizzes, setSessionQuizzes] = useState<SavedQuizSummary[]>([]);
  const [showAllSaved, setShowAllSaved] = useState(false);

  const [questions, setQuestions] = useState<DraftQuestion[]>(() =>
    toDrafts(DEFAULT_QUESTIONS),
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [fieldError, setFieldError] = useState("");
  const [isCustomCleared, setIsCustomCleared] = useState(false);
  const [transitionKey, setTransitionKey] = useState(0);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [igFeedback, setIgFeedback] = useState(false);
  const [copiedQuizId, setCopiedQuizId] = useState<string | null>(null);

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const igTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const introCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questionInputRef = useRef<HTMLTextAreaElement | null>(null);

  const storedQuizzes = parseSavedQuizzesSnapshot(savedQuizzesRaw);
  const savedQuizzes: SavedQuizSummary[] = [
    ...sessionQuizzes,
    ...storedQuizzes.filter(
      (s) => !sessionQuizzes.some((cur) => cur.id === s.id),
    ),
  ];
  const latestSavedQuiz = savedQuizzes[0] ?? null;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (igTimerRef.current) clearTimeout(igTimerRef.current);
      if (introCopyTimerRef.current) clearTimeout(introCopyTimerRef.current);
    };
  }, []);

  // Auto-size inline question textarea so it looks like a seamless heading.
  useEffect(() => {
    const el = questionInputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [stage, currentIndex, questions]);

  const currentQuestion = questions[currentIndex];
  const totalQuestions = questions.length;
  const progressPercent = Math.round(((currentIndex + 1) / totalQuestions) * 100);
  const canProceed =
    !!currentQuestion &&
    currentQuestion.question.trim().length > 0 &&
    currentQuestion.options.every((o) => o.trim().length > 0) &&
    currentQuestion.correct_index !== null;

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!creatorName.trim()) {
      setNameError("Drop your name first so friends know whose quiz it is!");
      return;
    }
    setNameError("");
    setStage("building");
    setTransitionKey((k) => k + 1);
  };

  const handleTickOption = (optionIndex: number) => {
    setFieldError("");
    if (!currentQuestion.options[optionIndex]?.trim()) {
      setFieldError("Type an answer in that box first, then tick it!");
      return;
    }
    setQuestions((prev) =>
      prev.map((q, idx) =>
        idx === currentIndex ? { ...q, correct_index: optionIndex } : q,
      ),
    );
  };

  const handleNext = () => {
    if (!currentQuestion.question.trim()) {
      setFieldError("Write your question above before moving on.");
      questionInputRef.current?.focus();
      return;
    }
    if (currentQuestion.options.some((o) => !o.trim())) {
      setFieldError("Make sure all 4 answer choices have text.");
      return;
    }
    if (currentQuestion.correct_index === null) {
      setFieldError("Tap the tick circle next to your right answer!");
      return;
    }

    setFieldError("");
    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex((i) => i + 1);
      setIsCustomCleared(false);
      setTransitionKey((k) => k + 1);
    } else if (totalQuestions === 10) {
      setIsCustomCleared(false);
      setStage("checkpoint");
      setTransitionKey((k) => k + 1);
    } else {
      void submitQuiz(questions);
    }
  };

  const handleBack = () => {
    setFieldError("");
    setSaveError("");

    if (stage === "checkpoint") {
      setStage("building");
      setCurrentIndex(9);
      setIsCustomCleared(false);
      setTransitionKey((k) => k + 1);
      return;
    }

    if (currentIndex === 0) {
      setStage("intro");
      setIsCustomCleared(false);
      return;
    }

    setCurrentIndex((i) => i - 1);
    setIsCustomCleared(false);
    setTransitionKey((k) => k + 1);
  };

  const handleCustomQuestion = () => {
    setFieldError("");
    setIsCustomCleared(true);
    setQuestions((prev) =>
      prev.map((q, idx) =>
        idx === currentIndex
          ? {
              ...q,
              question: "",
              options: ["", "", "", ""],
              correct_index: null,
            }
          : q,
      ),
    );
    requestAnimationFrame(() => questionInputRef.current?.focus());
  };

  const handleRestoreSuggestion = () => {
    const fallbackBank = [...DEFAULT_QUESTIONS, ...BONUS_QUESTIONS];
    const original = fallbackBank[currentIndex];
    if (!original) return;
    setFieldError("");
    setIsCustomCleared(false);
    setQuestions((prev) =>
      prev.map((q, idx) =>
        idx === currentIndex
          ? {
              id: original.id,
              question: original.question,
              options: [
                original.options[0] ?? "",
                original.options[1] ?? "",
                original.options[2] ?? "",
                original.options[3] ?? "",
              ],
              correct_index: null,
            }
          : q,
      ),
    );
  };

  const handleQuestionTextChange = (value: string) => {
    setFieldError("");
    setQuestions((prev) =>
      prev.map((q, idx) =>
        idx === currentIndex ? { ...q, question: value } : q,
      ),
    );
  };

  const handleOptionTextChange = (optionIdx: number, value: string) => {
    setFieldError("");
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== currentIndex) return q;
        const nextOptions: [string, string, string, string] = [...q.options];
        nextOptions[optionIdx] = value;
        const nextCorrect =
          q.correct_index === optionIdx && !value.trim()
            ? null
            : q.correct_index;
        return { ...q, options: nextOptions, correct_index: nextCorrect };
      }),
    );
  };

  const handleAddBonusQuestions = () => {
    setSaveError("");
    setQuestions((prev) => {
      if (prev.length >= 15) return prev;
      return [...prev.slice(0, 10), ...toDrafts(BONUS_QUESTIONS)];
    });
    setCurrentIndex(10);
    setIsCustomCleared(false);
    setFieldError("");
    setStage("building");
    setTransitionKey((k) => k + 1);
  };

  const submitQuiz = async (finalQuestions: DraftQuestion[]) => {
    setSaveError("");

    const invalidIdx = finalQuestions.findIndex(
      (q) =>
        !q.question.trim() ||
        q.options.some((o) => !o.trim()) ||
        q.correct_index === null,
    );
    if (invalidIdx !== -1) {
      setStage("building");
      setCurrentIndex(invalidIdx);
      setFieldError("Finish this question and tick your right answer!");
      setTransitionKey((k) => k + 1);
      return;
    }

    const payloadQuestions: QuizQuestion[] = finalQuestions.map((q) => ({
      id: q.id,
      question: q.question.trim(),
      options: q.options.map((o) => o.trim()),
      correct_index: q.correct_index as number,
    }));

    setIsSaving(true);
    try {
      const response = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creator_name: creatorName.trim(),
          questions: payloadQuestions,
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        id?: string;
        error?: string;
      } | null;

      if (!response.ok || !data?.id) {
        setSaveError(data?.error ?? "Couldn't save your quiz. Try once more!");
        setStage(finalQuestions.length === 15 ? "building" : "checkpoint");
        return;
      }

      const id = data.id;
      const url = buildQuizShareUrl(id);
      const trimmedName = creatorName.trim();
      setCreatedId(id);
      setShareUrl(url);
      markCreatedQuiz(id, trimmedName);
      setSessionQuizzes((prev) => [
        {
          id,
          creatorName: trimmedName,
          createdAt: new Date().toISOString(),
        },
        ...prev.filter((q) => q.id !== id),
      ]);
      setStage("share");
      setTransitionKey((k) => k + 1);
    } catch {
      setSaveError("Lost connection for a sec — try again!");
      setStage(finalQuestions.length === 15 ? "building" : "checkpoint");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    const didCopy = await copyTextToClipboard(shareUrl);
    if (didCopy) {
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleCopySavedLink = async (quizId: string) => {
    const didCopy = await copyTextToClipboard(buildQuizShareUrl(quizId));
    if (didCopy) {
      setCopiedQuizId(quizId);
      if (introCopyTimerRef.current) clearTimeout(introCopyTimerRef.current);
      introCopyTimerRef.current = setTimeout(() => setCopiedQuizId(null), 2200);
    }
  };

  const handleShareSavedWhatsApp = (quizId: string) => {
    const url = buildWhatsAppHref(buildQuizShareUrl(quizId));
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleShareInstagram = async () => {
    if (!shareUrl) return;
    const outcome = await shareToInstagram(shareUrl, creatorName.trim());
    if (outcome === "copied") {
      setIgFeedback(true);
      if (igTimerRef.current) clearTimeout(igTimerRef.current);
      igTimerRef.current = setTimeout(() => setIgFeedback(false), 3000);
    }
  };

  const whatsappHref = shareUrl ? buildWhatsAppHref(shareUrl) : "#";

  const handleStartFresh = () => {
    setQuestions(toDrafts(DEFAULT_QUESTIONS));
    setCurrentIndex(0);
    setIsCustomCleared(false);
    setFieldError("");
    setSaveError("");
    setCreatedId(null);
    setShareUrl("");
    setCopied(false);
    setStage("intro");
    setTransitionKey((k) => k + 1);
  };

  return (
    <main className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col px-4 py-6 sm:py-9">
      {/* Subtle festive sparkle accents */}
      <span
        aria-hidden="true"
        className="animate-twinkle pointer-events-none absolute top-7 left-5 text-gold/75"
      >
        <SnowflakeDot className="h-4 w-4" />
      </span>
      <span
        aria-hidden="true"
        className="animate-twinkle pointer-events-none absolute top-14 right-6 text-snow/60 [animation-delay:1.1s]"
      >
        <StarIcon className="h-3.5 w-3.5" />
      </span>

      {/* Big Storybook Brand Header (Abeto Tree layout in Cranberry + Snow + Gold) */}
      <header className="mb-5 text-center">
        <div className="font-display text-[42px] leading-none font-bold tracking-[-0.02em] text-snow sm:text-[46px]">
          Day Ones <span className="text-gold">&apos;26</span>
        </div>
        <p className="mt-1.5 text-[15.5px] font-semibold tracking-[0.01em] text-ribbon">
          Drop a Quiz, Test Your Crew
        </p>
        <div className="mx-auto mt-3 flex max-w-[230px] items-center gap-3">
          <span className="h-[1.5px] flex-1 rounded-full bg-gold/45" />
          <span className="flex items-center gap-2">
            <GiftIcon className="h-4 w-4 text-ribbon" />
            <StarIcon className="h-4 w-4 text-gold" />
          </span>
          <span className="h-[1.5px] flex-1 rounded-full bg-gold/45" />
        </div>
      </header>

      {/* STAGE 1: INTRO */}
      {stage === "intro" && (
        <section
          key={`intro-${transitionKey}`}
          className="animate-stage-in flex flex-1 flex-col justify-center"
        >
          <div className="story-card rounded-[28px] p-6 sm:p-7">
            <div className="mb-5 text-center">
              <WavingSnowman />
              <h1 className="font-display text-[26px] leading-[1.18] font-semibold text-cocoa">
                Who really knows you best?
              </h1>
              <p className="mt-2.5 text-[15px] leading-relaxed font-semibold text-cocoa-soft">
                Pick 10 quick answers about yourself, tweak any word you want,
                and toss the link in the group chat.
              </p>
            </div>

            <form onSubmit={handleStart} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="creator-name"
                  className="mb-1.5 block text-[14.5px] font-bold text-cocoa"
                >
                  Write your name
                </label>
                <input
                  id="creator-name"
                  type="text"
                  autoComplete="given-name"
                  maxLength={32}
                  placeholder="e.g. Maya, Aarav, Zee..."
                  value={creatorName}
                  onChange={(e) => {
                    setCreatorName(e.target.value);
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
                Make My Quiz
                <span aria-hidden="true">→</span>
              </button>
            </form>

            <p className="mt-5 text-center text-[13px] font-bold text-cocoa-muted">
              Takes a minute · No sign-up · Live leaderboard
            </p>
          </div>

          {latestSavedQuiz && (
            <div className="mt-5 flex flex-col items-center gap-2.5">
              <Link
                href={`/q/${latestSavedQuiz.id}?view=creator`}
                className="inline-flex items-center gap-2 rounded-full border-2 border-snow/25 bg-cranberry-deep/75 px-4 py-2.5 text-[13.5px] font-bold text-snow transition hover:border-gold hover:text-gold"
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full bg-gold"
                />
                View My Quiz Leaderboard
                <span aria-hidden="true">→</span>
              </Link>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopySavedLink(latestSavedQuiz.id)}
                  className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-[12px] font-bold transition ${
                    copiedQuizId === latestSavedQuiz.id
                      ? "border-gold/70 bg-gold/20 text-gold"
                      : "border-snow/20 bg-cranberry-deep/55 text-ribbon hover:border-snow/40 hover:text-snow"
                  }`}
                >
                  {copiedQuizId === latestSavedQuiz.id ? "✓ Copied!" : "Copy Link"}
                </button>
                <button
                  type="button"
                  onClick={() => handleShareSavedWhatsApp(latestSavedQuiz.id)}
                  className="cursor-pointer rounded-full border border-gold/35 bg-cranberry-deep/55 px-3.5 py-1.5 text-[12px] font-bold text-gold transition hover:border-gold hover:bg-gold/15"
                >
                  Share on WhatsApp
                </button>
                {savedQuizzes.length > 1 && (
                  <button
                    type="button"
                    aria-expanded={showAllSaved}
                    onClick={() => setShowAllSaved((prev) => !prev)}
                    className="cursor-pointer rounded-full border border-snow/20 bg-cranberry-deep/55 px-3.5 py-1.5 text-[12px] font-bold text-ribbon transition hover:border-gold/50 hover:text-gold"
                  >
                    My Quizzes ({savedQuizzes.length}) {showAllSaved ? "▲" : "▼"}
                  </button>
                )}
              </div>

              {showAllSaved && savedQuizzes.length > 1 && (
                <div className="mt-1 w-full rounded-2xl border border-snow/15 bg-cranberry-deep/70 p-3 space-y-2">
                  {savedQuizzes.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-cranberry/70 px-3 py-2"
                    >
                      <Link
                        href={`/q/${item.id}?view=creator`}
                        className="min-w-0 truncate text-[13px] font-bold text-snow hover:text-gold"
                      >
                        {item.creatorName}
                        <span className="ml-1.5 font-mono text-[11px] font-normal text-ribbon/75">
                          /{item.id}
                        </span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleCopySavedLink(item.id)}
                        className="shrink-0 cursor-pointer rounded-full border border-snow/20 px-2.5 py-1 text-[11px] font-bold text-gold hover:border-gold"
                      >
                        {copiedQuizId === item.id ? "Copied!" : "Copy"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* STAGE 2: QUESTION BUILDER (Direct inline click-to-edit!) */}
      {stage === "building" && currentQuestion && (
        <section
          key={`q-${currentIndex}-${transitionKey}`}
          className="animate-stage-in flex flex-1 flex-col"
        >
          {/* Top bar: Back + Progress counter + Custom Question */}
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

            <button
              type="button"
              onClick={handleCustomQuestion}
              className="inline-flex min-h-[38px] cursor-pointer items-center rounded-full bg-gold px-3 py-1 text-[12px] font-extrabold text-[#2b1217] shadow-[0_2px_0_#947135] transition hover:bg-[#e0be7c] active:translate-y-[1px]"
            >
              + Custom
            </button>
          </div>

          {/* Rounded Progress Bar */}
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
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[12px] font-extrabold tracking-[0.06em] text-[#8f3542] uppercase">
                {currentIndex >= 10
                  ? `Bonus ${currentIndex - 9} of 5`
                  : "Click any word to edit"}
              </span>

              {isCustomCleared && (
                <button
                  type="button"
                  onClick={handleRestoreSuggestion}
                  className="cursor-pointer text-[12px] font-bold text-frost underline underline-offset-2 transition hover:text-frost-lip"
                >
                  Undo clear
                </button>
              )}
            </div>

            {/* Direct Inline Editable Question Headline */}
            <label htmlFor="inline-question-text" className="sr-only">
              Question text (tap to edit)
            </label>
            <textarea
              id="inline-question-text"
              ref={questionInputRef}
              rows={2}
              maxLength={140}
              placeholder="Write your own question here..."
              value={currentQuestion.question}
              onChange={(e) => handleQuestionTextChange(e.target.value)}
              className="font-display mb-5 w-full resize-none overflow-hidden rounded-2xl border-2 border-transparent bg-transparent px-2 py-1.5 text-[23px] leading-[1.24] font-semibold text-cocoa placeholder:text-cocoa-muted/70 outline-none transition hover:bg-snow-warm/70 focus:border-[#8f3542]/45 focus:bg-snow-warm sm:text-[25px]"
            />

            {/* 4 Option Cards: click words to edit directly, click tick circle to pick the right answer */}
            <div className="space-y-3">
              {currentQuestion.options.map((opt, idx) => {
                const isSelected = currentQuestion.correct_index === idx;
                return (
                  <div
                    key={idx}
                    className={`flex min-h-[60px] items-center gap-3 rounded-2xl border-2 px-3 py-2 transition ${
                      isSelected
                        ? "border-gold-lip bg-gold-soft shadow-[0_4px_0_rgba(168,126,52,0.35)]"
                        : "border-snow-border bg-snow-warm hover:border-snow-lip focus-within:border-[#8f3542]/65 focus-within:bg-[#f7ede2]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleTickOption(idx)}
                      aria-label={`Mark choice ${idx + 1} as the right answer`}
                      aria-pressed={isSelected}
                      className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 text-[14px] font-extrabold transition active:scale-90 ${
                        isSelected
                          ? "border-gold-lip bg-gold text-[#2b1217] shadow-[0_2px_0_#8c6626]"
                          : "border-snow-lip bg-[#e4d3c2] text-cocoa-soft hover:border-[#8f3542] hover:text-[#8f3542]"
                      }`}
                    >
                      {isSelected ? (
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
                      ) : (
                        String.fromCharCode(65 + idx)
                      )}
                    </button>

                    <input
                      type="text"
                      maxLength={80}
                      placeholder={`Type choice ${idx + 1}...`}
                      value={opt}
                      onChange={(e) =>
                        handleOptionTextChange(idx, e.target.value)
                      }
                      aria-label={`Answer choice ${idx + 1} (tap to edit)`}
                      className="min-h-[40px] w-full bg-transparent text-[16px] font-bold text-cocoa placeholder:text-cocoa-muted/65 outline-none"
                    />
                  </div>
                );
              })}
            </div>

            {fieldError && (
              <p
                role="alert"
                className="mt-3 text-center text-[13.5px] font-bold text-[#8f3542]"
              >
                {fieldError}
              </p>
            )}

            {saveError && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-cranberry-bright/30 bg-cranberry-bright/10 px-3 py-2 text-center text-[13px] font-bold text-cocoa"
              >
                {saveError}
              </p>
            )}

            <div className="mt-auto pt-5">
              <button
                type="button"
                disabled={isSaving}
                onClick={handleNext}
                className={`font-display flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 text-[18px] font-semibold transition disabled:opacity-70 ${
                  canProceed
                    ? "btn-cranberry"
                    : "border-2 border-snow-border bg-snow-warm text-cocoa-soft hover:border-snow-lip"
                }`}
              >
                {isSaving
                  ? "Publishing your quiz…"
                  : currentIndex === totalQuestions - 1
                    ? totalQuestions === 10
                      ? "All 10 Done! →"
                      : "Finish & Share →"
                    : "Next Question →"}
              </button>

              <p className="mt-3 text-center text-[12.5px] font-bold text-cocoa-muted">
                Tap a word to rewrite it · Tap the circle to tick your answer
              </p>
            </div>
          </div>
        </section>
      )}

      {/* STAGE 3: Q10 CHECKPOINT */}
      {stage === "checkpoint" && (
        <section
          key={`checkpoint-${transitionKey}`}
          className="animate-stage-in flex flex-1 flex-col justify-center"
        >
          <div className="story-card rounded-[28px] p-6 text-center sm:p-7">
            <button
              type="button"
              onClick={handleBack}
              className="mb-4 inline-flex cursor-pointer items-center gap-1 rounded-full border-2 border-snow-border bg-snow-warm px-3.5 py-1.5 text-[13px] font-bold text-cocoa-soft transition hover:text-cocoa"
            >
              <span aria-hidden="true">←</span> Back to Q10
            </button>

            <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full border border-gold-lip/55 bg-gold-soft px-4 py-1.5 text-[13px] font-extrabold text-cocoa">
              <StarIcon className="h-4 w-4 text-gold-lip" />
              10 questions locked in!
            </div>

            <h2 className="font-display text-[30px] leading-[1.15] font-bold text-cocoa">
              Ready to drop it?
            </h2>
            <p className="mx-auto mt-2.5 max-w-[300px] text-[15px] leading-relaxed font-semibold text-cocoa-soft">
              Keep it short &amp; fun with 10, or toss in 5 bonus questions to
              catch the fake ones.
            </p>

            {saveError && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-cranberry-bright/30 bg-cranberry-bright/10 px-3 py-2 text-[13px] font-bold text-cocoa"
              >
                {saveError}
              </p>
            )}

            <div className="mt-6 space-y-3.5">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void submitQuiz(questions.slice(0, 10))}
                className="btn-cranberry font-display flex min-h-[58px] w-full cursor-pointer items-center justify-center rounded-2xl px-5 text-[18px] font-semibold transition disabled:opacity-70"
              >
                {isSaving
                  ? "Creating your link…"
                  : "Finish & Get Share Link (10 Questions)"}
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={handleAddBonusQuestions}
                className="btn-gold font-display flex min-h-[54px] w-full cursor-pointer items-center justify-center rounded-2xl px-5 text-[16.5px] font-semibold transition disabled:opacity-60"
              >
                + Add 5 Bonus Questions (15 Total)
              </button>
            </div>
          </div>
        </section>
      )}

      {/* STAGE 4: SHARE SCREEN (zero green!) */}
      {stage === "share" && createdId && (
        <section
          key={`share-${transitionKey}`}
          className="animate-stage-in flex flex-1 flex-col justify-center"
        >
          <div className="story-card rounded-[28px] p-6 text-center sm:p-7">
            <LiveQuizBadge />

            <h2 className="font-display text-[30px] leading-[1.15] font-bold text-cocoa">
              {creatorName.trim()}&apos;s quiz is live!
            </h2>
            <p className="mt-2.5 text-[15px] leading-relaxed font-semibold text-cocoa-soft">
              Send your link to friends and watch the leaderboard update live.
            </p>

            {/* Clickable Share URL bar */}
            <Link
              href={`/q/${createdId}`}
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
            </Link>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={handleCopyLink}
                className={`font-display flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 text-[17.5px] font-semibold transition ${
                  copied
                    ? "border-2 border-[#4d7b99] bg-[#d8e6f0] text-[#284a61]"
                    : "btn-cranberry"
                }`}
              >
                {copied ? (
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

            <div className="mt-6 flex flex-col items-center gap-2.5 border-t-2 border-snow-border pt-5">
              <Link
                href={`/q/${createdId}?view=creator`}
                className="inline-flex items-center gap-1.5 text-[14.5px] font-extrabold text-[#3f627a] transition hover:text-[#2a475c]"
              >
                View live leaderboard
                <span aria-hidden="true">→</span>
              </Link>
              <button
                type="button"
                onClick={handleStartFresh}
                className="cursor-pointer text-[13px] font-bold text-cocoa-muted transition hover:text-cocoa"
              >
                Create another quiz
              </button>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
