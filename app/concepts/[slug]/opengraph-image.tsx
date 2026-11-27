import { ImageResponse } from "next/og";
import { getConcept } from "@/lib/concepts/content";

export const alt = "CodeAkhada concept";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Open Graph card for a concept: title, summary, topic strip and the doubt count. Doubt deep
 * links (#doubt-…) share the concept URL and therefore this image. Static per slug.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const concept = getConcept(slug);
  const title = concept?.title ?? "Concept";
  const summary = concept?.summary ?? "";
  const topics = concept?.topics ?? [];
  const doubts = concept?.doubts.length ?? 0;
  const stub = concept?.status === "stub";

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
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 700, letterSpacing: -0.5 }}>
            <span>Code</span>
            <span style={{ color: "#f5a524" }}>Akhada</span>
            <span style={{ color: "#5f6d7e", marginLeft: 18, fontWeight: 500 }}>Learn</span>
          </div>
          <div style={{ display: "flex", fontSize: 22, color: "#93a1b3", letterSpacing: 3, textTransform: "uppercase" }}>
            {stub ? "coming soon" : `${doubts} doubt${doubts === 1 ? "" : "s"} answered`}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }}>{title}</div>
          <div style={{ fontSize: 32, lineHeight: 1.3, color: "#93a1b3", maxWidth: 1000 }}>{summary}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 12 }}>
            {topics.map((t) => (
              <div
                key={t}
                style={{
                  display: "flex",
                  padding: "10px 20px",
                  borderRadius: 14,
                  border: "2px solid #324357",
                  background: "#10151d",
                  fontSize: 24,
                  color: "#e9eef4",
                }}
              >
                {t}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", fontSize: 24, color: "#f5a524", fontWeight: 600 }}>concepts, doubt by doubt</div>
        </div>
      </div>
    ),
    size,
  );
}
