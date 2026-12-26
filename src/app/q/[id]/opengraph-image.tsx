import { ImageResponse } from "next/og";
import { QUIZ_ID_REGEX } from "@/app/lib/sanitize";
import {
  getSupabaseConfigError,
  supabaseAdmin,
} from "@/app/lib/supabaseAdmin";

export const alt = "2026 Friendship Quiz";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const cleanId = id?.trim() ?? "";
  let creatorName = "";
  let questionCount = 10;

  if (QUIZ_ID_REGEX.test(cleanId) && !getSupabaseConfigError()) {
    const { data: quiz } = await supabaseAdmin
      .from("quizzes")
      .select("creator_name, questions")
      .eq("id", cleanId)
      .maybeSingle();

    if (typeof quiz?.creator_name === "string") {
      creatorName = quiz.creator_name.trim();
    }
    if (Array.isArray(quiz?.questions) && quiz.questions.length > 0) {
      questionCount = quiz.questions.length;
    }
  }

  const headline = creatorName
    ? `How well do you know ${creatorName}?`
    : "How well do your friends know you?";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(160deg, #461e28 0%, #34161e 55%, #1e0b10 100%)",
          padding: "48px 64px",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        {/* Top Wordmark */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontSize: 42,
            fontWeight: 800,
            letterSpacing: "-0.02em",
            marginBottom: 28,
          }}
        >
          <span style={{ color: "#f2e7d8" }}>Day Ones&nbsp;</span>
          <span style={{ color: "#d8b26e" }}>&apos;26</span>
        </div>

        {/* Center Warm Parchment Card */}
        <div
          style={{
            width: "100%",
            maxWidth: 980,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "linear-gradient(180deg, #efe1d2 0%, #e2cfbd 100%)",
            border: "4px solid #d8b26e",
            borderRadius: 40,
            padding: "44px 56px",
            boxShadow: "0 18px 40px rgba(15, 4, 8, 0.45)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              background: "#eed7a6",
              border: "2px solid #a87e34",
              borderRadius: 999,
              padding: "8px 24px",
              fontSize: 22,
              fontWeight: 800,
              color: "#3a1921",
              letterSpacing: "0.06em",
              marginBottom: 24,
            }}
          >
            {`${questionCount}-QUESTION 2026 QUIZ`}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: headline.length > 34 ? 50 : 60,
              fontWeight: 800,
              color: "#3a1921",
              textAlign: "center",
              lineHeight: 1.15,
              maxWidth: 840,
            }}
          >
            {headline}
          </div>

          <div
            style={{
              display: "flex",
              marginTop: 24,
              fontSize: 28,
              fontWeight: 700,
              color: "#8f3542",
              textAlign: "center",
            }}
          >
            Take the quiz &amp; see where you land on the live leaderboard
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      headers: {
        "Cache-Control": creatorName
          ? "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400"
          : "public, max-age=60, s-maxage=60",
      },
    },
  );
}
