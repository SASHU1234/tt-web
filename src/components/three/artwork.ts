import type { ProductId } from "@/config/site";
import { SCREEN_PX, STAND } from "./dimensions";

/** Page font stack (next/font generates the family name), falling back to system UI. */
function font() {
  return typeof document === "undefined"
    ? "system-ui, sans-serif"
    : getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function nfcMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = s * 0.09;
  [0.28, 0.55, 0.82].forEach((r, i) => {
    ctx.globalAlpha = 1 - i * 0.28;
    ctx.beginPath();
    ctx.arc(cx - s * 0.3, cy, r * s, -Math.PI / 3.2, Math.PI / 3.2);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#4285f4";
  ctx.beginPath();
  ctx.arc(cx - s * 0.3, cy, s * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Decorative QR-like pattern. Not scannable — replaced by a real code from the order URL later. */
function qrPattern(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const n = 25;
  const c = size / n;
  ctx.fillStyle = "#0b0b0b";
  const finder = (fx: number, fy: number) => {
    ctx.fillRect(x + fx * c, y + fy * c, 7 * c, 7 * c);
    ctx.fillStyle = "#f5f5f5";
    ctx.fillRect(x + (fx + 1) * c, y + (fy + 1) * c, 5 * c, 5 * c);
    ctx.fillStyle = "#0b0b0b";
    ctx.fillRect(x + (fx + 2) * c, y + (fy + 2) * c, 3 * c, 3 * c);
  };
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const inFinder = (i < 8 && j < 8) || (i > n - 9 && j < 8) || (i < 8 && j > n - 9);
      if (!inFinder && (i * 31 + j * 17 + ((i * j) % 5)) % 7 < 3) ctx.fillRect(x + i * c, y + j * c, c, c);
    }
  finder(0, 0);
  finder(n - 7, 0);
  finder(0, n - 7);
}

// 768×1081 keeps print-sharp text at 1.75× DPR close-ups and halves texture memory vs 1000×1408 (measured: docs/perf).
export const ARTWORK_PX = { w: 768, h: 1081 };

export function drawStandArtwork(canvas: HTMLCanvasElement, variant: ProductId, brand: string) {
  canvas.width = ARTWORK_PX.w;
  canvas.height = ARTWORK_PX.h;
  const ctx = canvas.getContext("2d")!;
  // Artwork is laid out on a 1000×1408 design grid and scaled to the texture size.
  const w = 1000;
  const h = 1408;
  ctx.scale(ARTWORK_PX.w / w, ARTWORK_PX.h / h);
  const f = font();
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#1b1b1c");
  g.addColorStop(1, "#0c0c0c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Icon centre must sit on STAND.tapY so the phone lands on it.
  const faceH = STAND.card.h - 0.02;
  const iconY = h / 2 - (STAND.tapY[variant] / faceH) * h;
  const qr = variant === "nfc-qr";

  ctx.fillStyle = "#a1a1aa";
  ctx.font = `500 34px ${f}`;
  ctx.textAlign = "left";
  ctx.fillText(brand, 72, 104);

  nfcMark(ctx, w / 2 + 40, iconY, qr ? 150 : 210, "#f5f5f5");

  ctx.textAlign = "center";
  ctx.fillStyle = "#f5f5f5";
  ctx.font = `600 ${qr ? 64 : 84}px ${f}`;
  ctx.fillText("Tap your phone", w / 2, iconY + (qr ? 190 : 270));
  ctx.fillStyle = "#a1a1aa";
  ctx.font = `400 ${qr ? 38 : 46}px ${f}`;
  ctx.fillText("to leave a review", w / 2, iconY + (qr ? 245 : 340));

  if (qr) {
    const s = 330;
    const qx = (w - s) / 2;
    const qy = h - s - 210;
    ctx.fillStyle = "#f5f5f5";
    rr(ctx, qx - 26, qy - 26, s + 52, s + 52, 22);
    ctx.fill();
    qrPattern(ctx, qx, qy, s);
    ctx.fillStyle = "#f5f5f5";
    ctx.font = `600 52px ${f}`;
    ctx.fillText("Scan to order", w / 2, h - 110);
  }
}

// ---------------------------------------------------------------- phone screen

export type ScreenState = "idle" | "detected" | "opened" | "loading" | "review";

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

function statusBar(ctx: CanvasRenderingContext2D, dark: boolean, f: string) {
  const { w } = SCREEN_PX;
  ctx.fillStyle = dark ? "#f5f5f5" : "#111";
  ctx.font = `600 30px ${f}`;
  ctx.textAlign = "left";
  ctx.fillText("9:41", 58, 64);
  ctx.fillRect(w - 110, 44, 52, 24);
  ctx.fillStyle = "#000";
  rr(ctx, w / 2 - 92, 22, 184, 54, 27); // camera cut-out
  ctx.fill();
}

function lockScreen(ctx: CanvasRenderingContext2D, f: string) {
  const { w, h } = SCREEN_PX;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#14213d");
  g.addColorStop(0.6, "#0d0f16");
  g.addColorStop(1, "#050507");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  statusBar(ctx, true, f);
  ctx.fillStyle = "#f5f5f5";
  ctx.textAlign = "center";
  ctx.font = `300 168px ${f}`;
  ctx.fillText("9:41", w / 2, 330);
}

function banner(ctx: CanvasRenderingContext2D, y: number, pressed: number, f: string) {
  const { w } = SCREEN_PX;
  const s = 1 - pressed * 0.03;
  ctx.save();
  ctx.translate(w / 2, y + 85);
  ctx.scale(s, s);
  ctx.translate(-w / 2, -(y + 85));
  ctx.fillStyle = `rgba(242,242,247,${0.94 - pressed * 0.1})`;
  rr(ctx, 24, y, w - 48, 170, 36);
  ctx.fill();
  ctx.fillStyle = "#4285f4";
  rr(ctx, 52, y + 40, 84, 84, 20);
  ctx.fill();
  nfcMark(ctx, 104, y + 82, 46, "#fff");
  ctx.textAlign = "left";
  ctx.fillStyle = "#111";
  ctx.font = `600 31px ${f}`;
  ctx.fillText("NFC tag detected", 160, y + 72);
  ctx.fillStyle = "#3c3c43";
  ctx.font = `400 28px ${f}`;
  ctx.fillText("Tap to open search.google.com", 160, y + 114);
  ctx.restore();
  if (pressed > 0) {
    ctx.fillStyle = `rgba(66,133,244,${0.35 * (1 - pressed)})`;
    ctx.beginPath();
    ctx.arc(w / 2, y + 85, 30 + pressed * 120, 0, Math.PI * 2);
    ctx.fill();
  }
}

function browser(ctx: CanvasRenderingContext2D, f: string) {
  const { w, h } = SCREEN_PX;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  statusBar(ctx, false, f);
  ctx.fillStyle = "#f1f3f4";
  rr(ctx, 28, 98, w - 56, 66, 33);
  ctx.fill();
  ctx.fillStyle = "#3c4043";
  ctx.font = `400 28px ${f}`;
  ctx.textAlign = "center";
  ctx.fillText("search.google.com", w / 2, 141);
}

function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.45 : r;
    ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.stroke(); // outline only: no rating is ever pre-selected
}

function review(ctx: CanvasRenderingContext2D, f: string) {
  const { w, h } = SCREEN_PX;
  browser(ctx, f);
  ctx.textAlign = "left";
  ctx.fillStyle = "#202124";
  ctx.font = `600 40px ${f}`;
  ctx.fillText("Your Business", 52, 260);
  ctx.fillStyle = "#5f6368";
  ctx.font = `400 28px ${f}`;
  ctx.fillText("Rate and review", 52, 304);

  ctx.fillStyle = "#c8d6f5";
  ctx.beginPath();
  ctx.arc(84, 392, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#202124";
  ctx.font = `500 28px ${f}`;
  ctx.fillText("Customer", 132, 384);
  ctx.fillStyle = "#5f6368";
  ctx.font = `400 24px ${f}`;
  ctx.fillText("Posting publicly", 132, 418);

  ctx.strokeStyle = "#9aa0a6";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  for (let i = 0; i < 5; i++) star(ctx, 96 + i * 102, 520, 38);

  ctx.strokeStyle = "#dadce0";
  ctx.lineWidth = 3;
  rr(ctx, 40, 610, w - 80, 300, 18);
  ctx.stroke();
  ctx.fillStyle = "#80868b";
  ctx.font = `400 27px ${f}`;
  ctx.fillText("Share details of your own", 68, 666);
  ctx.fillText("experience at this place", 68, 704);

  ctx.fillStyle = "#e8eaed";
  rr(ctx, w - 200, 950, 160, 68, 34);
  ctx.fill();
  ctx.fillStyle = "#9aa0a6";
  ctx.textAlign = "center";
  ctx.font = `500 28px ${f}`;
  ctx.fillText("Post", w - 120, 994);

  ctx.fillStyle = "#9aa0a6";
  ctx.font = `400 22px ${f}`;
  ctx.fillText("Illustration — not a live Google page", w / 2, h - 60);
}

export function drawScreen(canvas: HTMLCanvasElement, state: ScreenState, t: number) {
  const { w, h } = SCREEN_PX;
  if (canvas.width !== w) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d")!;
  const f = font();
  ctx.clearRect(0, 0, w, h);
  if (state === "idle") lockScreen(ctx, f);
  else if (state === "detected") {
    lockScreen(ctx, f);
    banner(ctx, -180 + ease(t) * 280, 0, f);
  } else if (state === "opened") {
    lockScreen(ctx, f);
    banner(ctx, 100, t, f);
  } else if (state === "loading") {
    browser(ctx, f);
    ctx.fillStyle = "#4285f4";
    ctx.fillRect(28, 176, (w - 56) * ease(t), 6);
    ctx.fillStyle = "#f1f3f4";
    [250, 310, 420, 470, 520].forEach((y, i) => {
      rr(ctx, 52, y, i === 1 ? 220 : w - 104 - i * 40, 32, 10);
      ctx.fill();
    });
  } else review(ctx, f);
}
