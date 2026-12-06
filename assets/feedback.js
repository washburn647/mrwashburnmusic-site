/* Page feedback: a small button in a corner of the page. It opens a box for a message and, if
   they like, a name, sent with the page's path to /api/feedback (feedbackPost in
   worker/index.js). Kyle reads it in the studio (/studio/feedback/). Nothing else is kept or sent.
     <script src="/assets/feedback.js" defer></script>
   data-at="bottom-left" (or top-left, top-right) moves it from the bottom right, off a page's
   own buttons. data-when="<selector>" shows it only while the page has something that matches
   (a game's title screen, say, not while it is played). It sits in a shadow root, so the page's styles and its don't mix. */
(() => {
  const at = (document.currentScript?.dataset.at || 'bottom-right').split('-');
  const when = document.currentScript?.dataset.when || '';
  const [y, x] = [at[0] === 'top' ? 'top' : 'bottom', at[1] === 'left' ? 'left' : 'right'];
  const MAX = 2000;

  const css = `
:host{all:initial}
:host([hidden]){display:none}
*{box-sizing:border-box;font-family:"Fredoka",system-ui,sans-serif}
.fb-open{position:fixed;${y}:max(12px,env(safe-area-inset-${y}));${x}:max(12px,env(safe-area-inset-${x}));z-index:2147481000;
  width:40px;height:40px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.92);color:#2F4A3A;cursor:pointer;
  display:grid;place-items:center;box-shadow:0 2px 0 rgba(0,0,0,.18),0 0 0 1px rgba(47,74,58,.12);opacity:.85;transition:opacity .15s,transform .15s}
.fb-open:hover,.fb-open:focus-visible{opacity:1;transform:translateY(-1px);outline:none;box-shadow:0 2px 0 rgba(0,0,0,.18),0 0 0 2px #2F4A3A}
.fb-open svg{width:22px;height:22px}
.fb-box{position:fixed;${y}:calc(max(12px,env(safe-area-inset-${y})) + 50px);${x}:max(12px,env(safe-area-inset-${x}));z-index:2147481001;
  width:min(320px,calc(100vw - 24px));padding:38px 12px 12px;border-radius:18px;background:#fff;color:#2F4A3A;
  box-shadow:0 10px 30px rgba(0,0,0,.22),0 0 0 1px rgba(47,74,58,.1);display:grid;gap:8px}
.fb-form{display:grid;gap:8px}
.fb-box[hidden],.fb-form[hidden],.fb-thanks[hidden]{display:none}
textarea,input{width:100%;border:0;border-radius:10px;background:#F6F1E4;color:inherit;font-size:16px;padding:9px 11px}
textarea{min-height:110px;resize:vertical;line-height:1.4}
textarea:focus,input:focus{outline:2px solid #2F4A3A}
.fb-row{display:flex;align-items:center;gap:8px}
.fb-note{flex:1;font-size:14px;color:#5B6B5F}
.fb-send,.fb-x{border:0;border-radius:10px;font-size:16px;cursor:pointer}
.fb-send{padding:8px 16px;background:#2F4A3A;color:#F6F1E4}
.fb-send:disabled{opacity:.5;cursor:default}
.fb-send:focus-visible,.fb-x:focus-visible{outline:2px solid #2F4A3A;outline-offset:2px}
.fb-x{position:absolute;top:6px;right:8px;width:28px;height:28px;padding:0;background:transparent;color:#8A968C;font-size:20px;line-height:1}
.fb-x:hover{color:#2F4A3A}
.fb-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
.fb-thanks{margin:18px 0;text-align:center;font-size:18px}
@media print{.fb-open,.fb-box{display:none}}`;

  const el = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k in e) e[k] = v;
      else e.setAttribute(k, v);
    }
    e.append(...kids);
    return e;
  };

  function add() {
    const host = el('div', { id: 'mwm-feedback' });
    const root = host.attachShadow({ mode: 'open' });
    const icon = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12.5a7.5 7.5 0 0 1-11 6.6L4 20l1-4.2A7.5 7.5 0 1 1 20 12.5z"/><path d="M8.5 11h.01M12.5 11h.01M16.5 11h.01" stroke-width="2.6"/></svg>', 'image/svg+xml').documentElement;
    const open = el('button', { class: 'fb-open', type: 'button', title: 'Feedback', 'aria-label': 'Feedback', 'aria-expanded': 'false', 'aria-controls': 'fb-box' }, icon);
    const msg = el('textarea', { maxLength: MAX, placeholder: 'Your feedback', 'aria-label': 'Your feedback', required: true });
    const name = el('input', { type: 'text', maxLength: 80, placeholder: 'Your name (optional)', 'aria-label': 'Your name (optional)', autocomplete: 'off' });
    const hp = el('input', { class: 'fb-hp', type: 'text', name: 'website', tabIndex: -1, autocomplete: 'off', 'aria-hidden': 'true' });
    const note = el('span', { class: 'fb-note', role: 'status' });
    const send = el('button', { class: 'fb-send', type: 'submit' }, 'Send');
    const form = el('form', { class: 'fb-form', onsubmit: submit }, msg, name, hp, el('div', { class: 'fb-row' }, note, send));
    const thanks = el('p', { class: 'fb-thanks', hidden: true }, 'Thank you!');
    const box = el('div', { class: 'fb-box', id: 'fb-box', role: 'dialog', 'aria-label': 'Feedback', hidden: true },
      el('button', { class: 'fb-x', type: 'button', 'aria-label': 'Close', onclick: () => toggle(false) }, '×'), form, thanks);
    root.append(el('style', {}, css), open, box);
    document.body.append(host);
    if (when) {
      let queued = false;
      const check = () => {
        queued = false;
        const on = !!document.querySelector(when);
        if (host.hidden === on) host.hidden = !on;
        if (!on && !box.hidden) toggle(false);
      };
      new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(check); } })
        .observe(document.body, { childList: true, subtree: true });
      check();
    }

    let timer = 0;
    function toggle(on) {
      clearTimeout(timer);
      box.hidden = !on;
      open.setAttribute('aria-expanded', String(on));
      if (on) {
        form.hidden = false;
        thanks.hidden = true;
        msg.focus();
      } else if (root.activeElement) open.focus();
    }
    open.addEventListener('click', () => toggle(box.hidden));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) toggle(false); });
    document.addEventListener('pointerdown', (e) => { if (!box.hidden && !e.composedPath().includes(host)) toggle(false); });

    async function submit(e) {
      e.preventDefault();
      if (!msg.value.trim()) { msg.focus(); return; }
      send.disabled = true;
      note.textContent = '';
      try {
        const r = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ page: location.pathname, message: msg.value, name: name.value, website: hp.value }) });
        if (!r.ok) throw new Error(String(r.status));
        msg.value = '';
        form.hidden = true;
        thanks.hidden = false;
        timer = setTimeout(() => toggle(false), 2200);
      } catch (err) {
        note.textContent = 'Couldn’t send. Try again later.';
      }
      send.disabled = false;
      if (!box.hidden && !form.hidden) msg.focus();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
})();
