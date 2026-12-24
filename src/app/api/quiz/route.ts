import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { supabaseAdmin } from "@/app/lib/superbaseAdmin";
import type { QuizQuestion } from "@/types/quiz";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function POST(request: Request) {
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

  const id = nanoid(6);

  const { error } = await supabaseAdmin.from("quizzes").insert({
    id,
    creator_name: creatorName,
    questions,
  });

  if (error) {
    console.error("Error creating quiz:", error);
    return NextResponse.json(
      { error: "Failed to save quiz." },
      { status: 500 },
    );
  }

  return NextResponse.json({ id }, { status: 201 });
}
