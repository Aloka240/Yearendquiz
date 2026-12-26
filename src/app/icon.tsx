import { ImageResponse } from "next/og";

export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 8,
          background: "linear-gradient(155deg, #4f222f 0%, #2b1017 100%)",
          border: "2px solid #d8b26e",
          color: "#f2e7d8",
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontSize: 15,
          fontWeight: 800,
          letterSpacing: "-0.04em",
        }}
      >
        <span style={{ color: "#eed7a6" }}>26</span>
      </div>
    ),
    {
      ...size,
    },
  );
}
