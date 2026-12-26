import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { checkRateLimit } from "@/app/lib/rateLimit";
import {
  getSupabaseConfigError,
  supabaseAdmin,
} from "@/app/lib/supabaseAdmin";
import type { QuizQuestion } from "@/types/quiz";

const MAX_NAME_LENGTH = 32;
const MAX_QUESTION_LENGTH = 140;
const MAX_OPTION_LENGTH = 80;
const MAX_ID_ATTEMPTS = 5;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function POST(request: Request) {
  const rateLimit = await checkRateLimit(request, {
    key: "create-quiz",
    maxRequests: 10,
    windowMs: 10 * 60 * 1000,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many quizzes created recently. Please try again shortly." },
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

  const creatorName =
    typeof body.creator_name === "string" ? body.creator_name.trim() : "";
  if (!creatorName) {
    return NextResponse.json(
      { error: "Creator name is required." },
      { status: 400 },
    );
  }
  if (creatorName.length > MAX_NAME_LENGTH) {
    return NextResponse.json(
      { error: `Creator name must be ${MAX_NAME_LENGTH} characters or fewer.` },
      { status: 400 },
    );
  }

  const rawQuestions = body.questions;
  if (
    !Array.isArray(rawQuestions) ||
    (rawQuestions.length !== 10 && rawQuestions.length !== 15)
  ) {
    return NextResponse.json(
      { error: "Questions must be an array of 10 or 15 items." },
      { status: 400 },
    );
  }

  const questions: QuizQuestion[] = [];
  for (let i = 0; i < rawQuestions.length; i++) {
    const item = rawQuestions[i];
    if (!isRecord(item)) {
      return NextResponse.json(
        { error: `Question ${i + 1} is invalid.` },
        { status: 400 },
      );
    }

    const questionText =
      typeof item.question === "string" ? item.question.trim() : "";
    if (!questionText) {
      return NextResponse.json(
        { error: `Question ${i + 1} text is required.` },
        { status: 400 },
      );
    }
    if (questionText.length > MAX_QUESTION_LENGTH) {
      return NextResponse.json(
        {
          error: `Question ${i + 1} must be ${MAX_QUESTION_LENGTH} characters or fewer.`,
        },
        { status: 400 },
      );
    }

    if (!Array.isArray(item.options) || item.options.length !== 4) {
      return NextResponse.json(
        { error: `Question ${i + 1} must have exactly 4 options.` },
        { status: 400 },
      );
    }

    const options: string[] = [];
    for (let j = 0; j < item.options.length; j++) {
      const opt =
        typeof item.options[j] === "string" ? item.options[j].trim() : "";
      if (!opt) {
        return NextResponse.json(
          { error: `Question ${i + 1} option ${j + 1} cannot be empty.` },
          { status: 400 },
        );
      }
      if (opt.length > MAX_OPTION_LENGTH) {
        return NextResponse.json(
          {
            error: `Question ${i + 1} option ${j + 1} must be ${MAX_OPTION_LENGTH} characters or fewer.`,
          },
          { status: 400 },
        );
      }
      options.push(opt);
    }

    const correctIndex = item.correct_index;
    if (
      typeof correctIndex !== "number" ||
      !Number.isInteger(correctIndex) ||
      correctIndex < 0 ||
      correctIndex > 3
    ) {
      return NextResponse.json(
        {
          error: `Question ${i + 1} must have a valid correct_index between 0 and 3.`,
        },
        { status: 400 },
      );
    }

    const id =
      typeof item.id === "number" && Number.isFinite(item.id) ? item.id : i + 1;

    questions.push({
      id,
      question: questionText,
      options,
      correct_index: correctIndex,
    });
  }

  const configError = getSupabaseConfigError();
  if (configError) {
    console.error("Supabase config error:", configError);
    return NextResponse.json({ error: configError }, { status: 503 });
  }

  // Retry nanoid(6) on rare primary-key collisions (PostgreSQL error 23505).
  let lastError: { code?: string; message?: string } | null = null;
  for (let attempt = 0; attempt < MAX_ID_ATTEMPTS; attempt++) {
    const id = nanoid(6);
    const { error } = await supabaseAdmin.from("quizzes").insert({
      id,
      creator_name: creatorName,
      questions,
    });

    if (!error) {
      return NextResponse.json({ id }, { status: 201 });
    }

    if (error.code === "23505") {
      lastError = error;
      continue;
    }

    console.error("Error creating quiz:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    const message = error.message?.toLowerCase().includes("fetch failed")
      ? "Could not reach Supabase. Double-check NEXT_PUBLIC_SUPABASE_URL in .env.local and restart the dev server."
      : error.code === "42P01" || error.code === "PGRST205"
        ? "Supabase table 'quizzes' does not exist yet."
        : "Failed to save quiz.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  console.error("Exhausted nanoid collision retries:", lastError);
  return NextResponse.json(
    { error: "Failed to generate a unique quiz ID. Please try again." },
    { status: 500 },
  );
}
