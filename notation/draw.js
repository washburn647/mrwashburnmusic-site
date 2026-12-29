/* Draws a tune with OpenSheetMusicDisplay (lesson/vendor), the way the rest of the site shows
   sheet music, and knows where everything landed: which event is under a finger, how high on the
   staff, and where to show the place he's at. A place is on one line of music, so what's asked
   about one takes that line (tune.js's line()) as its tune. */
import { loadOSMD } from '/lesson/score.js';
import { drawLines, isName } from './lines.js';
import { starts, cap, clefAt, evOf, count, strummed, CLEFS, drumNear, perLine } from './tune.js';
import { staves, staffOf, rows } from './staves.js';
import { drumsOn } from './sounds.js';

const FIRST = 1.8;    // a measure's first note: how far past its clef, key and time the notehead's middle is, in staff spaces
/* The most measures to try on a line of a screen so wide. More than the usual four fit when there's little
   in them; a narrow screen has half of the line, or a quarter. */
function most(tune, width) {
  const room = width < 560 ? 2 : width < 820 ? 3 : 4;
  let per = perLine(tune);
  if (!tune.per) return room;
  while (per > 2 * room) per = Math.ceil(per / 2);
  return per;
}

/* Which line or space a staff's top line is, by the clefs it's in through a measure: [[since when, which]]. */
const topsIn = (tune, v, m) => [{ t: 0, clef: clefAt(tune, v, m) }, ...(tune.measures[m].clefs || []).filter((x) => x.t && (x.v || 0) === v)].map(({ t, clef }) => [t, CLEFS[clef].top]);
/* A staff's box as it is at a time in its measure, in the clef it's in by then. */
const asOf = (s, t) => (s?.tops.length > 1 ? { ...s, top: s.tops.findLast(([since]) => since <= t)[1] } : s);
/* The pitches of a measure's events (a to b of them) as high up its staff as they are, counted in the clef it starts in. */
function heights(s, ev, a = 0, b = ev.length - 1) {
  const list = ev.slice(a, b + 1), t = s.tops.length > 1 && starts({ ev });
  return list.flatMap((e, i) => (t && !strummed(e) ? e.p.map((x) => ({ n: x.n + s.top - asOf(s, t[a + i]).top })) : heads(s, e)));
}
/* Where an event's heads are on a staff: a strum's is in the middle, whatever its notes are. */
const heads = (s, e) => (strummed(e) ? [{ n: s.top - 4 }] : e.p);

export async function sheet(host) {
  const O = await loadOSMD();
  const osmd = new O.OpenSheetMusicDisplay(host, {
    autoResize: false, backend: 'svg', drawTitle: false, drawSubtitle: false, drawComposer: false, drawLyricist: false, drawCredits: false,
    drawPartNames: false, drawPartAbbreviations: false, followCursor: false, newSystemFromXML: true, drawMeasureNumbersOnlyAtSystemStart: true,
  });
  const r = osmd.EngravingRules;
  r.PageRightMargin = 1;
  r.PageTopMargin = 2;
  r.PageBottomMargin = 2;
  // Room between two staves for a tap to be on the lowest notes of one and the highest of the other.
  r.MinimumStaffLineDistance = 6;
  r.StretchLastSystemLine = false;
  r.AutoGenerateMultipleRestMeasuresFromRestMeasures = false;
  // For each measure: { x, x2, sp (a staff space), begin (its first note's x), size (in ticks), cols: [[a time, the x of a
  // note there]], on: each staff's { y (the top line), top (which line that is) and tops (and as its clef changes, topsIn), one (how far under that all its notes are, in half spaces, for a rhythm or for sticks, or 0),
  // drums (or it's a drum set's), sp, rest (an empty measure's rest), line (its line of music's words: { words: [the bottom of each verse], low (where the first goes when there are none), names (the bottom of
  // what the notes are called, or 0) }), tab ({ y, y2 (its top and bottom lines), gap (between two) }, or null) } }, as it was last drawn.
  let boxes = [];
  // What's written round the notes, and where: { x, x2, y, y2, m, is, … }, is being 'chord' (t: its beat), 'word' (a word that's
  // sung: v, t and its verse), 'finger' (v, t), 'tuplet' (its number: v, and t, where it starts), 'text' (words over a staff: v, t) or
  // 'section' (its letter).
  let texts = [];
  // The clefs, keys, time signatures and tempos, where they're pressed to change them (signs()), and the notes that have a clef in front of them.
  let signed = null, turned = [];
  let took = 0, tight = new Map(), wide = '';

  /* size: how big, 1 being as usual; per: how many measures go on a line, if that isn't by how much room there is. */
  async function draw(tune, size = 1, per = 0) {
    let from = 0;
    // A long one takes seconds: the page is there first, saying so (editor.css).
    if (!boxes.length && tune.measures.length * count(tune) > 150) await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));
    const width = host.clientWidth / size, parts = staves(tune), drawn = rows(tune);
    // What didn't fit is found again when the lines are another length, or he has put one somewhere else.
    const laid = `${width} ${tune.per} ${tune.measures.flatMap((M, m) => (M.nl ? m : []))}`;
    if (laid !== wide) { tight = new Map(); wide = laid; }
    // A piano's brace is to the left of its staves.
    r.PageLeftMargin = parts.some((s) => s.brace || s.tab) ? 2.4 : 1;
    await drawLines(O, osmd, tune, per || most(tune, width), { zoom: size * (host.clientWidth < 560 ? 0.7 : host.clientWidth < 820 ? 0.85 : 1), tight, keepBlank: true, before: (full) => { r.StretchLastSystemLine = !!per && full; from = performance.now(); } });
    const u = 10 * osmd.zoom;
    const list = osmd.GraphicSheet.MeasureList, lines = new Map(), when = (e) => Math.round(e.relInMeasureTimestamp.RealValue * 192);
    texts = [];
    signed = null;
    turned = [];
    for (const [m, row] of list.entries()) {
      for (const [j, gm] of row.entries()) {
        const line = gm?.ParentStaffLine, { k, tab } = drawn[j] || { tab: true };
        if (!line || tab) continue;
        if (!lines.has(line)) lines.set(line, { words: [], names: 0, low: (line.PositionAndShape.AbsolutePosition.y + Math.max(4, ...line.BottomLine) + 2.2) * u });
        const text = (label, more) => {
          const { AbsolutePosition: { x, y }, BorderLeft, BorderRight, BorderTop, BorderBottom } = label.PositionAndShape;
          texts.push({ x: (x + BorderLeft) * u, x2: (x + BorderRight) * u, y: (y + BorderTop) * u, y2: (y + BorderBottom) * u, m, ...more });
          return y * u;
        };
        const over = (tune.measures[m]?.texts || []).filter((x) => (x.v || 0) === parts[k].v);
        for (const { label, parentMeasure } of over.length ? line.AbstractExpressions : []) {
          const j = parentMeasure === gm.parentSourceMeasure && label ? over.findIndex((x) => x.text === label.label.text) : -1;
          if (j >= 0) text(label, { is: 'text', v: parts[k].v, t: over.splice(j, 1)[0].t });
        }
        let chord = 0;
        for (const e of gm.staffEntries) {
          if (e.vfClefBefore) turned.push({ m, t: when(e), k, note: e.graphicalVoiceEntries.find((q) => q.vfStaveNote)?.vfStaveNote });
          for (const { GraphicalLabel } of e.graphicalChordContainers || []) text(GraphicalLabel, { is: 'chord', t: tune.measures[m]?.chords[chord++]?.t });
          // xml.js gives each staff of a part four voices' numbers.
          const at = (entry) => ({ v: parts[k].v + (entry.ParentVoice.VoiceId - 1) % 4, t: when(e) });
          for (const x of e.FingeringEntries) text(x, { is: 'finger', ...at(x.sourceNote.ParentVoiceEntry) });
          for (const x of e.LyricsEntries) {
            const { GraphicalLabel, LyricsEntry } = x, verse = LyricsEntry.VerseNumber - 1, has = lines.get(line);
            // The words go under the names, if it shows those.
            if (isName(x)) { has.names = Math.max(has.names, GraphicalLabel.PositionAndShape.AbsolutePosition.y * u); has.low = Math.max(has.low, has.names + 2.5 * u); continue; }
            has.words[verse] = text(GraphicalLabel, { is: 'word', ...at(LyricsEntry.Parent), verse });
          }
        }
        for (const [id, all] of Object.entries(gm.vftuplets || {})) all.forEach((g, i) => {
          const e = g && gm.tuplets[id][i][1][0].parentStaffEntry, x = g && (g.x_pos + g.width / 2) * osmd.zoom, y = g && g.y_pos * osmd.zoom;
          if (g) texts.push({ x: x - 0.8 * u, x2: x + 0.8 * u, y: y - u, y2: y + u, m, is: 'tuplet', v: parts[k].v + (id - 1) % 4, t: when(e) });
        });
      }
    }
    boxes = tune.measures.map((M, m) => {
      const row = list[m];
      if (!row?.[0]) return null;
      const p = row[0].PositionAndShape, x = p.AbsolutePosition.x * u, x2 = x + p.Size.width * u;
      const start = row[0].stave.getNoteStartX() * osmd.zoom, begin = start + FIRST * u, cols = new Map([[0, begin]]);
      const on = parts.map(({ v, rhythm, struck, sticks, kit }, k) => {
        const tops = topsIn(tune, v, m), [gm, strung] = row.filter((x, j) => drawn[j]?.k === k), high = strung && strung.PositionAndShape.AbsolutePosition.y * u, gap = 1.3 * u;
        let rest = begin;
        for (const e of gm.staffEntries) {
          const notes = (e.graphicalVoiceEntries || []).filter((q) => q.notes?.length), t = when(e);
          const at = e.PositionAndShape.AbsolutePosition.x * u;
          // The rest in an empty measure is in the middle of it, and says nothing about where notes go.
          if (notes.some((q) => !q.vfStaveNote?.isCenterAligned())) { if (!t) rest = at; if (!t || !cols.has(t)) cols.set(t, at); } else if (notes.length) rest = (start + x2) / 2;
        }
        return { y: gm.PositionAndShape.AbsolutePosition.y * u, top: tops[0][1], tops, one: sticks ? 8 : rhythm ? 4 : 0, drums: struck && !rhythm && drumsOn(kit), sp: u, rest, line: lines.get(gm.ParentStaffLine), tab: strung ? { y: high, y2: high + (strung.ParentStaff.StafflineCount - 1) * gap, gap } : null };
      });
      return { x, x2, begin, sp: u, size: cap(tune, m), cols: [...cols].sort((a, b) => a[0] - b[0]), on };
    });
    findSections(tune);
    took = performance.now() - from;
  }

  /* The sections' letters, which only the drawing itself says the place of. */
  function findSections(tune) {
    const all = tune.measures.some((M) => M.sec) ? [...host.querySelectorAll('.vf-measure text')] : [], o = host.getBoundingClientRect();
    tune.measures.forEach(({ sec }, m) => {
      const b = sec && boxes[m];
      if (!b) return;
      const off = (r) => Math.abs(r.left - o.left - b.x) + Math.abs(r.bottom - o.top - b.on[0].y);
      const [r] = all.filter((el) => el.textContent === sec).map((el) => el.getBoundingClientRect()).sort((p, q) => off(p) - off(q));
      if (r) texts.push({ x: r.left - o.left, x2: r.right - o.left, y: r.top - o.top, y2: r.bottom - o.top, m, is: 'section' });
    });
  }

  /* Where line's staff is, in a measure (at a time in it). */
  const staff = (line, m, t = 0) => asOf(boxes[m]?.on[staffOf(line.whole || line, line.v || 0)], t);

  /* The x of a time in a measure. The drawing can be a few notes behind the typing, so places are
     found by their time: between two columns there's room for what isn't drawn yet. */
  function xAt(m, t) {
    const { cols, size, x2 } = boxes[m];
    const k = Math.max(0, cols.findLastIndex(([s]) => s < t + 0.01));
    const [t0, x0] = cols[k], [t1, x1] = cols[k + 1] || [size, x2];
    return Math.abs(t - t0) < 0.01 ? x0 : x0 + (x1 - x0) * (t - t0) / (t1 - t0);
  }

  const yOf = (s, n) => s.y + (s.one || s.top - n) * s.sp / 2;

  /* Sticks don't say how high a note is: it's as high as the one that's there, or the last there was. */
  function heightBy(tune, m, { v, i }) {
    for (let k = m; k >= 0; k--) { const e = evOf(tune.measures[k], v).slice(0, k === m ? i + 1 : undefined).findLast((x) => x.p.length); if (e) return e.p.at(-1).n; }
    return 0;
  }

  /* The place under a point (in the host's own pixels): { v (its line), m, i, n (the line or space; of a drum set, the nearest drum's) }.
     v: the line he's on. That's the one, on a staff with two voices, unless the point is on a note of
     the other's. only: it's never on another. */
  function hit(x, y, tune, v = 0, only = false) {
    const list = staves(tune), mine = staffOf(tune, v);
    let best = null, far = Infinity;
    boxes.forEach((b, m) => {
      if (!b || !tune.measures[m]) return;
      const dx = x < b.x ? b.x - x : x > b.x2 ? x - b.x2 : 0;
      b.on.forEach((s, k) => {
        if (!list[k] || (only && k !== mine)) return;
        const dy = y < s.y - 6 * b.sp ? s.y - 6 * b.sp - y : y > s.y + 10 * b.sp ? y - s.y - 10 * b.sp : 0;
        const d = dy * 3 + dx + Math.abs(y - s.y - 2 * b.sp) / 1000;
        if (d < far) { far = d; best = { m, k }; }
      });
    });
    if (!best || far > 80) return null;
    const { m, k } = best, s = boxes[m].on[k], { v: head, two } = list[k];
    /* The event nearest across, in a line, and how far off it is; and how far the point is from its notes. */
    const nearest = (w) => {
      const ev = evOf(tune.measures[m], w), ts = starts({ ev }), xs = ts.map((t) => Math.abs(xAt(m, t) - x)), i = xs.indexOf(Math.min(...xs)), now = asOf(s, ts[i]);
      return { v: w, i, top: now.top, off: xs[i] < 1.2 * s.sp ? Math.min(...heads(now, ev[i]).map((q) => Math.abs(yOf(now, q.n) - y))) : Infinity };
    };
    let to = nearest(k === mine ? v : head);
    if (two && !only) { const other = nearest(to.v === head ? head + 1 : head); if (other.off < 0.8 * s.sp && other.off < to.off) to = other; }
    const n = s.one ? (!list[k].rhythm && heightBy(tune, m, to)) || to.top - 4 : Math.round(to.top - (y - s.y) / (s.sp / 2));
    return { v: to.v, m, i: to.i, n: s.drums ? drumNear(n, s.drums).n : n };
  }

  /* The place on a tab under a point, or null: { v (its staff's line), m, t (a time in it), s (the string, 1 the top line) }. */
  function tabAt(x, y, tune) {
    const m = boxes.findIndex((b) => b && x >= b.x && x <= b.x2 && b.on.some(({ tab }) => tab && y > tab.y - 0.8 * tab.gap && y < tab.y2 + 0.8 * tab.gap));
    if (m < 0 || !tune.measures[m]) return null;
    const { on, cols } = boxes[m], k = on.findIndex(({ tab }) => tab && y > tab.y - 0.8 * tab.gap && y < tab.y2 + 0.8 * tab.gap), { tab } = on[k];
    const [t] = cols.reduce((a, b) => (Math.abs(b[1] - x) < Math.abs(a[1] - x) ? b : a));
    return { v: staves(tune)[k].v, m, t, s: 1 + Math.max(0, Math.min(Math.round((tab.y2 - tab.y) / tab.gap), Math.round((y - tab.y) / tab.gap))) };
  }

  /* The clefs, keys, time signatures and tempos there are, as texts has the words: { x, x2, y, y2, low (the bottom of its staff, or its own if that's
     lower), sign: true, is, v (its staff's first line), m and t (where it's from) }. One at the end of a measure, or of a line, is the next measure's. */
  function signs(tune) {
    if (signed) return signed;
    const o = host.getBoundingClientRect(), list = staves(tune);
    const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.left - o.left, x2: r.right - o.left, y: r.top - o.top, y2: r.bottom - o.top }; };
    signed = Object.entries({ clef: 'clef', key: 'keysignature', time: 'timesignature', tempo: 'stavetempo' }).flatMap(([is, name]) => [...host.querySelectorAll(`.vf-${name}`)].flatMap((el) => {
      const r = rect(el), x = is === 'tempo' ? r.x + 5 : (r.x + r.x2) / 2, y = (r.y + r.y2) / 2;
      const on = (b, k) => b?.on[k] && (is === 'tempo' ? !k && y < b.on[0].y && y > b.on[0].y - 10 * b.sp : Math.abs(y - b.on[k].y - 2 * b.sp) < 3 * b.sp);
      const k = list.findIndex((_, j) => boxes.some((b) => on(b, j))), m = boxes.findLastIndex((b) => on(b, k) && b.x - b.sp < x);
      if (m < 0 || (is === 'clef' && list[k].struck)) return [];
      const b = boxes[m], to = is !== 'tempo' && x > b.begin - 0.6 * b.sp ? m + 1 : m;
      return tune.measures[to] ? [{ ...r, low: Math.max(r.y2, b.on[k].y + 4 * b.sp), sign: true, is, v: list[k].v, m: to, t: 0 }] : [];
    }));
    for (const { m, t, k, note } of turned) {
      const el = note?.getAttribute('el')?.querySelector('.vf-modifiers'), b = boxes[m];
      if (el && list[k] && !list[k].struck) { const { x } = rect(el), { y } = b.on[k], low = y + 4.3 * b.sp; signed.push({ x, x2: x + 2.2 * b.sp, y: y - 0.3 * b.sp, y2: low, low, sign: true, is: 'clef', v: list[k].v, m, t }); }
    }
    return signed;
  }

  /* What's written under a point; and where something that's written is: the middle of it. */
  const textAt = (x, y, tune) => [...texts, ...signs(tune)].find((w) => x > w.x - 5 && x < w.x2 + 5 && y > w.y - 3 && y < w.y2 + 3);
  const textY = (is, m, t, v) => { const w = texts.find((q) => q.is === is && q.m === m && q.t === t && q.v === v); return w && (w.y + w.y2) / 2; };

  /* From above a staff to below it (and what its notes are called, and its tab), and as far as these pitches go. */
  const tall = (s, p) => [Math.min(s.y - 2.5 * s.sp, ...p.map((x) => yOf(s, x.n) - 1.4 * s.sp)), Math.max(s.y + (s.one ? 3 + s.one / 4 : 6.5) * s.sp, s.line.names + 0.8 * s.sp, s.tab ? s.tab.y2 + s.sp : 0, ...p.map((x) => yOf(s, x.n) + 1.4 * s.sp))];

  /* A place on the page: x, the middle of what's there, and into, where a note written there goes
     (an empty measure's rest is in the middle of it, but its first note is at the beginning). */
  function column(line, { m, i }) {
    const M = line.measures[m], t = M?.ev[i] && starts(M)[i], box = staff(line, m, t);
    if (!box || t === undefined) return null;
    const into = xAt(m, t), [top, bottom] = tall(box, heads(box, M.ev[i]));
    return { x: M.ev[i].full ? box.rest : into, into, top, bottom, sp: box.sp, box };
  }

  /* A time in a measure, all the way down the staves, for the band that goes along as it plays; or only on the first. */
  function moment(tune, { m, at }, first = false) {
    const b = boxes[m], M = tune.measures[m];
    if (!b || !M) return null;
    const here = Array.from({ length: count(tune) }, (_, v) => ({ k: staffOf(tune, v), e: evOf(M, v)[starts({ ev: evOf(M, v) }).indexOf(at)] })).filter(({ k, e }) => e && b.on[k] && !(first && k));
    if (!here.length) return null;
    const reach = (first ? b.on.slice(0, 1) : b.on).map((s, k) => tall(asOf(s, at), here.flatMap((q) => (q.k === k ? heads(asOf(s, at), q.e) : []))));
    return { x: here.every(({ e }) => e.full) ? b.on[here[0].k].rest : xAt(m, at), top: reach[0][0], bottom: reach.at(-1)[1], sp: b.sp };
  }

  /* The lines of music there are: [{ from and to (the first and last measure on it), top and bottom (of all that's on it, and
     the tail of a g) }]. */
  function systems(tune) {
    const out = [];
    boxes.forEach((b, m) => {
      if (!b) return;
      const notes = (k) => Array.from({ length: count(tune) }, (_, v) => v).filter((v) => staffOf(tune, v) === k).flatMap((v) => heights(b.on[k], evOf(tune.measures[m], v))), said = texts.filter((x) => x.m === m), low = b.on.length - 1;
      const top = Math.min(tall(b.on[0], notes(0))[0], ...said.map((x) => x.y)), bottom = Math.max(tall(b.on[low], notes(low))[1], ...said.map((x) => x.y2 + 0.6 * b.sp)), last = out.at(-1);
      if (last?.y === b.on[0].y) Object.assign(last, { to: m, top: Math.min(last.top, top), bottom: Math.max(last.bottom, bottom) }); else out.push({ from: m, to: m, top, bottom, y: b.on[0].y });
    });
    return out;
  }

  /* So much of the way through a measure (0 to 1), whatever's in it, all the way down the staves. */
  function along(m, part) {
    const b = boxes[m];
    return b && { x: b.begin + (b.x2 - b.begin) * part, top: tall(b.on[0], [])[0], bottom: tall(b.on.at(-1), [])[1], sp: b.sp };
  }

  /* A stretch of a line on the page: a box round it on each system, { x, x2, top, bottom }. */
  function around(line, a, b) {
    const out = [];
    const left = (m, i) => {
      const box = boxes[m], s = starts(line.measures[m]);
      if (!i) return m && staff(line, m - 1)?.y === staff(line, m).y ? box.x : Math.max(box.x, box.begin - 1.8 * box.sp);
      const x = xAt(m, s[i]);
      return Math.max(x - 1.8 * box.sp, (x + xAt(m, s[i - 1])) / 2);
    };
    for (let m = a.m; m <= b.m; m++) {
      const box = staff(line, m), M = line.measures[m];
      if (!box || !M) continue;
      const from = m === a.m ? a.i : 0, to = m === b.m ? b.i : M.ev.length - 1;
      const [top, bottom] = tall(box, heights(box, M.ev, from, to));
      const x = left(m, from), x2 = to + 1 < M.ev.length ? left(m, to + 1) : boxes[m].x2, last = out.at(-1);
      if (last?.y === box.y) Object.assign(last, { x2, top: Math.min(last.top, top), bottom: Math.max(last.bottom, bottom) });
      else out.push({ x, x2, top, bottom, y: box.y, sp: box.sp });
    }
    return out;
  }

  /* The bottom of a verse's words under a measure of a line, there or to come. */
  function wordsY(line, m, verse) {
    const { line: { words, low }, sp } = staff(line, m);
    return words[verse] ?? (words.length ? words.at(-1) + 2.5 * sp * (verse + 1 - words.length) : low + 2.5 * sp * verse);
  }

  return { draw, hit, tabAt, textAt, textY, signs, staff, column, moment, along, around, systems, xAt, yOf, wordsY, get took() { return took; }, get boxes() { return boxes; }, get cut() { return tight.size > 0; } };
}
