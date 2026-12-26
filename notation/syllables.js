/* The syllables of a word, so words can be typed or pasted as they're written and go under the notes as they're sung:
   Susanna, on three of them. English isn't spelled as it's said, so that's rules, with patterns for where they're wrong
   (syllables-en.js). Most other languages are, and rules will do. Pure. */

const VOWEL = /[aeiouy]/, SURE = /[aeiou]/;                       // y can be either

/* ---- English ----
   First the vowels that are sung, by where each begins; then where the word breaks between one and the next. A pattern is some
   letters (a dot is the word's end) with a number in it: before a vowel that begins a syllable if it's odd, and doesn't if it's even;
   or, for breaks, where one goes. The highest number has the last word. */

let sungOnes = new Map(), breaks = new Map(), known = new Map();
/** Takes the patterns in, as syllables-en.js has them: { words, sung, breaks }. */
export function learn(data) {
  [sungOnes, breaks] = [data.sung, data.breaks].map(read);
  known = new Map(data.words.split(' ').map((x) => { const parts = x.split('-'); let at = 0; return [parts.join(''), parts.slice(0, -1).map((y) => (at += y.length))]; }));
}
let coming = null;
/** Gets them. Till they've come, the rules alone will have to do. */
export const ready = () => (coming ||= import('./syllables-en.js').then((m) => learn(m.default)).catch(() => { coming = null; }));
function read(text) {
  const out = new Map();
  for (const x of text.split(/\s+/).filter(Boolean)) {
    const at = [];
    let k = 0;
    for (const c of x) if (/\d/.test(c)) at.push([k, Number(c)]); else k++;
    out.set(x.replace(/\d/g, ''), at);
  }
  return out;
}
/* The highest number at each letter of a word (or before it), from 0. */
function numbers(w, patterns) {
  const t = `.${w}.`, out = new Uint8Array(t.length + 1);
  for (let a = 0; a < t.length; a++) for (let b = a + 2; b <= Math.min(t.length, a + 12); b++) for (const [k, x] of patterns.get(t.slice(a, b)) || []) if (x > out[a + k]) out[a + k] = x;
  return out.slice(1);
}

/* The l of lit-tle, which is a syllable with no other vowel. */
const little = (w, i) => w[i] === 'l' && i > 0 && !/[aeiouylrw]/.test(w[i - 1]);
/* Whether an e with a consonant before it isn't sung: hope, hopes, hoped, hopeful, but not horses or wanted. */
function quiet(w, i) {
  const pre = w.slice(0, i), rest = w.slice(i + 1), l = little(w, i - 1);
  if (/^[sdr]?$/.test(rest) && l) return false;
  if (rest === 's') return !/([sxz]|[cs]h|[cg])$/.test(pre);
  if (rest === 'd') return !/[td]$/.test(pre);
  return !rest || (!l && /^(ly|ful|fully|less|lessly|ment|ments|ness|some|ty)$/.test(rest));
}
/* Whether two vowels together, the second at j, are sung apart: li-on, glo-ri-ous, vid-e-o, be-ing. */
function apart(w, j) {
  const pre = w.slice(0, j - 1), two = w.slice(j - 1, j + 1), on = w.slice(j);
  if (/^ings?$/.test(on) || /^(ua|uo|eo)$/.test(two)) return true;
  if (/^i[aou]$/.test(two)) return !(/.[ctsgx]$/.test(pre) && !/^(o|a)$/.test(on));      // na-tion, mu-si-cian
  if (two === 'ie') return /^e(r|rs|st|t|ty|nt|nts|nce|nces|ntly)$/.test(on);
  return two === 'ue' && /^e(l|ls|nt|nce|r|st)$/.test(on);
}
/** Where the vowels that are sung begin, by the rules alone. */
export function vowels(w) {
  const on = [...w].map((c, i) => {
    const a = w[i - 1] || '', b = w[i + 1] || '';
    if (c === 'y') return !(SURE.test(b) && (!i || SURE.test(a)));                         // yes, be-yond
    if (c === 'u') return !(a === 'q' || (a === 'g' && SURE.test(b) && i > 1));            // queen, pen-guin
    return SURE.test(c);
  });
  const out = [];
  on.forEach((is, i) => {
    if (!is || (on[i - 1] && !apart(w, i))) return;
    if (w[i] === 'e' && out.length && !on[i - 1] && !(on[i + 1] && !apart(w, i + 1)) && quiet(w, i)) return;
    out.push(i);
  });
  return out;
}

const ONE = /^(ch|sh|th|ph|wh|gu|qu)$/, SHUT = /^(ck|x|dg|tch)$/;           // letters that stay together; and those that end a syllable
const BEGIN = /^([bcfgkp]l|[bcdfgkpt]r|s[cklmnptw]|tw|qu|[ct]h|sh|ph|wh|str|spr|scr|spl|thr|shr|chr|squ|sch|gu)$/;
/** Where a word breaks between a vowel that begins at i and the next one, at b, by the rules alone. */
export function between(w, i, b) {
  let a = i + 1;
  while (a < b && VOWEL.test(w[a]) && !(w[a] === 'y' && SURE.test(w[a + 1]))) a++;
  if (a < b && w[a] === 'y') a++;
  const mid = w.slice(a, b), end = w.slice(b), last = mid.search(/[aeiouy][^aeiouy]*$/);
  if (last >= 0 && !/[gq]u/.test(mid.slice(Math.max(0, last - 1), last + 1))) return a + last + 1;       // some-times
  if (/^ings?$/.test(end)) return little(w, b - 1) ? b - 2 : /([^lsz])\1$/.test(mid) ? b - 1 : b;         // jin-gling, run-ning, sing-ing
  if (mid.length < 2 || ONE.test(mid)) return a;
  if (SHUT.test(mid)) return b;
  if (/^e[sd]?$/.test(end) && little(w, b - 1)) return /ckl$/.test(mid) ? b - 1 : b - 2;                  // lit-tle, tick-le
  let k = 1;
  while (k < mid.length - 1 && !BEGIN.test(mid.slice(k))) k++;
  return a + k;
}
/** Where a word, in small letters from a to z, breaks into syllables. */
export function english(w) {
  if (known.has(w)) return known.get(w);
  const is = numbers(w, sungOnes), rule = new Set(vowels(w)), at = [...w].flatMap((c, i) => (VOWEL.test(c) && (is[i] ? is[i] % 2 : rule.has(i)) ? [i] : [])), high = numbers(w, breaks);
  return at.slice(1).map((b, k) => {
    let best = between(w, at[k], b), top = 0;
    for (let p = at[k] + 1; p <= b; p++) if (high[p] > top) { best = p; top = high[p]; }
    return best;
  });
}

/* ---- Other languages ----
   Sung as they're spelled: a vowel, or two that go together, to a syllable, and a consonant between two goes with the second. */

const OPEN = /[aeiouyáéíóúàèìòùâêîôûãõäöüëïœæåøāēīōū]/;
/* The vowels that go together in each, from the start of what's left of a word. '' is any other. */
const TOGETHER = {
  es: /^([iuü](?![íú])[aeoáéóâêôãõ]([iuy](?![aeiou]))?|[aeoáéó]([iu]|y(?![aeiouáéíóú]))|[iu](?=[íúiu])[iu]|[iuü]é[iu]?)/,
  it: /^([iu](?![ìù])[aeoàèéòó][iu]?|[aeoàèéòó][iu])/,
  la: /^(ae|oe|au|eu(?!s|m))/,
  de: /^(ei|ai|au|eu|äu|ie|aa|ee|oo|ey|ay|ui)/,
  fr: /^(i?eau|œu|oeu|oui|oi[nt]?|oî|oin|ou[iï]?|ieu|ie(?=[nrzl])|ai|aî|au|ay|ei|eu|eû|oy|ui|ue(?=i)|io(?=n)|iè|ié)/,
  '': /^([aeo][iuy](?![aeiouáéíóú])|ou|aa|ee|ii|oo|uu)/,
};
/* The consonants that begin a syllable together: in all of them, and in some. */
const UNITS = '[bcfgkpv]l|[bcdfgkptv]r|ch|ph|th|sh|qu|kh|zh', EVEN = {
  es: 'll|rr|ñ|gu(?=[eiéí])', it: 's[^s]+|gn|gl(?=i)', la: 's[cpt]r?|ct|gn|pt|ps|mn', de: 'sch[lmnrw]?|pf[lr]?|ck|str|spr', fr: 'gn|gu(?=[eiéèê])|[bcfgp]l', '': 'ny|nh|ng(?=w)|[bdghklmnpst]w|[bdghkmnprst]y|ts|dz|sch|hl|dl',
};
const LAST = Object.fromEntries(Object.entries(EVEN).map(([k, x]) => [k, new RegExp(`(${x}|${UNITS}|.)$`)]));
/** Where a word of another language breaks. */
export function spelled(w, lang = '') {
  const at = [];
  for (let i = 0; i < w.length; i++) {
    const c = w[i], a = w[i - 1] || '', b = w[i + 1] || '';
    if (!OPEN.test(c)) continue;
    // A y or an i that's a consonant, and a u that isn't heard.
    if ((c === 'y' && b !== 'y' && OPEN.test(b)) || (c === 'i' && (lang === 'la' || !lang) && /[aeou]/.test(b) && (lang ? !a || /[aeou]/.test(a) : /[aeou]/.test(a)))) continue;
    if (c === 'u' && (a === 'q' || (a === 'g' && /[eiéíèê]/.test(b) && /^(es|fr)$/.test(lang)))) continue;
    let n = TOGETHER[lang].exec(w.slice(i))?.[0].length || 1;
    if (lang === 'it' && !at.length && n === 2 && i + n === w.length && /[iu]/.test(c)) n = 1;      // mi-o, tu-a
    at.push([i, i + n]);
    i += n - 1;
  }
  return at.slice(1).map(([b], k) => { const mid = w.slice(at[k][1], b); return b - (mid ? LAST[lang].exec(mid)[0].length : 0); });
}

/* ---- Which language ---- */

/* Small words that a song's likely to have some of, and that hardly any of the others have. */
const SMALL = {
  en: "the and of is it you my with that for are was what this have your all will on her his they there when where who i'm don't it's little go down up out from we she be not but like if can see come how had at by our their them as an o'er i in to me he do no so one gone got been then said oh hey yes says old day way let us here now never away",
  de: 'der die das und ist ich du er wir ihr nicht ein eine zu mit auf dem den des im am so wie mein dein sein von aus wenn noch nur auch was hat ihn uns dich mich dir mir es sie doch schon da nun ach o in meine meiner meinem meinen meines deine deiner deinem deinen seine seiner unser unsre alle aller sei bei vor kein keine hab hast will wird kann soll lass laß gott herr herz ja nein wo bin gut kommt',
  es: 'el los las un una y que de del en por para con es son mi tu su yo se lo no te me al muy más esta este como cuando donde qué está soy voy ya la le pero sin',
  fr: 'le les un une des et est dans sur avec pour que qui je te tu il elle nous vous ils au aux du ne pas mon ton son ma ta sa mes ses en ce cette si on y où la de se plus tout bien',
  it: 'il lo gli i un una e è che di del della dei nel con per non mi ti ci si sono mia mio tua suo io tu noi da al alla come più quando la le o ma se bella bello ed',
  la: 'et in est non cum ad ex sed qui quae quod te tu me nos nobis vobis noster nostra nostri deus dei deo domine dominus domino sancta sanctus gloria pater filius spiritus kyrie eleison christe christus agnus tuo tui tuus eius pacem omnes laudate ave veni venite adeste adoremus gaudete gaude natus cantate jubilate lux salve regina',
};
const SETS = Object.entries(SMALL).map(([k, x]) => [k, new Set(x.split(' '))]);
/* Letters with something on them that only some of them have. */
const MARKED = { de: /[äöüß]/, es: /[ñ¿¡íóú]/, fr: /[çêëîïôûœ]|è./, it: /[ìò]|è$/ };
/** The language some words are in: one of those above; or, when it's none of them, English, unless as many end as English words hardly ever do ('').
    song: what the rest of the song's in, so that's what they're in too, unless they're clearly from another. */
export function tongue(words, song) {
  const all = [...new Set(words.map((w) => plain(w).toLowerCase()))].filter(Boolean), long = all.filter((w) => w.length > 2);
  const score = SETS.map(([k, set]) => [k, all.reduce((n, w) => n + set.has(w) + (MARKED[k]?.test(w) ? 2 : 0), 0)]), [best, much] = score.reduce((a, b) => (b[1] > a[1] ? b : a));
  if (song !== undefined) return much > 1 && much >= 0.4 * all.length && much >= 2 + (score.find(([k]) => k === song)?.[1] || 0) ? best : song;
  if (much / all.length >= 0.12 && (much > 1 || best === 'en')) return best;
  return long.length && long.filter((w) => /([^aeiou]|[ie])[aou]$|[^aeiou]i$/.test(w)).length / long.length >= 0.5 ? '' : 'en';
}

/* ---- Words as they're written ---- */

const EDGE = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
/** A word without what's round it, and with a plain apostrophe. */
export const plain = (word) => word.replace(EDGE, '').replace(/[’‘ʼ`]/g, "'");
/** The syllables of a word (one with no hyphens) as it's typed, with all that's round it: “Susanna!” is Su, san, na! */
export function syllables(word, lang = 'en') {
  const from = word.search(/[\p{L}\p{N}]/u), core = plain(word.normalize('NFC')).toLowerCase(), said = word.normalize('NFC');
  // Numbers, and letters said one by one, are left as they are.
  if (from < 0 || /\d/.test(core) || !OPEN.test(core)) return [word];
  const drop = /['’]/.test(said[from + core.length] || '') && /[^aeiou]in$|[aeiouy]in$/.test(core);                 // goin', nothin'
  const at = lang === 'en' ? spoken(core + (drop ? 'g' : '')) : apostrophes(core, lang), cuts = at.filter((k) => k < core.length).map((k) => from + k);
  return [0, ...cuts].map((k, j) => said.slice(k, cuts[j]));
}
/* One from another language: l'a-mour. */
function apostrophes(w, lang) {
  const letters = [...w].flatMap((c, i) => (c === "'" ? [] : [i]));
  return spelled(w.replace(/'/g, ''), lang).map((k) => letters[k]);
}
/* An English word with its apostrophes. One's an e that's left out, and what's left of its syllable goes with the next one's vowel (ev-'ry,
   wan-d'ring), or else with the one before (heav'n-ly). What's on the end is a syllable when it can't join what it comes after: did-n't, it-'ll. */
function spoken(w) {
  if (!/'/.test(w)) return english(ascii(w));
  const m = /^(.+?)(n't|'(?:ll|ve|re|d|m|s|t))$/.exec(w);
  if (m && !/'/.test(m[1])) {
    const [, base, end] = m, apart = end === "n't" ? /[^aeiour]$/.test(base) : end === "'s" ? /([sxz]|[cs]h|[csz]e|ge)$/.test(base) && !/arch$/.test(base) : end === "'d" ? /[td]$/.test(base) : /^'(ll|ve|re)$/.test(end) && /[^aeiouyrw]$/.test(base);
    return [...english(base), ...(apart ? [base.length] : [])];
  }
  const ever = /^(.*[aeiouy].*)e'er$/.exec(w);
  if (ever) return [...english(ever[1]), ever[1].length];                                                        // what-e'er
  const low = ascii(w), all = [0, ...english(low.replace(/'/g, 'e')), w.length], off = new Set();
  all.forEach((at, k) => {
    if (/^[aeiou]?'[aeiou]/.test(low.slice(at - 1)) || /^'[aeiou]/.test(low.slice(at - 1))) off.add(k);          // o'er
    else if (k < all.length - 1 && !VOWEL.test(low.slice(at, all[k + 1]).replace(/qu/, 'q'))) off.add(all[k + 2] && VOWEL.test(low[all[k + 1]]) ? k + 1 : k);
  });
  return all.filter((_, k) => k && k < all.length - 1 && !off.has(k));
}
const ascii = (w) => w.replace(/[^a-z']/g, (c) => c.normalize('NFD')[0].replace(/[^a-z]/, 'e'));

/* ---- Words that are sung in more ways than one ----
   With a syllable less than they're written with: ev-ery, flower, glo-rious, wan-dering, fam-ily. */

const LESS = [
  [/[eo]r$/, /^[aeiouy]/],                                  // wan-der-ing, mem-or-y
  [/(^|[^aeiou])[aeiou]$/, /^[rl][aeiouy]/, true],         // mem-o-ry, fam-i-ly, choc-o-late
  [/[^aeiou][iy]$/, /^[aeou]/, true], [/u$/, /^[aeou]/, true], [/^(di|vi)$/, /^[aeo]/],     // glo-ri-ous, In-di-an, u-su-al; di-a-mond
  [/[eo][nlm]$/, /^(ing|er|y|ly)/, true],                          // lis-ten-ing
  [/[vw]$|[ae]v$|[aeio]$/, /^(en|er|el|al|ils?)($|s|'|-)/],         // heav-en, flow-er, jew-el, tri-al
  [/[aeiou]ven$/, /^ly/, false],
];
/** The other ways to sing a word that has these syllables, with one less: [[a syllable, …], …], the likeliest first. */
export function shorter(parts) {
  const low = parts.map((x) => ascii(plain(x).toLowerCase())), out = [];
  for (const [a, b, after] of LESS) for (let k = parts.length - 2; k >= (after ? 1 : 0); k--) if (a.test(low[k]) && b.test(low[k + 1])) out.push([...parts.slice(0, k), parts[k] + parts[k + 1], ...parts.slice(k + 2)]);
  return out.filter((x, k) => out.findIndex((y) => y.join('-') === x.join('-')) === k);
}
