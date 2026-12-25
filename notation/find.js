/* The box that looks for a tune in a list of them (search.js), on both pages. */
import { h } from './parts.js';
import { finder } from './search.js';

const FEW = 8;           // a list no longer than this needs none
let typed = '';          // still there when he comes back from one of them

/** A box to go over a list of records (store.js). show(some, all) puts in what there is to see:
    [{ r, at }], at being where the notes he typed are, if that's what was found; all when it's all of
    them. */
export function finds(list, show) {
  const few = list.length <= FEW, was = document.activeElement?.matches('.find') && document.activeElement.selectionStart;
  let some = [];
  const none = h('p', { role: 'status' }), box = h('input', { type: 'search', class: 'find', value: typed, placeholder: 'Title, words, or so mi la', 'aria-label': 'Find a tune', autocomplete: 'off', autocapitalize: 'off', spellcheck: false,
    oninput: () => { typed = box.value; look(); },
    onkeydown: (e) => {
      if (e.key !== 'Enter') return;
      // On a phone or tablet that's how the keyboard's put away.
      if (matchMedia('(pointer: coarse)').matches) box.blur(); else if (typed.trim() && some.length) location.hash = some[0].r.id;
    } });
  function look() {
    const at = finder(few ? '' : typed), all = few || !typed.trim();
    some = list.map((r) => ({ r, at: at(r.tune) })).filter((x) => x.at);
    none.textContent = some.length || all ? '' : 'No tunes like that';
    show(some, all);
  }
  look();
  // The list can come again (from another device) while he's typing.
  if (typeof was === 'number') queueMicrotask(() => { box.focus(); box.setSelectionRange(was, was); });
  return h('div', { class: 'finds', hidden: few }, box, none);
}
