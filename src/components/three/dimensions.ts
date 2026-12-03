/**
 * PROVISIONAL dimensions. 1 scene unit = 100 mm.
 * Approximations for the procedural models until the brand supplies measured
 * products or GLB files. Not product specifications — never show these on the page.
 * Pure data (no three.js import) so scripts/check-clearance.mjs can load it in Node.
 */

export const STAND = {
  card: { w: 1.0, h: 1.4, depth: 0.05, radius: 0.06 },
  base: { w: 1.25, d: 0.5, h: 0.14, radius: 0.06 },
  /** How far the card sinks into the base slot. */
  slot: 0.05,
  /** Backward lean of the card, radians. */
  tilt: (10 * Math.PI) / 180,
  /** Card pivot (bottom centre) z offset on the base. */
  pivotZ: -0.06,
  /** NFC tap target, measured up from the card centre. Must match the artwork icon. */
  tapY: { nfc: 0.3, "nfc-qr": 0.38 },
} as const;

export const PHONE = {
  w: 0.72,
  h: 1.48,
  depth: 0.08,
  radius: 0.11,
  bezel: 0.025,
  /** Camera module protrusion on the back. */
  bump: 0.012,
  /** NFC antenna region, measured up from the phone centre (top of the back). */
  antennaY: 0.68,
} as const;

/** Screen canvas resolution — matches the screen aspect (w-2·bezel)/(h-2·bezel). */
export const SCREEN_PX = { w: 600, h: Math.round((600 * (PHONE.h - 2 * PHONE.bezel)) / (PHONE.w - 2 * PHONE.bezel)) };
