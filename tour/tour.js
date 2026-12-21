/* The site tour, one short video per part: it plays straight through, and any part can be
   picked from the list (or linked as /tour/#games). Which parts were watched stays in this
   browser (localStorage); nothing is sent. The clips go through the Worker for byte ranges. */
export const PARTS = [{"id": "welcome", "title": "Welcome", "secs": 18}, {"id": "kid", "title": "Kid or grown-up", "secs": 18}, {"id": "wip", "title": "A work in progress", "secs": 30}, {"id": "home", "title": "The homepage", "secs": 30}, {"id": "email", "title": "Email bulletin", "secs": 22}, {"id": "videos", "title": "Song Videos", "secs": 67}, {"id": "players", "title": "The song players", "secs": 50}, {"id": "museum", "title": "Instrument Museum", "secs": 32}, {"id": "games", "title": "Games", "secs": 19}, {"id": "library", "title": "Music Library", "secs": 14}, {"id": "burner", "title": "Song Burner", "secs": 55}, {"id": "radio", "title": "Radio", "secs": 32}, {"id": "help", "title": "Help", "secs": 23}, {"id": "feedback", "title": "Feedback", "secs": 26}, {"id": "donate", "title": "Donation Station", "secs": 57}, {"id": "bye", "title": "Coming soon", "secs": 61}];

const SEEN = 'tour.seen';
const $ = (id) => document.getElementById(id);
const video = $('video');
const list = $('list');
let seen = new Set();
try { seen = new Set(JSON.parse(localStorage.getItem(SEEN) || '[]')); } catch {}
let at = 0;

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function draw() {
  list.replaceChildren(...PARTS.map((p, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'part' + (i === at ? ' on' : '') + (seen.has(p.id) ? ' seen' : '');
    if (i === at) b.setAttribute('aria-current', 'true');
    b.innerHTML = `<img src="pics/${p.id}.jpg" alt="" loading="lazy" width="160" height="90"><span class="n">${i + 1}</span><span class="name"></span><span class="len">${clock(p.secs)}</span>`;
    b.querySelector('.name').textContent = p.title;
    b.addEventListener('click', () => go(i, true));
    li.append(b);
    return li;
  }));
  $('now-title').textContent = `${at + 1}. ${PARTS[at].title}`;
  const nx = PARTS[at + 1];
  $('next').hidden = !nx;
  if (nx) $('next-title').textContent = nx.title;
}

function go(i, play) {
  at = Math.max(0, Math.min(PARTS.length - 1, i));
  const p = PARTS[at];
  video.src = `clips/${p.id}.mp4`;
  video.poster = `pics/${p.id}.jpg`;
  if (location.hash.slice(1) !== p.id) history.replaceState(null, '', at ? '#' + p.id : location.pathname);
  draw();
  if (play) video.play().catch(() => {});
}

video.addEventListener('ended', () => {
  seen.add(PARTS[at].id);
  try { localStorage.setItem(SEEN, JSON.stringify([...seen])); } catch {}
  if (at + 1 < PARTS.length) go(at + 1, true);
  else draw();
});
$('next').addEventListener('click', () => go(at + 1, true));
addEventListener('hashchange', () => {
  const i = PARTS.findIndex((p) => p.id === location.hash.slice(1));
  if (i >= 0 && i !== at) go(i, true);
});

go(Math.max(0, PARTS.findIndex((p) => p.id === location.hash.slice(1))), false);
