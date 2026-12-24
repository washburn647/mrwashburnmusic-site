/* Tapping one of the musicians: a card about their instrument, with the Instrument Museum's own
   drawing and words (Kyle's published changes to them too), and a way to its exhibit. */

import { byId } from '../museum/data.js';
import { cleanMuseum } from '../museum/clean.js';

/* What a player is called, and the exhibit it goes with when that isn't its own id. The ones
   with facts here aren't in the museum by that name. */
const ABOUT = {
  sax: { id: 'saxophone' },
  fiddle: {
    id: 'violin', name: 'Fiddle', facts: [
      'A fiddle and a violin are the same instrument. The name goes with the music: fiddlers play folk, bluegrass and dance tunes.',
      'Many fiddle tunes are learned by ear, and passed from one player to the next.',
      'Fiddlers often play two strings at once, so one can ring along under the tune.',
    ],
  },
  cornet: {
    id: 'trumpet', name: 'Cornet', facts: [
      'The cornet is the trumpet’s close cousin. Its tubing is wound more tightly, so it looks shorter.',
      'Its tube widens more gradually than a trumpet’s, which gives it a rounder, mellower sound.',
      'It has the same three valves as a trumpet, and it often carries the tune in older bands and early jazz.',
    ],
  },
  harpsichord: {
    id: 'piano', name: 'Harpsichord', facts: [
      'Press a key and a tiny pick, called a plectrum, plucks the string. A piano hits its strings with hammers.',
      'Pressing a key harder hardly makes it any louder.',
      'It was a favorite keyboard in the time of Bach and Handel, before the piano took over.',
    ],
  },
  pianola: {
    id: 'piano', name: 'Player piano', facts: [
      'This piano plays by itself. A long roll of paper with holes in it tells it which notes to play.',
      'Air passing through each hole sets off the hammer for that note.',
      'Pianists, Scott Joplin among them, made rolls that people could play at home.',
    ],
  },
  harmonica: {
    name: 'Harmonica', facts: [
      'Blow out or breathe in, and little metal reeds inside vibrate.',
      'On most harmonicas, blowing and drawing through the same hole give two different notes.',
      'It fits in a pocket, so it has traveled everywhere with folk and blues players.',
    ],
  },
  singer: {
    name: 'Voice', facts: [
      'A singer’s instrument is the body itself.',
      'Air from the lungs makes the two vocal folds in the throat vibrate, faster for higher notes.',
      'The mouth, tongue and lips shape that sound into words.',
    ],
  },
  conductor: {
    name: 'Conductor', facts: [
      'The conductor makes no sound, but leads everyone who does.',
      'One hand usually shows the beat, often with a stick called a baton.',
      'The other hand can show when to come in, and how loud or soft to play.',
    ],
  },
  gramophone: {
    name: 'Gramophone', facts: [
      'It plays records. A needle rides in the record’s groove and shakes with the sound stored there.',
      'The big horn makes that tiny shaking loud enough to hear.',
      'You wind it up with a crank, so it needs no electricity.',
    ],
  },
};

let kyles = null;
async function museum() {
  if (kyles) return kyles;
  for (const u of ['/api/live/museum.json', '/museum/museum.json']) {
    try {
      const r = await fetch(u);
      const c = r.ok ? cleanMuseum(await r.json()) : '';
      if (c && typeof c !== 'string') return (kyles = c.exhibits || {});
    } catch (e) {}
  }
  return {};
}

export const nameOf = (part) => ABOUT[part]?.name || byId[ABOUT[part]?.id || part]?.name || part;

/* { name, facts, note, id, see }: id is its exhibit's, and see what the exhibit is called. */
export function about(part, changes = {}) {
  const own = ABOUT[part] || {};
  const id = own.id || (byId[part] ? part : '');
  const ex = id && { ...byId[id], ...changes[id] };
  return own.facts ? { name: own.name, facts: own.facts, note: '', id, see: ex?.name || '' }
    : { name: ex.name, facts: ex.facts, note: ex.note || '', id, see: ex.name };
}

let box = null;
const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

export async function openAbout(part) {
  const a = about(part, await museum());
  if (!box) {
    box = make('dialog', 'about');
    box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('.about-x')) box.close(); });
    document.body.append(box);
  }
  const x = make('button', 'about-x', '✕');
  x.type = 'button';
  x.setAttribute('aria-label', 'Close');
  const title = make('h2', '', a.name);
  title.id = 'about-name';
  box.setAttribute('aria-labelledby', title.id);
  const card = make('div', 'about-card');
  card.append(x);
  // The museum's drawing, when it is of this very instrument (a fiddle is a violin).
  if (a.id && (part === 'fiddle' || !ABOUT[part]?.facts)) {
    const pic = make('div', 'about-art');
    const { art } = await import('../museum/art.js');   // big, so only when it's wanted
    pic.innerHTML = art(a.id);   // fixed markup only
    pic.setAttribute('aria-hidden', 'true');
    card.append(pic);
  }
  const list = make('ul');
  for (const t of a.facts) list.append(make('li', '', t));
  card.append(title, list);
  if (a.note) card.append(make('p', 'about-note', a.note));
  if (a.id) {
    const link = make('a', 'about-go', `See the ${a.see.toLowerCase()} in the museum`);
    link.href = `/museum/#${a.id}`;
    link.target = '_blank';   // so the music keeps playing
    link.rel = 'noopener';
    card.append(link);
  }
  box.replaceChildren(card);
  if (!box.open) box.showModal();
  card.scrollTop = 0;
}
