import { BufferGeometry, ExtrudeGeometry, Shape, ShapeGeometry } from "three";
import { PHONE, STAND } from "./dimensions";

export function roundedRect(w: number, h: number, r: number): Shape {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Bevelled slab centred on z=0 with total thickness `depth`. */
function slab(w: number, h: number, depth: number, r: number, bevel: number) {
  const g = new ExtrudeGeometry(roundedRect(w - 2 * bevel, h - 2 * bevel, Math.max(r - bevel, 0.001)), {
    depth: depth - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 10,
  });
  g.translate(0, 0, -(depth - 2 * bevel) / 2);
  g.computeVertexNormals();
  return g;
}

/** Flat rounded panel with UVs normalised to 0..1 so artwork maps edge to edge. */
function panel(w: number, h: number, r: number) {
  const g = new ShapeGeometry(roundedRect(w, h, r), 10);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  return g;
}

// Geometry is shared across every stand/phone instance (and canvas) for the page lifetime.
let cache: Record<string, BufferGeometry> | null = null;
export function geometries() {
  if (cache) return cache;
  const { card, base } = STAND;
  const baseGeo = slab(base.w, base.d, base.h, base.radius, 0.012);
  baseGeo.rotateX(-Math.PI / 2); // lie flat: footprint in XZ, height along Y
  cache = {
    card: slab(card.w, card.h, card.depth, card.radius, 0.008),
    cardFace: panel(card.w - 0.02, card.h - 0.02, card.radius - 0.01),
    base: baseGeo,
    phoneBody: slab(PHONE.w, PHONE.h, PHONE.depth, PHONE.radius, 0.012),
    phoneScreen: panel(PHONE.w - 2 * PHONE.bezel, PHONE.h - 2 * PHONE.bezel, PHONE.radius - PHONE.bezel),
    phoneGlass: panel(PHONE.w - 0.006, PHONE.h - 0.006, PHONE.radius - 0.003),
    cameraBump: slab(0.27, 0.27, PHONE.bump * 2, 0.06, 0.004),
  };
  return cache;
}
