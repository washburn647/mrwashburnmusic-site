/* The email bulletin sign-up, on the grown-ups' side of the homepage. The email (and a name, if
   given) goes to /api/bulletin/signup, which hands it to Buttondown; Buttondown then emails a
   link to confirm. Nothing is kept in this browser. */
const form = document.getElementById('bulletin-form');
const said = document.getElementById('bulletin-said');
const SAY = {
  ok: 'Check your email to confirm.',
  email: 'That email doesn’t look right.',
  busy: 'Too many tries. Try again in a minute.',
  other: 'That didn’t go through. Try again later.',
};

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(form);
  const email = String(f.get('email') || '').trim();
  said.className = 'bulletin-said';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { said.textContent = SAY.email; said.classList.add('bad'); return; }
  const btn = form.querySelector('button');
  btn.disabled = true;
  let out = 'other';
  try {
    const r = await fetch('/api/bulletin/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, name: String(f.get('name') || '').trim(), website: String(f.get('website') || '') }),
    });
    const j = await r.json().catch(() => ({}));
    out = r.ok && j.ok ? 'ok' : j.error === 'email' ? 'email' : j.error === 'busy' ? 'busy' : 'other';
  } catch { /* offline */ }
  btn.disabled = false;
  said.textContent = SAY[out];
  said.classList.add(out === 'ok' ? 'good' : 'bad');
  if (out === 'ok') form.reset();
});
