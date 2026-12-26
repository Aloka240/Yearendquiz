import { Suspense } from "react";
import type { Metadata } from "next";
import { QUIZ_ID_REGEX } from "@/app/lib/sanitize";
import {
  getSupabaseConfigError,
  supabaseAdmin,
} from "@/app/lib/supabaseAdmin";
import LeaderboardPageClient from "@/components/LeaderboardPageClient";

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;

  let creatorName = "";
  if (QUIZ_ID_REGEX.test(id?.trim() ?? "") && !getSupabaseConfigError()) {
    const { data: quiz } = await supabaseAdmin
      .from("quizzes")
      .select("creator_name")
      .eq("id", id.trim())
      .maybeSingle();
    if (typeof quiz?.creator_name === "string") {
      creatorName = quiz.creator_name.trim();
    }
  }

  const title = creatorName
    ? `${creatorName}'s Live Leaderboard — Day Ones '26`
    : "Live Leaderboard — Day Ones '26";
  const description =
    "See who sits at the top of the 2026 friendship quiz podium.";

  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

function LeaderboardFallback() {
  return (
    <div className="leaderboard-backdrop flex min-h-[100dvh] w-full items-center justify-center px-4">
      <div className="story-card w-full max-w-[390px] rounded-[28px] p-7 text-center">
        <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-snow-border border-t-[#743a64]" />
        <p className="font-display text-[19px] font-semibold text-cocoa">
          Gathering the podium…
        </p>
      </div>
    </div>
  );
}

async function LeaderboardContent({ params }: PageProps) {
  const { id } = await params;
  return <LeaderboardPageClient quizId={id} />;
}

export default function LeaderboardPage({ params }: PageProps) {
  return (
    <Suspense fallback={<LeaderboardFallback />}>
      <LeaderboardContent params={params} />
    </Suspense>
  );
}
