/* The games' front page: draws each game's picture on its card. */
import { mookie } from '/musician-maker/mookie.js';
import { art } from '/museum/art.js';
import { toyPiano } from './copy-cat/keyboards.js';

const pic = (game) => document.querySelector(`[data-game="${game}"] .hub-pic`);

/* Copy Cat: Mookie, happy, behind his toy piano. */
const cat = mookie('happy').innerHTML.replace('</svg>', `${toyPiano()}</svg>`);
pic('copy-cat').innerHTML = cat.replace('<svg ', '<svg class="hub-cat" '); // fixed markup

/* Music Memory: a trumpet, a card face down, a drum set. */
const cards = document.createElement('span');
cards.className = 'hub-cards';
cards.innerHTML = `<span>${art('trumpet')}</span><span class="back"></span><span>${art('drums')}</span>`; // fixed markup
pic('memory').append(cards);
