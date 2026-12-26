import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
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
          borderRadius: 36,
          background: "linear-gradient(155deg, #4f222f 0%, #291016 100%)",
          border: "6px solid #d8b26e",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <span
          style={{
            color: "#f2e7d8",
            fontSize: 34,
            fontWeight: 800,
            letterSpacing: "-0.02em",
            lineHeight: 1.05,
          }}
        >
          Day Ones
        </span>
        <span
          style={{
            color: "#eed7a6",
            fontSize: 64,
            fontWeight: 800,
            letterSpacing: "-0.03em",
            lineHeight: 1,
            marginTop: 4,
          }}
        >
          &apos;26
        </span>
      </div>
    ),
    {
      ...size,
    },
  );
}
