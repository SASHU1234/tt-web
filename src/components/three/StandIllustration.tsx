import type { ProductId } from "@/config/site";

/**
 * Static vector stand. Used as the SSR/no-WebGL fallback and as the product image
 * until real product photography (`product.image`) is supplied.
 */
export function StandIllustration({
  variant = "nfc",
  className = "",
}: {
  variant?: ProductId;
  className?: string;
}) {
  const qr = variant === "nfc-qr";
  const cells: { x: number; y: number }[] = [];
  // Decorative QR-like pattern; not a scannable code.
  for (let i = 0; i < 11; i++)
    for (let j = 0; j < 11; j++) {
      const finder = (i < 3 && j < 3) || (i > 7 && j < 3) || (i < 3 && j > 7);
      if (!finder && (i * 37 + j * 11 + i * j) % 7 < 3) cells.push({ x: i, y: j });
    }
  const arcY = qr ? 118 : 170;

  return (
    <svg
      viewBox="0 0 400 480"
      role="img"
      aria-label={qr ? "NFC + QR stand illustration" : "NFC stand illustration"}
      className={className}
    >
      <defs>
        <linearGradient id={`face-${variant}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a2a2a" />
          <stop offset="0.55" stopColor="#161616" />
          <stop offset="1" stopColor="#0d0d0d" />
        </linearGradient>
        <radialGradient id={`shadow-${variant}`}>
          <stop offset="0" stopColor="#000" stopOpacity="0.55" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="200" cy="418" rx="170" ry="22" fill={`url(#shadow-${variant})`} />
      <rect x="66" y="372" width="268" height="34" rx="6" fill="#0f0f0f" stroke="rgb(255 255 255 / 0.08)" />
      <rect x="96" y="36" width="208" height="340" rx="14" fill={`url(#face-${variant})`} stroke="rgb(255 255 255 / 0.14)" />
      <rect x="97" y="37" width="206" height="2" rx="1" fill="rgb(255 255 255 / 0.25)" />

      <g fill="none" stroke="#f5f5f5" strokeLinecap="round" strokeWidth="5">
        <path d={`M186 ${arcY - 16} a22 22 0 0 1 0 32`} opacity="0.9" />
        <path d={`M200 ${arcY - 30} a42 42 0 0 1 0 60`} opacity="0.6" />
        <path d={`M214 ${arcY - 44} a62 62 0 0 1 0 88`} opacity="0.35" />
      </g>
      <circle cx="172" cy={arcY} r="6" fill="#4285f4" />

      {qr ? (
        <g transform="translate(145 210)">
          <rect width="110" height="110" rx="6" fill="#f5f5f5" />
          <g fill="#0b0b0b" transform="translate(11 11)">
            {[
              [0, 0],
              [64, 0],
              [0, 64],
            ].map(([x, y]) => (
              <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
                <rect width="24" height="24" rx="2" />
                <rect x="4" y="4" width="16" height="16" fill="#f5f5f5" />
                <rect x="8" y="8" width="8" height="8" />
              </g>
            ))}
            {cells.map((c) => (
              <rect key={`${c.x}-${c.y}`} x={c.x * 8} y={c.y * 8} width="7" height="7" />
            ))}
          </g>
        </g>
      ) : null}

      <text
        x="200"
        y={qr ? 350 : 300}
        textAnchor="middle"
        fill="#a1a1aa"
        fontFamily="var(--font-geist-mono), monospace"
        fontSize="13"
        letterSpacing="1"
      >
        {qr ? "TAP · SCAN" : "TAP TO REVIEW"}
      </text>
    </svg>
  );
}
