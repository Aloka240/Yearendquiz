import { Suspense } from "react";
import type { Metadata } from "next";
import { QUIZ_ID_REGEX } from "@/app/lib/sanitize";
import {
  getSupabaseConfigError,
  supabaseAdmin,
} from "@/app/lib/supabaseAdmin";
import PlayerFlow from "@/components/PlayerFlow";

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;

  const fallbackTitle = "Day Ones '26 — Friendship Quiz";
  const fallbackDescription =
    "Take the 10-question friendship quiz and see where you rank on the leaderboard.";

  if (!QUIZ_ID_REGEX.test(id?.trim() ?? "") || getSupabaseConfigError()) {
    return {
      title: fallbackTitle,
      description: fallbackDescription,
      openGraph: {
        title: fallbackTitle,
        description: fallbackDescription,
        type: "website",
      },
      twitter: {
        card: "summary_large_image",
        title: fallbackTitle,
        description: fallbackDescription,
      },
    };
  }

  const { data: quiz } = await supabaseAdmin
    .from("quizzes")
    .select("creator_name, questions")
    .eq("id", id)
    .maybeSingle();

  const creatorName =
    typeof quiz?.creator_name === "string" ? quiz.creator_name.trim() : "";
  const questionCount = Array.isArray(quiz?.questions)
    ? quiz.questions.length
    : 10;

  const title = creatorName
    ? `How well do you know ${creatorName}? — 2026 Quiz`
    : fallbackTitle;
  const description = `Take the ${questionCount}-question friendship quiz and see where you rank on the leaderboard.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

function QuizLoadingFallback() {
  return (
    <main className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col justify-center px-4 py-6">
      <div className="story-card rounded-[28px] p-7 text-center">
        <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-snow-border border-t-[#8f3542]" />
        <p className="font-display text-[19px] font-semibold text-cocoa">
          Loading quiz…
        </p>
      </div>
    </main>
  );
}

async function QuizContent({ params }: PageProps) {
  const { id } = await params;
  return <PlayerFlow quizId={id} />;
}

export default function QuizPage({ params }: PageProps) {
  return (
    <Suspense fallback={<QuizLoadingFallback />}>
      <QuizContent params={params} />
    </Suspense>
  );
}
