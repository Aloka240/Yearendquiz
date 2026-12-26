import { NextResponse } from "next/server";
import { checkRateLimit } from "@/app/lib/rateLimit";
import {
  getSupabaseConfigError,
  supabaseAdmin,
} from "@/app/lib/supabaseAdmin";
import type { LeaderboardEntry, QuizQuestion } from "@/types/quiz";

const MAX_NAME_LENGTH = 32;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!id || !id.trim()) {
    return NextResponse.json({ error: "Quiz ID is required." }, { status: 400 });
  }

  const rateLimit = await checkRateLimit(request, {
    key: "submit-quiz",
    maxRequests: 20,
    windowMs: 5 * 60 * 1000,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many submissions recently. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { error: "Request body must be an object." },
      { status: 400 },
    );
  }

  const playerName =
    typeof body.player_name === "string" ? body.player_name.trim() : "";
  if (!playerName) {
    return NextResponse.json(
      { error: "Player name is required." },
      { status: 400 },
    );
  }
  if (playerName.length > MAX_NAME_LENGTH) {
    return NextResponse.json(
      { error: `Player name must be ${MAX_NAME_LENGTH} characters or fewer.` },
      { status: 400 },
    );
  }

  const selectedAnswers = body.selected_answers;
  if (!Array.isArray(selectedAnswers)) {
    return NextResponse.json(
      { error: "selected_answers must be an array." },
      { status: 400 },
    );
  }

  const configError = getSupabaseConfigError();
  if (configError) {
    console.error("Supabase config error:", configError);
    return NextResponse.json({ error: configError }, { status: 503 });
  }

  const { data: quiz, error: quizError } = await supabaseAdmin
    .from("quizzes")
    .select("questions")
    .eq("id", id)
    .single();

  if (quizError) {
    if (quizError.code === "PGRST116") {
      return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
    }
    console.error("Error fetching quiz for submission:", quizError);
    return NextResponse.json(
      { error: "Failed to fetch quiz." },
      { status: 500 },
    );
  }

  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  }

  const questions = (quiz.questions ?? []) as QuizQuestion[];
  if (selectedAnswers.length !== questions.length) {
    return NextResponse.json(
      { error: `Expected ${questions.length} answers.` },
      { status: 400 },
    );
  }

  for (let i = 0; i < selectedAnswers.length; i++) {
    const answer = selectedAnswers[i];
    if (
      typeof answer !== "number" ||
      !Number.isInteger(answer) ||
      answer < 0 ||
      answer > 3
    ) {
      return NextResponse.json(
        { error: `Answer ${i + 1} must be an integer between 0 and 3.` },
        { status: 400 },
      );
    }
  }

  const correctAnswers = questions.map((q) => q.correct_index);
  let score = 0;
  for (let i = 0; i < questions.length; i++) {
    if (selectedAnswers[i] === questions[i].correct_index) {
      score++;
    }
  }

  const { data: insertedAttempt, error: insertError } = await supabaseAdmin
    .from("attempts")
    .insert({
      quiz_id: id,
      player_name: playerName,
      score,
    })
    .select("id")
    .single();

  if (insertError) {
    console.error("Error saving attempt:", insertError);
    return NextResponse.json(
      { error: "Failed to save attempt." },
      { status: 500 },
    );
  }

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
    .range(0, 19);

  if (leaderboardError) {
    console.error("Error fetching leaderboard:", leaderboardError);
    return NextResponse.json(
      { error: "Failed to fetch leaderboard." },
      { status: 500 },
    );
  }

  const entries = (leaderboard ?? []) as LeaderboardEntry[];
  const totalCount = typeof count === "number" ? count : entries.length;

  return NextResponse.json({
    attempt_id: insertedAttempt?.id,
    score,
    total: questions.length,
    correct_answers: correctAnswers,
    leaderboard: entries,
    leaderboard_total: totalCount,
    show_play_count: totalCount > 5,
    has_more: entries.length < totalCount,
  });
}
