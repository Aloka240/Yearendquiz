import { NextResponse } from "next/server";
import {
  getSupabaseConfigError,
  supabaseAdmin,
} from "@/app/lib/supabaseAdmin";
import type {
  LeaderboardEntry,
  PublicQuestion,
  QuizQuestion,
} from "@/types/quiz";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!id || !id.trim()) {
    return NextResponse.json({ error: "Quiz ID is required." }, { status: 400 });
  }

  const configError = getSupabaseConfigError();
  if (configError) {
    console.error("Supabase config error:", configError);
    return NextResponse.json({ error: configError }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const rawLimit = Number(searchParams.get("limit"));
  const rawOffset = Number(searchParams.get("offset"));
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(Math.floor(rawLimit), MAX_LIMIT)
      : DEFAULT_LIMIT;
  const offset =
    Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0;

  const { data: quiz, error: quizError } = await supabaseAdmin
    .from("quizzes")
    .select("id, creator_name, questions")
    .eq("id", id)
    .single();

  if (quizError) {
    if (quizError.code === "PGRST116") {
      return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
    }
    console.error("Error fetching quiz:", quizError);
    return NextResponse.json(
      { error: "Failed to fetch quiz." },
      { status: 500 },
    );
  }

  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  }

  const rawQuestions = (quiz.questions ?? []) as QuizQuestion[];
  const publicQuestions: PublicQuestion[] = rawQuestions.map(
    ({ id: questionId, question, options }) => ({
      id: questionId,
      question,
      options,
    }),
  );

  const {
    data: leaderboard,
    error: leaderboardError,
    count,
  } = await supabaseAdmin
    .from("attempts")
    .select("id, player_name, score, created_at", { count: "exact" })
    .eq("quiz_id", id)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .range(offset, offset + limit - 1);

  if (leaderboardError) {
    console.error("Error fetching leaderboard:", leaderboardError);
    return NextResponse.json(
      { error: "Failed to fetch leaderboard." },
      { status: 500 },
    );
  }

  const entries = (leaderboard ?? []) as LeaderboardEntry[];
  const totalCount = typeof count === "number" ? count : offset + entries.length;
  const hasMore = offset + entries.length < totalCount;
  const showPlayCount = totalCount > 5;

  return NextResponse.json(
    {
      id: quiz.id,
      creator_name: quiz.creator_name,
      questions: publicQuestions,
      leaderboard: entries,
      leaderboard_total: totalCount,
      show_play_count: showPlayCount,
      has_more: hasMore,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
