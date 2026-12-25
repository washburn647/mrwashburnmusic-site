/* The games' front page, in two sections (Musical, Just for Fun): draws each game's picture on its
   card, and shows the games Kyle has on (options.js) once it knows which they are: one coming soon
   has its card, but no way in. A section with no games on isn't there, nor is the way to High
   Scores (high-scores/) when no game has its leaderboards on. */
import { mookie } from '/musician-maker/mookie.js';
import { art } from '/museum/art.js';
import { toyPiano } from './copy-cat/keyboards.js';
import { SPEAKER } from './name-that-tune/speaker.js';
import { GAMES, boardsOff, loadAll } from './options.js';
import * as sea from './fish-finder/cast.js';
import { use, g } from './cat-on-a-wire/draw.js';
import * as fresh from '/assets/fresh/fresh.js';

loadAll().then((opts) => {
  for (const li of document.querySelectorAll('.hub-games [data-game]')) {
    const o = opts[li.dataset.game];
    li.hidden = o?.on === false;
    if (!o?.soon) { if (!li.hidden) fresh.ready.then(() => fresh.tag(li, `game:${li.dataset.game}`)); continue; }
    li.classList.add('soon');
    li.querySelector('.hub-link').removeAttribute('href');
    const tag = document.createElement('span');
    tag.className = 'hub-soon';
    tag.textContent = 'Coming soon';
    li.append(tag);
  }
  for (const sec of document.querySelectorAll('.hub-section')) {
    sec.hidden = !sec.querySelector('.hub-game:not([hidden])');
    sec.querySelector('.hub-games').classList.add('ready');
  }
  const withBoards = GAMES.filter((g) => g.fields.some((f) => f.key === 'board'));
  document.querySelector('.hub-scores').hidden = boardsOff(opts).length === withBoards.length;
});

const pic = (game) => document.querySelector(`[data-game="${game}"] .hub-pic`);

/* Copy Cat: Mookie, happy, behind his toy piano. */
const cat = mookie('happy').innerHTML.replace('</svg>', `${toyPiano()}</svg>`);
pic('copy-cat').innerHTML = cat.replace('<svg ', '<svg class="hub-cat" '); // fixed markup

/* Music Memory: a trumpet, a card face down, a drum set. */
const cards = document.createElement('span');
cards.className = 'hub-cards';
cards.innerHTML = `<span>${art('trumpet')}</span><span class="back"></span><span>${art('drums')}</span>`; // fixed markup
pic('memory').append(cards);

/* Word Search: a few letters with HARP found, and a harp. */
const C = 46;
const ROWS = ['KEZAT', 'HARPO', 'LUSNB', 'WITFE'];
const letters = ROWS.flatMap((row, r) => [...row].map((ch, c) => `<text x="${c * C + C / 2}" y="${r * C + C / 2}"${r === 1 && c < 4 ? ' class="on"' : ''}>${ch}</text>`)).join('');
const search = document.createElement('span');
search.className = 'hub-search';
search.innerHTML = `<svg class="hub-grid" viewBox="0 0 ${5 * C} ${4 * C}"><rect class="hub-found" x="3" y="${C + 4}" width="${4 * C - 6}" height="${C - 8}" rx="${(C - 8) / 2}"/>${letters}</svg><span class="hub-harp">${art('harp')}</span>`; // fixed markup
pic('word-search').append(search);

/* Guess the Word: the band, and a word with two letters still to find. */
const tiles = [...'MUS_C'].map((ch, k) => `<g transform="translate(${k * 52} 0)"><rect class="${ch === '_' ? 'blank' : 'tile'}" x="2" width="46" height="58" rx="10"/><rect class="${ch === '_' ? 'blank-edge' : 'edge'}" x="2" y="52" width="46" height="6" rx="3"/>${ch === '_' ? '' : `<text x="25" y="29">${ch}</text>`}</g>`).join('');
const guess = document.createElement('span');
guess.className = 'hub-guess';
guess.innerHTML = `<span class="hub-band">${['guitar', 'drums', 'trumpet'].map((id) => `<span>${art(id)}</span>`).join('')}</span><svg class="hub-slots" viewBox="0 0 258 58">${tiles}</svg>`; // fixed markup
pic('guess').append(guess);

/* Cat on a Wire: Mookie on the wires, and birds for notes: one on a line, one in a space. */
const bird = (x, y, color) => `<g transform="translate(${x} ${y}) scale(1.2)"><path d="M14 -7L42 -15L37 -3L42 4L30 10L14 8Z" fill="color-mix(in srgb, ${color} 72%, #000)"/>`
  + `<path d="M-17 -9L-36 -2L-17 5Z" fill="#F58A1F"/><ellipse rx="24" ry="20" fill="${color}"/><ellipse cx="-5" cy="10" rx="14" ry="8" fill="#FFF3D6"/>`
  + `<ellipse cx="11" cy="3" rx="12" ry="8" fill="color-mix(in srgb, ${color} 72%, #000)" transform="rotate(14 11 3)"/><circle cx="-12" cy="-8" r="5.5" fill="#fff"/><circle cx="-13" cy="-8" r="3.4" fill="#1A1512"/></g>`;
const wires = document.createElement('span');
wires.className = 'hub-wires';
wires.innerHTML = `<svg viewBox="0 0 400 300"><path class="hub-pole" d="M356 34V300M322 84H390M322 246H390"/><path class="hub-wire" d="M0 85H400M0 125H400M0 165H400M0 205H400M0 245H400"/>`
  + `${bird(222, 125, '#EE4B3E')}${bird(294, 185, '#FFC02E')}<path class="hub-wire" d="M192 125H252"/></svg>${mookie().innerHTML.replace('<svg ', '<svg class="hub-wire-cat" ')}`; // fixed markup
pic('cat-on-a-wire').append(wires);

/* Fish Finder: Mookie in his submarine, and a fish he's found, drawn as the game draws them. */
const dive = document.createElement('canvas');
dive.className = 'hub-dive';
dive.width = 800;
dive.height = 600;
const was = use(dive.getContext('2d'));
g.scale(2, 2);
g.save();
g.translate(168, 186);
g.rotate(-0.1);
g.scale(1.15, 1.15);
sea.sub({ t: 0.4, mood: '', look: -0.5, spin: 0.3, sing: 0 });
g.restore();
g.translate(338, 84);
sea.fish('round', 0.4, 0, 0);
use(was);
pic('fish-finder').append(dive);

/* Trivia: Mookie asks. */
const ask = document.createElement('span');
ask.className = 'hub-ask';
ask.innerHTML = `${mookie().innerHTML.replace('<svg ', '<svg class="hub-ask-cat" ')}<span class="hub-bubble">?</span>`; // fixed markup
pic('trivia').append(ask);

/* Name That Tune: a song playing, and three to choose from. */
const tune = document.createElement('span');
tune.className = 'hub-tune';
tune.innerHTML = `<span class="hub-tune-top">${SPEAKER}<span class="hub-waves"><i>♪</i><i>♫</i><i>♪</i></span></span><span class="hub-picks">${['🐑', '⭐', '🚣'].map((p, k) => `<span${k === 1 ? ' class="on"' : ''}>${p}</span>`).join('')}</span>`; // fixed markup
pic('name-that-tune').append(tune);

/* Conductor: Mookie with his baton up. */
const BATON = '<g class="hub-baton"><path d="M161 66 L193 14" stroke="#2F4A3A" stroke-width="6" stroke-linecap="round"/><path d="M161 66 L193 14" stroke="#fff" stroke-width="3" stroke-linecap="round"/><ellipse cx="160" cy="68" rx="6" ry="8" transform="rotate(32 160 68)" fill="#C98B4B"/></g>';
const lead = document.createElement('span');
lead.className = 'hub-lead';
lead.innerHTML = `${mookie('happy').innerHTML.replace('</svg>', `${BATON}</svg>`).replace('<svg ', '<svg class="hub-lead-cat" ')}<i>♪</i><i>♫</i><i>♪</i>`; // fixed markup
pic('conductor').append(lead);
