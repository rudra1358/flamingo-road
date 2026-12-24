/*
  wings.js: the feathers of both wings.

  A wing has three bones, like every bird's: upper arm, forearm and hand. Folded, they lie in a flat Z along the flank,
  and here the hand holds the handlebars. Every feather hangs on the arm at a fixed spot. For each picture its place is
  worked out twice, for the folded and for the open wing, and then mixed by how far the wing is open. So nothing pops,
  however quickly it opens.

  All feathers are drawn in one go (an InstancedMesh). It only needs a matrix for each: where it lies and how big it is.
*/
import { V } from './shapes.js';
import { lay } from './birdparts.js';
import { hash, lerp } from './sums.js';

/*
  The rows, from the elbow side to the tip:
    many          how many feathers
    from, to      where on the arm: 0 shoulder, 1 elbow, WRIST, 2 end of the hand
    layer         0 the long black ones, 1 to 4 the coverts that lie over their roots, 6 and 7 the underside
    long          in metres, at the first and at the last feather
    folded        how long it looks when the wing is folded, and, on the hand, when the hand holds the grip
*/
const WRIST = 1.6;
const ROWS = [
  {
    many: 11,
    from: 2,
    to: 2,
    layer: 0,
    long: [0.3, 0.4, 0.3],
    wide: 0.05,
    tone: 0.5,
    dark: 1,
    folded: [0.62, 0.62],
  },
  {
    many: 24,
    from: 0.6,
    to: 1.99,
    layer: 0,
    long: [0.285],
    wide: 0.05,
    tone: 0.5,
    dark: 1,
    folded: [0.9, 0.16],
  },
  {
    many: 30,
    from: 0.1,
    to: 2,
    layer: 1,
    long: [0.17],
    wide: 0.054,
    tone: 0.74,
    dark: 0,
    folded: [1.34, 0.48],
  },
  {
    many: 34,
    from: 0.04,
    to: 2,
    layer: 2,
    long: [0.115],
    wide: 0.036,
    tone: 0.95,
    dark: 0,
    folded: [1.12, 0.56],
  },
  {
    many: 38,
    from: 0,
    to: 2,
    layer: 3,
    long: [0.075],
    wide: 0.029,
    tone: 0.88,
    dark: 0,
    folded: [1.12, 0.66],
  },
  {
    many: 42,
    from: 0,
    to: 2,
    layer: 4,
    long: [0.05],
    wide: 0.024,
    tone: 0.66,
    dark: 0,
    folded: [1.12, 0.78],
  },
  {
    many: 22,
    from: 0.1,
    to: 2,
    layer: 6,
    long: [0.15],
    wide: 0.046,
    tone: 0.62,
    dark: 0,
    folded: [1.12, 0.34],
  },
  {
    many: 22,
    from: 0,
    to: 2,
    layer: 7,
    long: [0.085],
    wide: 0.038,
    tone: 0.75,
    dark: 0,
    folded: [1.12, 0.44],
  },
];
const HIGH = [0.01, 0.0145, 0.019, 0.0235, 0.028, 0, 0.019, 0.0235], // how far above the arm each layer lies
  BACK = [0, 0.004, 0.014, 0.022, 0.03, 0, 0.006, 0.02]; // and how far in front of it the roots are

// few: only half as many, but broader ones, for phones
export function wingFeathers(few) {
  const list = [];
  for (const row of ROWS) {
    if (few && row.layer === 7) continue;
    const many = few ? Math.ceil(row.many * (row.dark ? 0.6 : 0.42)) : row.many;
    for (let i = 0; i < many; i++) {
      const f = i / (many - 1),
        n = list.length,
        at = lerp(row.from, row.to, f),
        first = row.from === 2;
      list.push({
        at,
        layer: row.layer,
        // the longest feather of the hand is the third or fourth from the tip
        long: (first ? 0.4 - 0.2 * Math.abs(f - 0.25) : row.long[0]) * (0.94 + 0.12 * hash(n)),
        wide: ((row.wide * row.many) / many) * (row.layer ? 1.05 : 1),
        fan: f,
        tone: row.tone + (hash(n + 40) - 0.5) * 0.12,
        dark: row.dark,
        own: hash(n + 9),
        first,
        under: row.layer > 5,
        held: at > WRIST && !first, // on the hand, so over the grip when the wing is folded
        folded: row.folded[at > WRIST && !first ? 1 : 0] * (few && row.dark ? 0.5 : 1),
        slim: few ? 0.6 : at > WRIST && !first ? 0.9 : 1, // how much narrower on a folded wing, where they lie closer together
      });
    }
  }
  return list;
}

// the directions that one wing needs. Made once and used again for every picture
const arm = V(0, 0, 0),
  fore = V(0, 0, 0),
  hand = V(0, 0, 0),
  outward = V(0, 0, 0),
  backFolded = V(0, 0, 0),
  backOpen = V(0, 0, 0),
  topFolded = V(0, 0, 0),
  topOpen = V(0, 0, 0),
  topHand = V(0, 0, 0),
  down = V(0, 0, 0),
  at = V(0, 0, 0),
  top = V(0, 0, 0),
  dir = V(0, 0, 0),
  other = V(0, 0, 0);

// list: from wingFeathers(). to: the array of an InstancedMesh, first all of the right wing, then all of the left
export function setWings(list, pose, to) {
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1,
      { shoulder, elbow, wrist, hand: end, open } = pose.wings[i],
      turned = (v, x, y, z) => v.set(x, y, z).applyQuaternion(pose.body.turn);
    arm.subVectors(elbow, shoulder).normalize();
    fore.subVectors(wrist, elbow).normalize();
    hand.subVectors(end, wrist).normalize();
    outward.subVectors(end, shoulder).normalize();
    turned(backFolded, -0.965, -0.17, s * -0.2).normalize();
    turned(backOpen, -1, -0.04, s * 0.1).normalize();
    turned(topFolded, 0.02, 0.38, s * 0.92).normalize();
    topOpen.crossVectors(backOpen, outward).multiplyScalar(s).normalize();
    turned(down, 0, -1, 0);
    topHand.crossVectors(down, hand).multiplyScalar(s).addScaledVector(down, -0.8).normalize();
    for (let k = 0; k < list.length; k++) place(list[k], open, pose.wings[i], to, (i * list.length + k) * 16);
  }
}
function place(f, open, { shoulder, elbow, wrist, hand: end }, to, k) {
  // where its root is
  if (f.first)
    at.copy(wrist)
      .addScaledVector(down, 0.004 + 0.006 * f.fan)
      .lerp(end, open);
  else if (f.at <= 1) at.copy(shoulder).lerp(elbow, f.at);
  else if (f.at <= WRIST) at.copy(elbow).lerp(wrist, (f.at - 1) / (WRIST - 1));
  else at.copy(wrist).lerp(end, ((f.at - WRIST) / (2 - WRIST)) * lerp(0.86, 1, open));

  // which side of it looks up. No two lie exactly alike
  const bone = f.at <= 1 ? arm : f.at <= WRIST ? fore : hand;
  top
    .copy(f.held ? topHand : topFolded)
    .lerp(topOpen, open)
    .normalize();
  if (f.layer > 1) top.applyAxisAngle(bone, (f.own - 0.5) * lerp(f.held ? 2.8 : 0.35, 0.4, open));

  // which way it points: folded along the flank, or back along the hand; open backwards, and at the tip more and more outwards
  if (f.held) dir.copy(hand).multiplyScalar(-1).addScaledVector(backFolded, 0.3).addScaledVector(down, 0.14);
  else dir.copy(backFolded).addScaledVector(topFolded, f.first ? -0.04 * f.fan : 0);
  const out = f.first ? lerp(1.35, 0.12, f.fan) : f.at > 1 ? 0.1 + 0.25 * (f.at - 1) : 0.02;
  other.copy(fore).lerp(hand, 0.5).multiplyScalar(out).add(backOpen);
  dir.lerp(other, open).normalize();

  if (f.under) top.negate();
  at.addScaledVector(top, HIGH[f.layer] - (f.first ? f.fan * 0.003 : 0) + f.own * 0.002).addScaledVector(
    dir,
    -BACK[f.layer],
  );
  dir.addScaledVector(top, f.layer > 2 ? 0.05 : 0.01);
  const wide = f.wide * lerp(f.slim, 1, open),
    long = f.long * lerp(f.folded, f.layer ? 1.08 : 1.05, open);
  lay(to, k, at, dir, top, wide, long);
}
