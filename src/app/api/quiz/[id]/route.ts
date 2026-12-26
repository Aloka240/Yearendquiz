import { NextResponse } from "next/server";
import { checkRateLimit } from "@/app/lib/rateLimit";
import { QUIZ_ID_REGEX } from "@/app/lib/sanitize";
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
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const cleanId = id?.trim() ?? "";

  if (!cleanId) {
    return NextResponse.json({ error: "Quiz ID is required." }, { status: 400 });
  }
  if (!QUIZ_ID_REGEX.test(cleanId)) {
    return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  }

  const rateLimit = await checkRateLimit(request, {
    key: "get-quiz",
    maxRequests: 120,
    windowMs: 60 * 1000,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  const configError = getSupabaseConfigError();
  if (configError) {
    console.error("Supabase config error:", configError);
    return NextResponse.json({ error: configError }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const leaderboardOnly = searchParams.get("leaderboard_only") === "1";
  const rawAttemptId = searchParams.get("attempt_id")?.trim() ?? "";
  const attemptId = UUID_REGEX.test(rawAttemptId) ? rawAttemptId : "";
  const rawLimit = Number(searchParams.get("limit"));
  const rawOffset = Number(searchParams.get("offset"));
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(Math.floor(rawLimit), MAX_LIMIT)
      : DEFAULT_LIMIT;
  const offset =
    Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0;

  let creatorName = "";
  let publicQuestions: PublicQuestion[] | undefined;

  if (leaderboardOnly) {
    const { data: quiz, error: quizError } = await supabaseAdmin
      .from("quizzes")
      .select("id")
      .eq("id", cleanId)
      .single();

    if (quizError || !quiz) {
      if (quizError?.code === "PGRST116" || !quiz) {
        return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
      }
      console.error("Error verifying quiz:", quizError);
      return NextResponse.json(
        { error: "Failed to fetch leaderboard." },
        { status: 500 },
      );
    }
  } else {
    const { data: quiz, error: quizError } = await supabaseAdmin
      .from("quizzes")
      .select("id, creator_name, questions")
      .eq("id", cleanId)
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

    creatorName = quiz.creator_name;
    const rawQuestions = (quiz.questions ?? []) as QuizQuestion[];
    publicQuestions = rawQuestions.map(
      ({ id: questionId, question, options }) => ({
        id: questionId,
        question,
        options,
      }),
    );
  }

  const {
    data: leaderboard,
    error: leaderboardError,
    count,
  } = await supabaseAdmin
    .from("attempts")
    .select("id, player_name, score, created_at", { count: "exact" })
    .eq("quiz_id", cleanId)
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

  // Resolve exact rank for the viewer's own attempt if it fell outside this page slice.
  let myRank: { rank: number; entry: LeaderboardEntry } | null = null;
  if (attemptId && !entries.some((e) => e.id === attemptId)) {
    const { data: ownAttempt } = await supabaseAdmin
      .from("attempts")
      .select("id, player_name, score, created_at")
      .eq("id", attemptId)
      .eq("quiz_id", cleanId)
      .maybeSingle();

    if (ownAttempt) {
      const [{ count: higherCount }, { count: earlierTieCount }] =
        await Promise.all([
          supabaseAdmin
            .from("attempts")
            .select("id", { count: "exact", head: true })
            .eq("quiz_id", cleanId)
            .gt("score", ownAttempt.score),
          supabaseAdmin
            .from("attempts")
            .select("id", { count: "exact", head: true })
            .eq("quiz_id", cleanId)
            .eq("score", ownAttempt.score)
            .lt("created_at", ownAttempt.created_at),
        ]);

      const rank = 1 + (higherCount ?? 0) + (earlierTieCount ?? 0);
      myRank = {
        rank,
        entry: ownAttempt as LeaderboardEntry,
      };
    }
  }

  return NextResponse.json(
    {
      id: cleanId,
      ...(leaderboardOnly
        ? {}
        : { creator_name: creatorName, questions: publicQuestions }),
      leaderboard: entries,
      leaderboard_total: totalCount,
      show_play_count: showPlayCount,
      has_more: hasMore,
      ...(myRank ? { my_rank: myRank } : {}),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
