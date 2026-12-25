/* The five telephone wires that are the staff: where everything is, the poles, the clefs, and the
   lane Mookie is in, lit up. A line lights its wire; a space lights the gap between two wires. */

import { g, abs, sin, cos, max, min, clamp, mix, PI, box, line, poly, oval, calm, INK, CREAM } from './draw.js';
import { STAFF, onLine } from './notes.js';

/** Where things are, for a screen this size: lay() works it out. sp is the gap between two wires,
    top is each staff's top wire, hitX is where a bird meets Mookie, beat is px between birds. head
    is the room to leave at the top. */
export const S = { sp: 40, top: {} };
export function lay(W, H, clefs, head) {
  const grand = clefs.length > 1;
  const sp = min((H - head) / (grand ? 16.4 : 9), W / (grand ? 13 : 9.6), 54),
    tall = (grand ? 12 : 4) * sp;
  const top = head + (H - head - tall) / 2 + sp * (grand ? 0.5 : 0.35),
    size = grand ? sp * 1.35 : sp,
    catX = max(W * 0.2, sp * 3.9);
  Object.assign(S, {
    W,
    H,
    clefs,
    sp,
    size,
    catX,
    hitX: catX + size * 0.9,
    beat: clamp(W * 0.2, 118, 210),
    top: { [clefs[0]]: top, bass: grand ? top + 8 * sp : top },
  });
  S.end = S.top[clefs.at(-1)] + 4 * sp;
  S.wire = max(2.2, sp * 0.075);
}
export const yOf = (d, staff) => S.top[staff] + ((STAFF[staff].top - d) * S.sp) / 2;

let wire = INK,
  halo = '#fff6df66',
  gold = '#ff9a1f';
export const inks = () => [wire, halo];

function pole(x, y0, look, night) {
  const { sp, H } = S,
    dark = (c, k = 1) => mix(c, '#2b2a30', night * k),
    wood = dark(look.wood[0], look.stripe ? 0.7 : 1),
    sun = mix(look.wood[1], '#5d5a58', night);
  const [arm, armSun] = look.stripe ? [dark('#a4734b'), mix('#dcb283', '#5d5a58', night)] : [wood, sun];
  box(x - 7, y0 - sp * 1.1, 14, H, wood, 4);
  if (look.stripe) {
    // a ship's mast
    g.fillStyle = mix(look.stripe, '#3b2430', night * 0.7);
    for (let y = y0 - sp * 1.1 + 12; y < H; y += 44) poly(g.fillStyle, [x - 7, y + 10], [x + 7, y], [x + 7, y + 20], [x - 7, y + 30]);
    poly(g.fillStyle, [x + 6, y0 - sp * 1.06], [x + 6 + sp * 0.62, y0 - sp * 0.88], [x + 6, y0 - sp * 0.7]);
  }
  box(x + 2, y0 - sp * 1.05, 4, H, look.stripe ? '#ffffff55' : sun);
  poly(wood, [x - 9, y0 - sp * 1.05], [x, y0 - sp * 1.4], [x + 9, y0 - sp * 1.05]);
  if (look.caps) {
    oval(x, y0 - sp * 1.24, 11, 7, mix('#ffffff', '#5f7f98', night * 0.7));
    oval(x - 5, y0 - sp * 1.1, 6, 4, mix('#ffffff', '#5f7f98', night * 0.7));
  }
  for (const c of S.clefs)
    for (const k of [0, 4]) {
      const y = S.top[c] + k * sp;
      line([[x - 26, y + 5], [x, y + sp * 0.7]], 4, arm);
      box(x - 36, y + 1, 72, 9, arm, 3);
      box(x - 36, y + 1, 72, 3, armSun, 1);
      for (const s of [-28, 28]) box(x + s - 4, y - 7, 8, 9, mix('#dff1ea', '#7fb0ac', night), 3);
      if (look.caps) box(x - 38, y - 3, 76, 5, mix('#ffffff', '#6f8fa6', night * 0.7), 3);
    }
}

/* A lane, lit up: strongest at Mookie, and only as long as the ledger line when it's off the staff. */
function lane({ d, staff, k }) {
  const { top, bottom } = STAFF[staff],
    { sp, W, catX, size } = S,
    y = yOf(d, staff);
  const short = d > top || d < bottom,
    w = size * 2.5,
    x0 = short ? catX - w : 0,
    x1 = short ? catX + w : W;
  const f = g.createLinearGradient(x0, 0, x1, 0),
    at = clamp((catX - x0) / (x1 - x0), 0.01, 0.99);
  const edge = short ? '00' : null;
  if (onLine(d, staff)) {
    f.addColorStop(0, gold + (edge || '99'));
    f.addColorStop(short ? 0.18 : at, gold);
    if (short) f.addColorStop(0.82, gold);
    f.addColorStop(1, gold + (edge || '66'));
    g.globalAlpha = k * 0.4;
    line([[x0, y], [x1, y]], S.wire * 6, f);
    g.globalAlpha = k;
    line([[x0, y], [x1, y]], S.wire * 2.5, f);
  } else {
    const h = sp - S.wire - 3;
    f.addColorStop(0, gold + (edge || '66'));
    f.addColorStop(at, `${gold}d9`);
    f.addColorStop(1, gold + (edge || '38'));
    g.globalAlpha = k;
    g.fillStyle = f;
    g.fillRect(x0, y - h / 2, x1 - x0, h);
  }
  g.globalAlpha = 1;
}

/** The staff. look: the place, for its poles; lit: the lanes, each with k for how bright (0 to 1);
    plucks: wires that were just landed on, and twang; drop: how far the poles have sunk, 0 to 1. */
export function staff(look, night, run, lit, plucks, drop = 0) {
  const { sp, W, H, clefs } = S,
    every = S.beat * 4.5,
    off = run % every,
    y0 = S.top[clefs[0]];
  wire = mix(INK, '#ffe9a8', night);
  halo = night > 0.5 ? '#07182699' : '#fff6df77';
  gold = mix('#ff9216', '#ffb52e', night);
  for (let x = every - off + sp; x < W + 60; x += every) {
    g.save();
    g.translate(0, drop * H * 1.05);
    pole(x, y0, look, night);
    g.restore();
  }
  for (const l of lit) if (!onLine(l.d, l.staff)) lane(l);
  for (const c of clefs)
    for (let k = 0; k < 5; k++) {
      const y = S.top[c] + k * sp,
        hum = plucks.filter((p) => abs(p.y - y) < sp * 0.3 && p.t < 0.8),
        pts = [[-20, y]];
      if (hum.length && !calm.matches)
        for (let i = -10; i <= 10; i++) {
          pts.push([
            S.catX + i * sp * 0.55,
            y + hum.reduce((a, p) => a + p.amp * sp * 0.13 * sin(p.t * 46) * Math.exp(-p.t * 6) * cos(((i / 10) * PI) / 2), 0),
          ]);
        }
      pts.push([W + 20, y]);
      line(pts, S.wire + 3.5, halo);
      line(pts, S.wire, wire);
    }
  for (const l of lit) if (onLine(l.d, l.staff)) lane(l);
  for (const c of clefs) {
    g.save();
    g.translate(sp * 0.4, S.top[c] + (c === 'treble' ? 3 : 1) * sp);
    g.scale(sp / 360, sp / 360);
    g.lineJoin = 'round';
    g.strokeStyle = night > 0.5 ? '#071826' : CREAM;
    g.lineWidth = 60;
    g.stroke(CLEF[c]);
    g.fillStyle = wire;
    g.fill(CLEF[c]);
    g.restore();
  }
  if (clefs.length > 1)
    line([[3, y0], [3, S.end]], 5, wire);
}

/** The short wires for a note that's off the staff. */
export function ledgers(d, staffOf, x, w) {
  const { top, bottom } = STAFF[staffOf];
  const one = (k) => {
    const p = [[x - w, yOf(k, staffOf)], [x + w, yOf(k, staffOf)]];
    line(p, S.wire + 3.5, halo);
    line(p, S.wire, wire);
  };
  for (let k = top + 2; k <= d; k += 2) one(k);
  for (let k = bottom - 2; k >= d; k -= 2) one(k);
}

const CLEF = {
  treble: new Path2D(
    'M541 -598C539 -615 541 -616 550 -625C706 -770 824 -953 824 -1174C824 -1299 789 -1423 730 -1509C708 -1541 671 -1581 655 -1581C635 -1581 590 -1544 562 -1512C455 -1394 420 -1214 420 -1064C420 -981 431 -887 441 -828C444 -811 445 -808 428 -793C220 -622 0 -416 0 -125C0 125 171 363 524 363C557 363 595 360 624 354C639 351 642 350 645 367C662 464 684 589 684 657C684 870 540 896 455 896C377 896 340 873 340 854C340 844 353 840 386 829C431 816 482 778 482 694C482 615 432 547 344 547C248 547 190 624 190 713C190 806 246 948 464 948C560 948 747 904 747 660C747 577 721 441 706 351C703 334 704 336 724 327C870 269 966 147 966 -16C966 -200 831 -363 619 -363C582 -363 582 -363 577 -389ZM677 -1358C724 -1358 763 -1319 763 -1240C763 -1080 626 -950 513 -851C503 -842 497 -844 494 -863C488 -900 485 -949 485 -995C485 -1220 589 -1358 677 -1358ZM520 -377C524 -350 524 -351 498 -343C372 -300 289 -186 289 -63C289 66 357 158 455 192C467 196 484 200 494 200C505 200 511 193 511 184C511 174 500 170 490 166C429 140 386 78 386 12C386 -71 442 -132 530 -157C553 -163 556 -161 559 -145L631 284C634 300 632 300 611 304C588 308 559 311 530 311C278 311 115 171 115 -29C115 -114 130 -228 249 -363C336 -459 402 -513 469 -567C484 -579 487 -577 490 -562ZM619 -148C616 -166 618 -170 635 -168C752 -158 848 -60 848 66C848 157 793 230 713 271C696 279 693 279 690 262Z',
  ),
  bass: new Path2D(
    'M363 -377C112 -377 0 -194 0 -56C0 59 60 158 177 158C268 158 330 95 330 6C330 -86 262 -144 192 -144C153 -144 138 -134 120 -134C101 -134 96 -145 96 -160C96 -217 183 -323 330 -323C482 -323 549 -173 549 53C549 455 350 680 14 871C1 878 -7 886 -7 897C-7 906 -1 914 12 914C19 914 27 912 36 907C390 734 765 478 765 40C765 -210 612 -377 363 -377ZM906 -259C861 -259 827 -225 827 -180C827 -135 861 -101 906 -101C950 -101 985 -135 985 -180C985 -225 950 -259 906 -259ZM907 102C863 102 829 135 829 180C829 225 863 258 907 258C952 258 985 225 985 180C985 135 952 102 907 102Z',
  ),
};
