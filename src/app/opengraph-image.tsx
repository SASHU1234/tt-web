import { ImageResponse } from "next/og";
import { site } from "@/config/site";

// Brand card used for every page's link preview until real product photos are supplied
// (then point product pages' openGraph.images at product.media[0]).
export const alt = `${site.brand.name} — NFC Google review stands`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#080808", color: "#f5f5f5", padding: 80 }}>
        <div style={{ fontSize: 34, color: "#a1a1aa" }}>{site.brand.name}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 88, fontWeight: 700, letterSpacing: -3, lineHeight: 1 }}>One tap. A simpler way to review.</div>
          <div style={{ marginTop: 28, fontSize: 34, color: "#a1a1aa" }}>NFC Google review stands · NFC + QR ordering stands</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 22, height: 22, borderRadius: 11, background: "#4285f4" }} />
          <div style={{ fontSize: 28, color: "#a1a1aa" }}>Request a quote on WhatsApp or by email</div>
        </div>
      </div>
    ),
    size,
  );
}
