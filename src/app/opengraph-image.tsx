import { ImageResponse } from "next/og";

export const alt = "Day Ones '26 — Drop a Quiz, Test Your Crew";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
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
          padding: "56px 64px",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            background: "rgba(216, 178, 110, 0.16)",
            border: "2px solid rgba(216, 178, 110, 0.55)",
            borderRadius: 999,
            padding: "8px 26px",
            fontSize: 22,
            fontWeight: 800,
            color: "#e8d2a5",
            letterSpacing: "0.08em",
            marginBottom: 28,
          }}
        >
          2026 FRIENDSHIP QUIZ
        </div>

        <div
          style={{
            display: "flex",
            fontSize: 92,
            fontWeight: 800,
            letterSpacing: "-0.02em",
            lineHeight: 1.05,
          }}
        >
          <span style={{ color: "#f2e7d8" }}>Day Ones&nbsp;</span>
          <span style={{ color: "#d8b26e" }}>&apos;26</span>
        </div>

        <div
          style={{
            display: "flex",
            marginTop: 22,
            fontSize: 34,
            fontWeight: 600,
            color: "#decbc0",
            textAlign: "center",
          }}
        >
          Drop a Quiz, Test Your Crew
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
