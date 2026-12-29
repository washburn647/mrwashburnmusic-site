/* Who is playing on each recording: the musicians that pop up over the player (stage.js).
   A lineup is up to two rows, { front, back }, each left to right as the audience sees them.
   A musician is an instrument from players.js. "violin+" only comes out where there's room for
   everyone (a wide screen); "violin!" is the soloist, a little bigger. wear: what they have on
   (players.js), bow ties unless it says.

   TRACKS is each recording's own lineup, from who the credit says plays and what the piece is
   scored for (Anitra's Dance is strings and a triangle; the Eroica's scherzo has three horns).
   A recording Kyle adds later is read from its "Played by" (guess), and one that says nothing
   we know gets a gramophone. */

const strings = ['violin', 'violin+', 'violin', 'viola', 'cello', 'bass'];
const orchestra = (...back) => ({
  front: ['violin', 'violin+', 'violin', 'conductor', 'viola', 'cello', 'bass'],
  back,
});
const winds = ['flute', 'oboe', 'clarinet', 'bassoon', 'horn'];

export const LINEUPS = {
  symphony: orchestra(...winds, 'trumpet', 'trombone+', 'timpani'),
  strings: { front: strings },
  quartet: { front: ['violin', 'violin', 'viola', 'cello'] },
  band: {
    front: ['flute', 'clarinet', 'clarinet+', 'conductor', 'sax', 'horn'],
    back: ['trumpet', 'trumpet+', 'trombone', 'tuba', 'snare', 'cymbals+', 'bassdrum'],
    wear: 'band',
  },
  jazz: { front: ['piano', 'clarinet', 'cornet', 'trombone', 'banjo', 'drums'], wear: 'jazz' },
  choir: { front: ['singer', 'singer', 'singer', 'singer'] },
  record: { front: ['gramophone', 'listener'] },
};

const march = LINEUPS.band;
const piano = { front: ['piano'] };
const quartet = LINEUPS.quartet;
const spring = { front: ['harpsichord', 'violin!', 'cello'], back: ['violin', 'violin', 'viola', 'bass'] };

export const TRACKS = {
  'sousa-high-school-cadets': march,
  'sousa-stars-and-stripes-forever': march,
  'sousa-washington-post': march,
  'sousa-liberty-bell': march,
  'sousa-semper-fidelis': march,
  'sousa-el-capitan': march,
  'offenbach-genevieve-galop': march,
  'joplin-maple-leaf-rag-1906': march,

  'bach-goldberg-aria': piano,
  'bach-goldberg-var-1': piano,
  'bach-goldberg-var-5': piano,
  'bach-wtc1-prelude-c-major': piano,
  'bach-wtc1-prelude-c-minor': piano,
  'bach-wtc1-fugue-c-minor': piano,
  'morton-shreveport-stomp-1924': piano,
  'joplin-pleasant-moments': { front: ['pianola', 'listener'] },

  'haydn-lark-quartet-1': quartet,
  'haydn-lark-quartet-2': quartet,
  'haydn-lark-quartet-4': quartet,
  'dvorak-american-quartet-1': quartet,
  'dvorak-american-quartet-3': quartet,
  'dvorak-american-quartet-4': quartet,
  'borodin-nocturne': quartet,

  'bach-brandenburg-3-adagio': { front: ['harpsichord', ...strings] },
  'mozart-eine-kleine-nachtmusik-1': LINEUPS.strings,
  'grieg-peer-gynt-aases-death': LINEUPS.strings,
  'grieg-peer-gynt-anitras-dance': { front: ['triangle', ...strings] },
  'vivaldi-spring-1': spring,
  'vivaldi-spring-3': spring,
  'vivaldi-winter-2': spring,
  'vivaldi-winter-3': spring,

  // The Carnival of the Animals: each movement's own players (its glass harmonica isn't drawn).
  'saint-saens-lions-march': { front: ['piano', 'violin', 'violin', 'viola', 'cello', 'bass', 'piano'] },
  'saint-saens-hens-and-roosters': { front: ['piano', 'clarinet', 'violin', 'violin', 'viola', 'piano'] },
  'saint-saens-kangaroos': { front: ['piano', 'piano'] },
  'saint-saens-aviary': { front: ['piano', 'flute!', 'violin', 'violin', 'viola', 'cello', 'bass', 'piano+'] },
  'saint-saens-fossils': { front: ['piano', 'violin', 'violin+', 'viola', 'cello', 'bass', 'piano'], back: ['clarinet', 'xylophone!'] },
  'saint-saens-finale': { front: ['piano', 'violin', 'violin+', 'viola', 'cello', 'bass', 'piano'], back: ['flute', 'clarinet', 'xylophone'] },
  'saint-saens-tortues': { front: ['piano', 'violin', 'violin', 'viola', 'cello', 'bass'] },
  'saint-saens-elephant': { front: ['bass', 'piano'] },
  'saint-saens-aquarium': { front: ['piano', 'flute', 'violin', 'violin', 'viola', 'cello', 'piano+'] },
  'chaminade-concertino': { front: ['flute!', 'piano'] },
  // Paul Whiteman's big jazz orchestra, with Gershwin at the piano.
  'gershwin-rhapsody-1924': { front: ['piano!', 'violin', 'violin+', 'sax', 'sax+', 'banjo'], back: ['clarinet', 'horn+', 'trumpet', 'trombone', 'tuba', 'drums'], wear: 'jazz' },
  'saint-saens-swan-kindler-1916': { front: ['cello', 'piano'] },
  'dvorak-songs-my-mother-kreisler-1916': { front: ['violin', 'piano'] },
  'arkansaw-traveler-gilliland-robertson-1922': { front: ['fiddle', 'fiddle'] },
  'wpa-mazurka-harmonica': { front: ['harmonica'] },
  'oliver-chattanooga-stomp-1923': { front: ['piano', 'clarinet', 'cornet', 'cornet', 'trombone', 'banjo', 'drums'], wear: 'jazz' },
  'wolverines-riverboat-shuffle-1924': { front: ['piano', 'clarinet', 'cornet', 'sax', 'tuba', 'banjo', 'drums'], wear: 'jazz' },

  'grieg-peer-gynt-morning': orchestra(...winds, 'trumpet+', 'timpani'),
  'grieg-hall-of-the-mountain-king': orchestra('flute', 'oboe+', 'clarinet+', 'bassoon', 'horn', 'trombone', 'tuba', 'timpani', 'cymbals+'),
  'beethoven-symphony-5-4': orchestra('flute', 'oboe', 'clarinet+', 'bassoon', 'horn', 'trumpet', 'trombone', 'timpani'),
  'beethoven-egmont-overture': orchestra(...winds, 'horn+', 'trumpet', 'timpani'),
  'beethoven-eroica-3-scherzo': orchestra('flute', 'oboe', 'clarinet+', 'horn', 'horn', 'horn', 'trumpet+', 'timpani'),
  'smetana-vltava': orchestra('harp', 'flute', 'flute', 'clarinet+', 'bassoon+', 'horn', 'trumpet+', 'tuba', 'timpani'),
  'mendelssohn-hebrides': orchestra(...winds, 'trumpet+', 'timpani'),
  'mendelssohn-italian-1': orchestra('flute', 'oboe+', 'clarinet', 'bassoon', 'horn', 'trumpet', 'timpani'),
  'mendelssohn-scottish-2': orchestra(...winds, 'horn+', 'trumpet+', 'timpani'),
  'beethoven-coriolan-overture': orchestra(...winds, 'trumpet+', 'timpani'),
  'mendelssohn-italian-4-saltarello': orchestra('flute', 'flute', 'oboe+', 'clarinet', 'bassoon', 'horn', 'trumpet+', 'timpani'),
  'mozart-magic-flute-overture': orchestra('flute', 'oboe', 'clarinet+', 'bassoon', 'horn+', 'trumpet', 'trombone', 'timpani'),
  'mozart-marriage-of-figaro-overture': orchestra(...winds, 'trumpet+', 'timpani'),
  'mozart-symphony-40-1': orchestra(...winds),
  'borodin-steppes-of-central-asia': orchestra(...winds, 'trumpet+', 'trombone+', 'timpani'),
  'rimsky-korsakov-russian-easter-overture': orchestra('harp', 'flute', 'clarinet+', 'horn+', 'trumpet', 'trombone', 'tuba', 'timpani', 'cymbals+'),
  'brahms-symphony-3-3': orchestra(...winds, 'horn+'),
  'brahms-symphony-4-3': orchestra('flute', 'oboe+', 'clarinet', 'bassoon', 'horn', 'trumpet', 'timpani', 'triangle'),
  'tchaikovsky-symphony-6-2-five-four': orchestra(...winds, 'trumpet+', 'trombone+', 'timpani'),
  'tchaikovsky-symphony-6-3-march': orchestra('flute', 'clarinet', 'bassoon+', 'horn+', 'trumpet', 'trombone', 'tuba', 'timpani', 'cymbals'),
};

/* Slow, singing pieces: the tracker counts their quick beats, so the musicians go with every
   other one, and gently. */
const GENTLE = new Set([
  'bach-goldberg-aria', 'bach-brandenburg-3-adagio', 'vivaldi-winter-2', 'saint-saens-aquarium', 'saint-saens-swan-kindler-1916',
  'grieg-peer-gynt-morning', 'grieg-peer-gynt-aases-death', 'borodin-steppes-of-central-asia', 'borodin-nocturne',
  'haydn-lark-quartet-2', 'dvorak-songs-my-mother-kreisler-1916', 'bach-wtc1-prelude-c-major',
]);
export const gentle = (track) => GENTLE.has(track?.id);

/* The instruments a credit can name, in the order they'd stand. */
const NAMED = [
  [/\b(voice|vocals?|singer|soprano|alto|tenor|baritone|mezzo)\b(?! sax)/i, 'singer'],
  [/\bharpsichord\b/i, 'harpsichord'],
  [/\bfiddles\b/i, 'fiddle', 'fiddle'], [/\bfiddle\b/i, 'fiddle'],
  [/\bviolins\b/i, 'violin', 'violin'], [/\bviolin\b/i, 'violin'],
  [/\bviola\b/i, 'viola'], [/\b(violon)?cello\b/i, 'cello'], [/\b(double |string )bass\b/i, 'bass'],
  [/\b(flute|piccolo|recorder)\b/i, 'flute'], [/\boboe\b/i, 'oboe'], [/\bclarinet\b/i, 'clarinet'], [/\bbassoon\b/i, 'bassoon'],
  [/\bsax(ophone)?\b/i, 'sax'], [/\bhorn\b/i, 'horn'], [/\btrumpet\b/i, 'trumpet'], [/\bcornet\b/i, 'cornet'],
  [/\btrombone\b/i, 'trombone'], [/\btuba\b/i, 'tuba'],
  [/\bharmonica\b/i, 'harmonica'], [/\bbanjo\b/i, 'banjo'], [/\b(guitar|lute|ukulele)\b/i, 'guitar'], [/\bharp\b/i, 'harp'],
  [/\b(piano|fortepiano|pianist)\b/i, 'piano'],
  [/\bxylophone\b/i, 'xylophone'],
  [/\b(drums?|percussion)\b/i, 'drums'],
];

/* A lineup from who the credit says plays. Groups first: "United States Marine Band",
   "Someone, piano, with the Berlin Philharmonic" (a soloist in front of an orchestra). */
export function guess(track) {
  const by = String(track?.by || '');
  const all = `${by} ${track?.title || ''}`;
  if (/piano roll|player piano|pianola/i.test(by)) return { front: ['pianola', 'listener'] };
  const solo = NAMED.filter(([re]) => re.test(by)).flatMap(([, ...who]) => who);
  if (/string quartet/i.test(by)) return { front: [...LINEUPS.quartet.front, ...solo] };
  if (/jazz|ragtime|dixieland|hot (five|seven)|stompers/i.test(by) && !solo.length) return LINEUPS.jazz;
  if (/string orchestra|strings\b|chamber (orchestra|players)/i.test(by)) return solo.length ? { front: solo.map((s) => `${s}!`), back: LINEUPS.strings.front } : LINEUPS.strings;
  if (/orchestra|philharmon|symphon|sinfoni/i.test(by)) {
    if (!solo.length) return LINEUPS.symphony;
    return { front: ['violin', 'violin+', ...solo.map((s) => `${s}!`), 'conductor', 'cello', 'bass+'], back: LINEUPS.symphony.back };
  }
  if (/choir|chorus|chorale|singers/i.test(by)) return { front: [...LINEUPS.choir.front, ...solo.filter((s) => s !== 'singer')] };
  if (solo.length) return { front: solo };
  if (/\bquartet\b/i.test(all)) return LINEUPS.quartet;
  if (/\bband\b/i.test(by)) return LINEUPS.band;
  return LINEUPS.record;
}

export const lineupFor = (track) => (Object.hasOwn(TRACKS, track.id) ? TRACKS[track.id] : guess(track));

/* The musicians of a row that come out: everyone where there's room, else without the extras. */
export function row(list = [], roomy = true) {
  return list.filter((s) => roomy || !s.endsWith('+')).map((s) => ({ part: s.replace(/[+!]$/, ''), solo: s.endsWith('!') }));
}
