// Verifies the phone never intersects either stand (or the floor) at any scroll position.
// Run: node scripts/check-clearance.mjs   (Node >= 22.18 strips the TS types itself)
import { Euler, Quaternion, Vector3 } from "three";
import { createPose, pose } from "../src/components/three/story/timeline.ts";
import { PHONE, STAND } from "../src/components/three/dimensions.ts";

const { card, base, slot, pivotZ, tilt } = STAND;

/** Oriented boxes (centre, rotation, half extents) for a stand at pos/rotY. */
function standBoxes(pos, rotY) {
  const root = new Quaternion().setFromEuler(new Euler(0, rotY, 0));
  const cardQ = root.clone().multiply(new Quaternion().setFromEuler(new Euler(-tilt, 0, 0)));
  const cardC = new Vector3(0, card.h / 2, 0)
    .applyEuler(new Euler(-tilt, 0, 0))
    .add(new Vector3(0, base.h - slot, pivotZ))
    .applyQuaternion(root)
    .add(pos);
  return [
    { c: cardC, q: cardQ, h: new Vector3(card.w / 2, card.h / 2, card.depth / 2) },
    { c: new Vector3(0, base.h / 2, 0).applyQuaternion(root).add(pos), q: root, h: new Vector3(base.w / 2, base.h / 2, base.d / 2) },
  ];
}

const inv = new Quaternion();
const tmp = new Vector3();
const inside = (pt, box) => {
  tmp.copy(pt).sub(box.c).applyQuaternion(inv.copy(box.q).invert());
  return Math.abs(tmp.x) <= box.h.x && Math.abs(tmp.y) <= box.h.y && Math.abs(tmp.z) <= box.h.z;
};

function samples(box, n) {
  const pts = [];
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n * 2; j++)
      for (const k of [-1, 0, 1])
        pts.push(new Vector3((i / n - 0.5) * 2 * box.h.x, (j / (n * 2) - 0.5) * 2 * box.h.y, k * box.h.z).applyQuaternion(box.q).add(box.c));
  return pts;
}

const out = createPose();
let worst = Infinity;
let failures = 0;
for (let s = 0; s <= 1000; s++) {
  const p = s / 1000;
  pose(p, false, out);
  if (!out.phoneVisible) continue;
  // Phone body incl. camera bump on the back.
  const phone = {
    c: out.phonePos.clone().add(new Vector3(0, 0, -PHONE.bump / 2).applyQuaternion(out.phoneQuat)),
    q: out.phoneQuat,
    h: new Vector3(PHONE.w / 2, PHONE.h / 2, PHONE.depth / 2 + PHONE.bump / 2),
  };
  const boxes = [...standBoxes(out.stand1Pos, out.stand1Rot)];
  if (out.stand2Visible) boxes.push(...standBoxes(out.stand2Pos, out.stand2Rot));

  const phonePts = samples(phone, 24);
  const hit =
    phonePts.some((pt) => pt.y < 0 || boxes.some((b) => inside(pt, b))) ||
    boxes.some((b) => samples(b, 24).some((pt) => inside(pt, phone)));
  if (hit) {
    failures++;
    if (failures < 6) console.error(`clip at p=${p.toFixed(3)}`);
  }
  // Closest approach: phone sample points to the stand-1 card face plane.
  const cardBox = boxes[0];
  const n = new Vector3(0, 0, 1).applyQuaternion(cardBox.q);
  for (const pt of phonePts) {
    tmp.copy(pt).sub(cardBox.c).applyQuaternion(inv.copy(cardBox.q).invert());
    if (Math.abs(tmp.x) <= cardBox.h.x && Math.abs(tmp.y) <= cardBox.h.y)
      worst = Math.min(worst, pt.clone().sub(cardBox.c).dot(n) - cardBox.h.z);
  }
}

console.log(`closest phone-to-card-face distance: ${(worst * 100).toFixed(1)} mm`);
if (failures) {
  console.error(`FAIL: ${failures} sampled positions intersect`);
  process.exit(1);
}
console.log("PASS: no phone/stand/floor intersection across 1001 scroll positions");
