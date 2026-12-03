import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#080808"/><g fill="none" stroke="#f5f5f5" stroke-linecap="round" stroke-width="5"><path d="M30 24a11 11 0 0 1 0 16"/><path d="M37 17a21 21 0 0 1 0 30" opacity=".65"/><path d="M44 10a31 31 0 0 1 0 44" opacity=".35"/></g><circle cx="22" cy="32" r="5" fill="#4285f4"/></svg>`;

export default function AppleIcon() {
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img>
    <img src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} width={180} height={180} alt="" />,
    size,
  );
}
