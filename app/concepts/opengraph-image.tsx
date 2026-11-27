import { ImageResponse } from "next/og";
import { listConcepts } from "@/lib/concepts/content";

export const alt = "CodeAkhada concepts";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const published = listConcepts().filter((c) => c.status === "published");
  const doubts = published.reduce((n, c) => n + c.doubts.length, 0);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "linear-gradient(135deg, #0b0e13 0%, #10151d 60%, #151c26 100%)",
          color: "#e9eef4",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 30, fontWeight: 700 }}>
          <span>Code</span>
          <span style={{ color: "#f5a524" }}>Akhada</span>
          <span style={{ color: "#5f6d7e", marginLeft: 18, fontWeight: 500 }}>Learn</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }}>Concepts, doubt by doubt</div>
          <div style={{ fontSize: 32, lineHeight: 1.3, color: "#93a1b3", maxWidth: 1000 }}>
            Interview concepts explained as the doubts people actually have while reading, answered in place and linked onward.
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "#f5a524", fontWeight: 600 }}>
          {published.length} concept{published.length === 1 ? "" : "s"} · {doubts} doubts answered
        </div>
      </div>
    ),
    size,
  );
}
