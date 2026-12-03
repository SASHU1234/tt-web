/**
 * The single authoritative timeline for the NFC story.
 * Everything visible is a pure function of scroll progress p ∈ [0, 1], so scrubbing
 * backwards restores every earlier state exactly. No React, no DOM — Node can import
 * this file (see scripts/check-clearance.mjs).
 */
import { Euler, Quaternion, Vector3 } from "three";
import { PHONE, STAND } from "../dimensions.ts";
import type { ScreenState } from "../artwork.ts";

// ---------------------------------------------------------------- math

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (t: number) => t * t * (3 - 2 * t);
export const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const q = (x: number, y: number, z: number) => new Quaternion().setFromEuler(new Euler(x, y, z));

type Key<T> = { at: number; v: T };

function span<T>(keys: Key<T>[], p: number): [T, T, number] {
  if (p <= keys[0].at) return [keys[0].v, keys[0].v, 0];
  for (let i = 1; i < keys.length; i++)
    if (p <= keys[i].at) return [keys[i - 1].v, keys[i].v, smooth(seg(p, keys[i - 1].at, keys[i].at))];
  const last = keys[keys.length - 1].v;
  return [last, last, 0];
}
const vec = (keys: Key<Vector3>[], p: number, out: Vector3) => {
  const [a, b, t] = span(keys, p);
  return out.lerpVectors(a, b, t);
};
const rot = (keys: Key<Quaternion>[], p: number, out: Quaternion) => {
  const [a, b, t] = span(keys, p);
  return out.slerpQuaternions(a, b, t);
};
const num = (keys: Key<number>[], p: number) => {
  const [a, b, t] = span(keys, p);
  return a + (b - a) * t;
};

// ---------------------------------------------------------------- derived geometry

export const STAND_REST_ROT = -0.22;
/** Relative lean of the phone against the card: only its top edge comes near the tag. */
const PHONE_LEAN = (32 * Math.PI) / 180;
/** Air gap between the card face and the phone's top-back edge at the tap. */
const GAP = 0.05;

const standRestQ = q(0, STAND_REST_ROT, 0);
export const CARD_Q = standRestQ.clone().multiply(q(-STAND.tilt, 0, 0));
export const CARD_NORMAL = v(0, 0, 1).applyQuaternion(CARD_Q);

/** Tap target on the front face of a stand with its root at the origin, rotated by rotY. */
export function tapPoint(variant: "nfc" | "nfc-qr", rotY: number, out = new Vector3()) {
  const { card, base, slot, pivotZ, tilt, tapY } = STAND;
  return out
    .set(0, card.h / 2 + tapY[variant], card.depth / 2)
    .applyEuler(new Euler(-tilt, 0, 0))
    .add(v(0, base.h - slot, pivotZ))
    .applyEuler(new Euler(0, rotY, 0));
}

export const TAP = tapPoint("nfc", STAND_REST_ROT);

const PHONE_TAP_Q = CARD_Q.clone().multiply(q(-PHONE_LEAN, 0, 0));
const SCREEN_N = v(0, 0, 1).applyQuaternion(PHONE_TAP_Q);
const PHONE_UP = v(0, 1, 0).applyQuaternion(PHONE_TAP_Q);
const CONTACT_LOCAL = v(0, PHONE.antennaY, -PHONE.depth / 2);
const PHONE_TAP_POS = TAP.clone()
  .addScaledVector(CARD_NORMAL, GAP)
  .sub(CONTACT_LOCAL.clone().applyQuaternion(PHONE_TAP_Q));
const PHONE_HOVER_POS = PHONE_TAP_POS.clone().addScaledVector(CARD_NORMAL, 0.55).addScaledVector(PHONE_UP, 0.06);
const PHONE_LIFT_POS = PHONE_TAP_POS.clone().addScaledVector(SCREEN_N, 0.42).addScaledVector(PHONE_UP, 0.12);
const screenCentre = (pos: Vector3) => pos.clone().addScaledVector(SCREEN_N, PHONE.depth / 2);

// ---------------------------------------------------------------- keyframes

export const DETECT_AT = 0.465;

const phonePos: Key<Vector3>[] = [
  { at: 0.14, v: v(3.6, 2.3, 1.6) },
  { at: 0.23, v: v(1.75, 1.75, 1.5) },
  { at: 0.35, v: PHONE_HOVER_POS },
  { at: DETECT_AT - 0.005, v: PHONE_TAP_POS },
  { at: 0.6, v: PHONE_TAP_POS },
  { at: 0.7, v: PHONE_LIFT_POS },
  { at: 0.84, v: PHONE_LIFT_POS },
  { at: 0.89, v: v(2.2, 3.9, 1.1) },
];
const phoneRot: Key<Quaternion>[] = [
  { at: 0.14, v: q(0.2, -1.1, 0.3) },
  { at: 0.23, v: q(-0.1, -0.6, 0.15) },
  { at: 0.35, v: PHONE_TAP_Q },
  { at: 0.84, v: PHONE_TAP_Q },
  { at: 0.89, v: q(-0.5, -0.6, 0.2) },
];
const stand1Pos: Key<Vector3>[] = [
  { at: 0.86, v: v(0, 0, 0) },
  { at: 1, v: v(-0.74, 0, 0) },
];
const stand1Rot: Key<number>[] = [
  { at: 0, v: -0.75 },
  { at: 0.15, v: STAND_REST_ROT },
  { at: 0.86, v: STAND_REST_ROT },
  { at: 1, v: 0.16 },
];
const stand2Pos: Key<Vector3>[] = [
  { at: 0.86, v: v(3.4, 0, -0.8) },
  { at: 1, v: v(0.74, 0, 0) },
];
const stand2Rot: Key<number>[] = [
  { at: 0.86, v: -1 },
  { at: 1, v: -0.16 },
];

type CamKey = { at: number; target: Vector3; dir: Vector3; dist: [desktop: number, mobile: number] };
const camKeys: CamKey[] = [
  { at: 0, target: v(0, 0.8, 0), dir: v(0, 0.1, 1), dist: [6.4, 8.6] },
  { at: 0.15, target: v(0, 0.82, 0), dir: v(0.12, 0.14, 1), dist: [5, 6.6] },
  { at: 0.33, target: v(0.3, 1, 0.35), dir: v(0.8, 0.32, 1), dist: [5.2, 7.4] },
  { at: 0.47, target: TAP.clone().add(v(0.05, -0.1, 0.25)), dir: v(1.3, 0.35, 0.7), dist: [4.3, 5.6] },
  { at: 0.6, target: screenCentre(PHONE_TAP_POS), dir: SCREEN_N.clone().add(v(0.22, 0, 0)), dist: [3.7, 3.5] },
  { at: 0.7, target: screenCentre(PHONE_LIFT_POS), dir: SCREEN_N.clone().add(v(0.3, 0.05, 0.1)), dist: [3.4, 3.2] },
  { at: 0.84, target: screenCentre(PHONE_LIFT_POS), dir: SCREEN_N.clone().add(v(0.3, 0.05, 0.1)), dist: [3.8, 3.6] },
  { at: 0.94, target: v(0, 0.8, 0), dir: v(0, 0.16, 1), dist: [5.6, 9.6] },
  { at: 1, target: v(0, 0.8, 0), dir: v(0, 0.16, 1), dist: [5.9, 10.2] },
];
const camPos = (mobile: boolean) =>
  camKeys.map((k) => ({ at: k.at, v: k.target.clone().addScaledVector(k.dir.clone().normalize(), k.dist[mobile ? 1 : 0]) }));
const CAM_POS = { desktop: camPos(false), mobile: camPos(true) };
const CAM_TARGET = camKeys.map((k) => ({ at: k.at, v: k.target }));

/** Frame shift so the product sits beside (desktop) or below (mobile) the captions. Fraction of the viewport. */
const shiftX: Key<number>[] = [
  { at: 0.84, v: 0.17 },
  { at: 0.93, v: 0 },
];
const shiftY: Key<number>[] = [
  { at: 0.55, v: 0.12 },
  { at: 0.62, v: 0.07 },
  { at: 0.84, v: 0.07 },
  { at: 0.94, v: 0.1 },
];

export const CAPTIONS = [
  { from: -1, to: 0.13, text: "Meet the simpler way to collect reviews." },
  { from: 0.16, to: 0.33, text: "Just bring your phone close." },
  { from: 0.36, to: 0.5, text: "One simple tap." },
  {
    from: 0.52,
    to: 0.645,
    text: "The phone offers the link.",
    note: "Some phones open it straight away; others show a notification first.",
  },
  { from: 0.67, to: 0.84, text: "Give customers a direct path to your review page." },
] as const;

export function captionOpacity(c: { from: number; to: number }, p: number) {
  return Math.min(seg(p, c.from, c.from + 0.025), 1 - seg(p, c.to - 0.025, c.to));
}

// ---------------------------------------------------------------- pose

export type Pose = ReturnType<typeof createPose>;
export function createPose() {
  return {
    camPos: new Vector3(),
    camTarget: new Vector3(),
    fov: 30,
    shiftX: 0,
    shiftY: 0,
    phonePos: new Vector3(),
    phoneQuat: new Quaternion(),
    phoneVisible: false,
    stand1Pos: new Vector3(),
    stand1Rot: 0,
    stand2Pos: new Vector3(),
    stand2Rot: 0,
    stand2Visible: false,
    waves: [0, 1, 2].map(() => ({ scale: 0, opacity: 0 })),
    glow: 0,
    env: 1,
    sweepX: 0,
    sweep: 0,
    screen: "idle" as ScreenState,
    screenT: 0,
    labels: 0,
  };
}

const SCREENS: ScreenState[] = ["idle", "detected", "opened", "loading", "review"];

/** Writes the full scene state for progress p into `out`. */
export function pose(p: number, mobile: boolean, out: Pose) {
  vec(mobile ? CAM_POS.mobile : CAM_POS.desktop, p, out.camPos);
  vec(CAM_TARGET, p, out.camTarget);
  out.fov = mobile ? 38 : 30;
  out.shiftX = mobile ? 0 : num(shiftX, p);
  out.shiftY = mobile ? num(shiftY, p) : 0;

  vec(phonePos, p, out.phonePos);
  rot(phoneRot, p, out.phoneQuat);
  out.phoneVisible = p > 0.13 && p < 0.89;

  vec(stand1Pos, p, out.stand1Pos);
  out.stand1Rot = num(stand1Rot, p);
  vec(stand2Pos, p, out.stand2Pos);
  out.stand2Rot = num(stand2Rot, p);
  out.stand2Visible = p > 0.855;

  for (let i = 0; i < 3; i++) {
    const t = seg(p, DETECT_AT + i * 0.022, DETECT_AT + i * 0.022 + 0.07);
    out.waves[i].scale = 0.15 + t * 0.95;
    out.waves[i].opacity = t > 0 && t < 1 ? (1 - t) * 0.85 : 0;
  }
  out.glow = Math.exp(-(((p - DETECT_AT - 0.01) / 0.025) ** 2));

  out.env = 0.18 + 0.82 * smooth(seg(p, 0, 0.13));
  out.sweepX = -3 + 6 * seg(p, 0, 0.14);
  out.sweep = Math.sin(Math.PI * seg(p, 0, 0.14));

  const s = p < DETECT_AT + 0.01 ? 0 : p < 0.53 ? 1 : p < 0.585 ? 2 : p < 0.645 ? 3 : 4;
  out.screen = SCREENS[s];
  out.screenT = [0, seg(p, DETECT_AT + 0.01, 0.51), seg(p, 0.545, 0.585), seg(p, 0.59, 0.64), 1][s];

  out.labels = seg(p, 0.9, 0.97);
  return out;
}
