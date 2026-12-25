/* The chord shapes over the music (chords.js), the one that's being played lit. A tap on one plays it;
   in the editor it opens the others there are for that chord, and a place to type one. */
import { h, svg } from './parts.js';
import { setUp } from './tab.js';
import { soundCalled } from './sounds.js';
import { drawn, keysOf, pickShape, readShape, shapeOf, ways, withShapes } from './chords.js';
import { strum } from './play.js';

/** { el, fill(size, none): when the tune or how big it's shown has changed (none: nothing to show for now), light(name): that chord (or none),
    pop: the menu that opens from one }. change(fn), in the editor, makes a change to the tune; say(text)
    tells him something. */
export function chordRow(tune, change, say) {
  const pop = h('details', { class: 'ns-menu down' }, h('summary', { hidden: true }), h('div', { class: 'ns-ways' })), el = h('div', { class: 'ns-chords', role: 'group', 'aria-label': 'Chords', hidden: true });
  let was = '', lit = null, opened = null;
  const play = (name, shape) => strum(keysOf(tune.shapes, name, shape), soundCalled(tune.shapes.is));
  const picture = ({ width, height, body }, size, from = 0) => { const s = svg(`0 ${from} ${width} ${height - from}`, body); s.setAttribute('width', width * size); s.setAttribute('height', (height - from) * size); return s; };

  function fill(size = 1, none = false) {
    const on = tune.shapes, names = none ? [] : withShapes(tune), now = names.length ? JSON.stringify([on, names, size]) : '';
    if (now === was) return;
    was = now;
    pop.open = false;
    el.hidden = !names.length;
    el.replaceChildren(...(names.length && setUp(on) ? [h('p', {}, setUp(on))] : []), ...names.map((name) => h('button', { type: 'button', value: name, 'aria-label': `${name}: ${shapeOf(on, name)}`,
      // A press shuts the menu first, so the chord it's open for only shuts it.
      onpointerdown: () => { opened = pop.open ? pop.dataset.for : null; }, onclick: (e) => { play(name); if (change && opened !== name) open(e.currentTarget, name); opened = null; } }, picture(drawn(on, name), size))), pop);
    light(lit);
  }
  function light(name) {
    lit = name;
    for (const b of el.children) if (b.value !== undefined) b.classList.toggle('on', b.value === name);
  }

  /* The other shapes there are for a chord, under it. */
  function open(from, name) {
    const on = tune.shapes, mine = shapeOf(on, name), body = pop.lastChild, pick = (shape) => { change(() => pickShape(tune, name, shape)); play(name); };
    const list = ways(on, name), typed = on.is !== 'piano' && h('input', { 'aria-label': 'Frets, from the lowest string', value: mine, maxLength: 24, autocapitalize: 'off', spellcheck: false,
      onfocus: () => typed.select(), onkeydown: (e) => { if (e.key === 'Enter') typed.blur(); else if (e.key === 'Escape') { typed.value = mine; pop.open = false; } },
      onchange: () => { const shape = readShape(on, typed.value); if (shape) pick(shape); else { typed.value = mine; say(`Type a fret, or x, for each of the ${list[0].split(list[0].includes('-') ? '-' : '').length} strings`); } } });
    body.replaceChildren(...[...new Set([...(list.includes(mine) ? [] : [mine]), ...list])].map((shape) => h('button', { type: 'button', value: shape, 'aria-label': shape, 'aria-pressed': String(shape === mine), onclick: () => pick(shape) }, picture(drawn(on, name, shape), 0.9, 14))), typed);
    pop.dataset.for = name;
    pop.open = true;
    Object.assign(body.style, { top: `${from.offsetTop + from.offsetHeight + 4}px`, left: `${Math.max(8, Math.min(from.offsetLeft, el.clientWidth - body.offsetWidth - 8))}px` });
  }
  return { el, fill, light, pop };
}
