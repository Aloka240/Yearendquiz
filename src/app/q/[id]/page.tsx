import type { Metadata } from "next";
import { supabaseAdmin } from "@/app/lib/superbaseAdmin";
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

  if (!id || !id.trim()) {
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
    .select("creator_name")
    .eq("id", id)
    .maybeSingle();

  const creatorName =
    typeof quiz?.creator_name === "string" ? quiz.creator_name.trim() : "";

  const title = creatorName
    ? `How well do you know ${creatorName}? — 2026 Quiz`
    : fallbackTitle;
  const description = fallbackDescription;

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

export default async function QuizPage({ params }: PageProps) {
  const { id } = await params;

  return <PlayerFlow quizId={id} />;
}
