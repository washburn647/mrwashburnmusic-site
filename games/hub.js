/* The games' front page: draws each game's picture on its card, and shows the games Kyle has on
   (options.js) once it knows which they are. */
import { mookie } from '/musician-maker/mookie.js';
import { art } from '/museum/art.js';
import { toyPiano } from './copy-cat/keyboards.js';
import { loadAll } from './options.js';

const list = document.querySelector('.hub-games');
loadAll().then((opts) => {
  for (const li of list.querySelectorAll('[data-game]')) li.hidden = opts[li.dataset.game]?.on === false;
  list.classList.add('ready');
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

/* Trivia: Mookie asks. */
const ask = document.createElement('span');
ask.className = 'hub-ask';
ask.innerHTML = `${mookie().innerHTML.replace('<svg ', '<svg class="hub-ask-cat" ')}<span class="hub-bubble">?</span>`; // fixed markup
pic('trivia').append(ask);
