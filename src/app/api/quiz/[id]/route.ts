import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/superbaseAdmin";
import type {
  LeaderboardEntry,
  PublicQuestion,
  QuizQuestion,
} from "@/types/quiz";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!id || !id.trim()) {
    return NextResponse.json({ error: "Quiz ID is required." }, { status: 400 });
  }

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

  const { data: leaderboard, error: leaderboardError } = await supabaseAdmin
    .from("attempts")
    .select("player_name, score, created_at")
    .eq("quiz_id", id)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(20);

  if (leaderboardError) {
    console.error("Error fetching leaderboard:", leaderboardError);
    return NextResponse.json(
      { error: "Failed to fetch leaderboard." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      id: quiz.id,
      creator_name: quiz.creator_name,
      questions: publicQuestions,
      leaderboard: (leaderboard ?? []) as LeaderboardEntry[],
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
