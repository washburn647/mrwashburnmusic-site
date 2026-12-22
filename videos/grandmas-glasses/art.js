/* Grandma's Glasses: the drawings. The living room, Grandma, Grandpa and the cat (all in one
   1000 x 562.5 picture), the glasses, the hats and the buttons' icons. folks.js moves them. */
(function () {
  const INK = '#3a2a3f';
  const ln = (w = 4) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

  // ---- glasses, centred on 0,0 at their middle size: Grandma's round, Grandpa's square and wide
  function glasses(who, frame, w = 5, bare = false) {
    const f = frame || (who === 'p' ? '#2f5d9b' : '#d6336c');
    const lens = bare ? 'fill="none"' : 'fill="#eafaff" fill-opacity=".5"';
    const shine = 'fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9"';
    if (who === 'p') {
      return `<g fill="none" stroke="${INK}" stroke-width="${w + 4}" stroke-linejoin="round" stroke-linecap="round"><rect x="-47" y="-17" width="39" height="35" rx="8"/><rect x="8" y="-17" width="39" height="35" rx="8"/><path d="M-8 -5Q0 -10 8 -5M-47 -6l-8 -3M47 -6l8 -3"/></g>`
        + `<g ${lens} stroke="${f}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"><rect x="-47" y="-17" width="39" height="35" rx="8"/><rect x="8" y="-17" width="39" height="35" rx="8"/><path fill="none" d="M-8 -5Q0 -10 8 -5M-47 -6l-8 -3M47 -6l8 -3"/></g><path ${shine} d="M-39 -2l8 -8M16 -2l8 -8"/>`;
    }
    return `<g fill="none" stroke="${INK}" stroke-width="${w + 4}" stroke-linecap="round"><circle cx="-23" r="18"/><circle cx="23" r="18"/><path d="M-5 -3Q0 -8 5 -3M-41 -3l-8 -4M41 -3l8 -4"/></g>`
      + `<g ${lens} stroke="${f}" stroke-width="${w}" stroke-linecap="round"><circle cx="-23" r="18"/><circle cx="23" r="18"/><path fill="none" d="M-5 -3Q0 -8 5 -3M-41 -3l-8 -4M41 -3l8 -4"/></g><path ${shine} d="M-33 -3a11 11 0 0 1 7 -8M13 -3a11 11 0 0 1 7 -8"/>`;
  }

  // just the lenses, to go behind the eyes (with a bare frame over them)
  const lenses = (who) => (who === 'p' ? '<g fill="#eefbff"><rect x="-47" y="-17" width="39" height="35" rx="8"/><rect x="8" y="-17" width="39" height="35" rx="8"/></g>' : '<g fill="#eefbff"><circle cx="-23" r="18"/><circle cx="23" r="18"/></g>');

  // ---- hats, sitting on 0,0 (the top of the head) at their middle size
  const hat = {
    g: `<path d="M-40 -4C-38 -50 38 -50 40 -4Z" fill="#b48be0" ${ln()}/><path d="M-41 -8C-20 2 20 2 41 -8L40 4C20 12 -20 12 -40 4Z" fill="#7a4fb5" ${ln(3)}/><ellipse cx="0" cy="4" rx="72" ry="12" fill="#b48be0" ${ln()}/><path d="M-40 1C-20 9 20 9 40 1L41 -8C20 2 -20 2 -41 -8Z" fill="#7a4fb5" ${ln(3)}/>`
      + `<g transform="translate(30 -8)"><g fill="#ff8fab" ${ln(2.5)}><circle cx="-8" cy="-3" r="7"/><circle cx="8" cy="-3" r="7"/><circle cx="-5" cy="7" r="7"/><circle cx="5" cy="7" r="7"/><circle cx="0" cy="-10" r="7"/></g><circle r="5.5" fill="#ffd54a" ${ln(2)}/></g>`,
    p: `<path d="M-33 0L-37 -92Q0 -102 37 -92L33 0Z" fill="#4a4466" ${ln()}/><ellipse cx="0" cy="-92" rx="37" ry="7" fill="#5d5680" ${ln(3)}/><path d="M-34 -26Q0 -16 34 -26L33 -4Q0 6 -33 -4Z" fill="#e2574c" ${ln(3)}/><path d="M-25 -78L-23 -38" stroke="#7d75a5" stroke-width="6" stroke-linecap="round"/><ellipse cx="0" cy="2" rx="58" ry="10" fill="#4a4466" ${ln()}/><path d="M-33 -3Q0 7 33 -3" fill="none" stroke="#e2574c" stroke-width="6"/>`,
  };

  // ---- the armchairs, behind and in front of whoever sits there
  const chair = (c, d, dots) => ({
    back: `<path d="M-108 480V262C-108 214 -72 196 0 196S108 214 108 262V480Z" fill="${c}" ${ln(5)}/><path d="M-78 420V272C-78 238 -50 226 0 226S78 238 78 272V420Z" fill="${d}" opacity=".55"/>${dots}`,
    front: `<path d="M-84 424H84V482H-84Z" fill="${c}" ${ln(5)}/><path d="M-76 408Q0 396 76 408Q88 410 86 428Q86 440 74 440H-74Q-86 440 -86 428Q-88 410 -76 408Z" fill="${d}" ${ln(4)}/>`,
    arms: [-1, 1].map((s) => `<g transform="scale(${s} 1)"><path d="M84 366Q84 344 106 344T128 366V492H84Z" fill="${c}" ${ln(5)}/><circle cx="106" cy="366" r="11" fill="${d}" ${ln(3)}/><path d="M90 492h32l-4 18h-24Z" fill="#8a5a3a" ${ln(4)}/></g>`).join(''),
  });
  const flower = (x, y) => `<g transform="translate(${x} ${y})" fill="#fff" opacity=".75"><circle cx="0" cy="-6" r="5"/><circle cx="6" cy="0" r="5"/><circle cx="0" cy="6" r="5"/><circle cx="-6" cy="0" r="5"/><circle r="3.5" fill="#ffd54a"/></g>`;
  const CH = {
    g: chair('#f08ba0', '#f7b2bf', [[-92, 262], [92, 262], [-93, 320], [93, 320], [-50, 214], [50, 214]].map((p) => flower(...p)).join('')),
    p: chair('#6f9a5b', '#94bb7c', '<g stroke="#dfe8b4" stroke-width="3" opacity=".65"><path d="M-94 232V344M94 232V344M-106 290H-80M80 290H106M-60 206V226M60 206V226"/></g>'),
  };

  // ---- the two of them, sitting (0 across is their middle; folks.js draws the arms)
  const eye = (x) => `<g class="eye" data-x="${x}"><ellipse rx="8.5" ry="10" fill="#fff" ${ln(3)}/><g class="pupil"><circle r="5" fill="${INK}"/><circle cx="1.8" cy="-2" r="1.7" fill="#fff"/></g><g class="lid"><ellipse rx="10" ry="11.5" class="skin"/><path d="M-9 1Q0 8 9 1" fill="none" ${ln(3.4)}/></g></g>`;
  const legs = (c, slip) => [-1, 1].map((s) => `<g transform="scale(${s} 1)"><path d="M14 436H46V496H18Z" fill="${c}" ${ln(4)}/><path d="M12 510Q10 490 30 490T56 510Z" fill="${slip}" ${ln(4)}/></g>`).join('');
  const people = {
    g: {
      skin: '#f6cda8', sleeve: '#4fa3a5',
      body: `${legs('#f6cda8', '#d6336c')}<path d="M-52 440C-66 380 -62 306 -34 292Q0 280 34 292C62 306 66 380 52 440Z" fill="#4fa3a5" ${ln()}/><path d="M-60 442C-62 408 -40 396 0 396S62 408 60 442Q0 458 -60 442Z" fill="#8659b8" ${ln()}/><path d="M-30 296Q0 330 30 296Q0 286 -30 296Z" fill="#fff6e6" ${ln(3)}/><g fill="#fff" ${ln(2)}><circle cx="-24" cy="304" r="5"/><circle cx="-13" cy="311" r="5"/><circle cx="0" cy="314" r="5"/><circle cx="13" cy="311" r="5"/><circle cx="24" cy="304" r="5"/></g>`,
      head: `<circle cx="0" cy="170" r="21" fill="#e9e6f2" ${ln()}/><path d="M-9 163Q0 172 9 163M-10 175Q0 183 10 175" fill="none" stroke="#c4bfd6" stroke-width="3" stroke-linecap="round"/><path d="M-54 244C-66 196 -36 176 0 176S66 196 54 244Q50 262 40 258L-40 258Q-50 262 -54 244Z" fill="#e9e6f2" ${ln()}/><ellipse cx="0" cy="236" rx="46" ry="48" class="skin" ${ln()}/><path d="M-45 226C-40 194 -14 190 2 200C18 190 42 196 45 226C30 220 12 214 2 203C-10 214 -30 220 -45 226Z" fill="#e9e6f2" ${ln(3.4)}/>`,
      face: `<circle cx="-29" cy="255" r="8.5" fill="#ff9d9d" opacity=".65"/><circle cx="29" cy="255" r="8.5" fill="#ff9d9d" opacity=".65"/><path class="brow" d="M-26 217q8 -6 16 -2M10 215q8 -4 16 2" fill="none" stroke="#b9b3cc" stroke-width="4" stroke-linecap="round"/><path d="M-4 247Q0 252 5 247" fill="none" ${ln(3)}/><g class="mouth" transform="translate(0 264)"></g><g class="hat">${hat.g}</g><g class="lens">${lenses('g')}</g>${eye(-17)}${eye(17)}`,
    },
    p: {
      skin: '#eebb93', sleeve: '#e0a83e',
      body: `${legs('#5a6b8c', '#8a5a3a')}<path d="M-60 440C-74 380 -70 306 -40 292Q0 280 40 292C70 306 74 380 60 440Z" fill="#e0a83e" ${ln()}/><path d="M-62 442C-64 410 -40 398 0 398S64 410 62 442Q0 458 -62 442Z" fill="#5a6b8c" ${ln()}/><path d="M-26 290L0 330L26 290Q0 282 -26 290Z" fill="#fff" ${ln(3)}/><path d="M0 330V398" ${ln(3)}/><circle cx="9" cy="350" r="4" fill="${INK}"/><circle cx="9" cy="376" r="4" fill="${INK}"/><g fill="#e2574c" ${ln(3)}><path d="M0 302L-19 293V313Z"/><path d="M0 302L19 293V313Z"/><circle cx="0" cy="302" r="5"/></g>`,
      head: `<circle cx="-48" cy="240" r="11" class="skin" ${ln()}/><circle cx="48" cy="240" r="11" class="skin" ${ln()}/><path d="M-47 246C-52 196 -26 184 0 184S52 196 47 246C44 276 24 288 0 288S-44 276 -47 246Z" class="skin" ${ln()}/><g fill="#fff" ${ln(3.4)}><path d="M-46 240C-62 236 -62 214 -49 212C-48 200 -38 200 -38 208C-40 222 -44 228 -46 240Z"/><path d="M46 240C62 236 62 214 49 212C48 200 38 200 38 208C40 222 44 228 46 240Z"/></g><path d="M-12 194Q0 190 12 194" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/>`,
      face: `<circle cx="-30" cy="256" r="8.5" fill="#ff8f80" opacity=".6"/><circle cx="30" cy="256" r="8.5" fill="#ff8f80" opacity=".6"/><path class="brow" d="M-29 218q10 -9 20 -2M9 216q10 -7 20 2" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path class="brow" d="M-29 218q10 -9 20 -2M9 216q10 -7 20 2" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round"/><g class="mouth" transform="translate(0 273)"></g><path d="M0 257C-8 250 -24 252 -31 266C-20 270 -8 270 0 263C8 270 20 270 31 266C24 252 8 250 0 257Z" fill="#fff" ${ln(3.4)}/><g class="hat">${hat.p}</g><g class="lens">${lenses('p')}</g>${eye(-17)}${eye(17)}<ellipse cx="0" cy="251" rx="8" ry="6.5" fill="#e59a75" ${ln(3)}/>`,
    },
  };
  // everything of one of them: the chair, the body, the head with its glasses and hat, the arms
  function person(who, x) {
    const p = people[who];
    return `<g class="seat ${who}" transform="translate(${x} 0)" style="--skin:${p.skin};--sleeve:${p.sleeve}">${CH[who].back}<g class="who"><g class="body">${p.body}</g></g>${CH[who].arms}<g class="who top"><g class="head">${p.head}${p.face}<g class="specs">${glasses(who, null, 5, true)}</g></g><g class="arms"></g></g></g>`;
  }

  const cat = `<g class="cat"><path class="tail" d="M30 -8C62 -10 60 -52 44 -50" fill="none" stroke="${INK}" stroke-width="17" stroke-linecap="round"/><path class="tail" d="M30 -8C62 -10 60 -52 44 -50" fill="none" stroke="#f2a65a" stroke-width="10" stroke-linecap="round"/><path d="M-32 0C-38 -34 -20 -52 0 -52S38 -34 32 0Z" fill="#f2a65a" ${ln()}/><path d="M-14 0C-16 -22 -8 -34 0 -34S16 -22 14 0Z" fill="#fff0dc"/><path d="M-12 0V-10M12 0V-10" ${ln(3)}/>`
    + `<g class="cathead"><path d="M-30 -72L-28 -104L-10 -90Q0 -93 10 -90L28 -104L30 -72Z" fill="#f2a65a" ${ln()}/><ellipse cx="0" cy="-66" rx="33" ry="27" fill="#f2a65a" ${ln()}/><path d="M-5 -92L-3 -80M5 -92L3 -80M0 -93V-79" stroke="#d47f34" stroke-width="3.6" stroke-linecap="round"/><ellipse cx="0" cy="-55" rx="15" ry="11" fill="#fff0dc"/><g class="cateyes"><ellipse cx="-13" cy="-68" rx="4.4" ry="6" fill="${INK}"/><ellipse cx="13" cy="-68" rx="4.4" ry="6" fill="${INK}"/><circle cx="-11.6" cy="-70" r="1.5" fill="#fff"/><circle cx="14.4" cy="-70" r="1.5" fill="#fff"/></g><path d="M-4 -60H4L0 -56Z" fill="#e2574c"/><path d="M0 -56Q-4 -50 -8 -53M0 -56Q4 -50 8 -53" fill="none" ${ln(2.4)}/><path d="M-22 -58L-40 -61M-22 -53L-39 -50M22 -58L40 -61M22 -53L39 -50" ${ln(2)}/><g class="catspecs" transform="translate(0 -68)">${glasses('g', '#ffb703')}</g><g class="cathat" transform="translate(0 -92)">${hat.p}</g></g></g>`;

  // the wall shelf: the four sizes, biggest first (the one now glows)
  const SIZES = [1.05, 0.76, 0.5, 0.28], SHELF = [412, 512, 588, 644];
  const shelf = `<g class="shelf"><path d="M360 92H676V102H360Z" fill="#b97a4a" ${ln(4)}/><path d="M392 102v13M648 102v13" ${ln(6)}/>`
    + SIZES.map((s, i) => `<g class="size" data-i="${i}" transform="translate(${SHELF[i]} ${92 - 20 * s - 2})"><ellipse class="glow" rx="${16 + 40 * s}" ry="${14 + 24 * s}" fill="#fff3a8"/><g class="g"><g transform="scale(${s * 0.92})">${glasses('g', null, 6)}</g></g></g>`).join('') + '</g>';

  function scene() {
    let paper = '';
    for (let x = 20; x < 1000; x += 50) paper += `<path d="M${x} 0V352" stroke="#a9d6ca" stroke-width="20"/>`;
    for (let r = 0; r < 5; r++) for (let x = 45 + (r % 2) * 50; x < 1000; x += 100) paper += `<g transform="translate(${x} ${30 + r * 72})" fill="#7fb8a9"><circle cx="0" cy="-4" r="3.4"/><circle cx="4" cy="1" r="3.4"/><circle cx="-4" cy="1" r="3.4"/></g>`;
    let panels = '';
    for (let x = 8; x < 1000; x += 96) panels += `<rect x="${x}" y="372" width="80" height="46" rx="5" fill="none" stroke="#dfcda8" stroke-width="4"/>`;
    let floor = '';
    for (const y of [462, 498, 536]) floor += `<path d="M0 ${y}H1000" stroke="#c98f55" stroke-width="3"/>`;
    for (const [x, y, z] of [[90, 436, 462], [330, 436, 462], [610, 436, 462], [880, 436, 462], [210, 462, 498], [470, 462, 498], [760, 462, 498], [120, 498, 536], [390, 498, 536], [690, 498, 536], [930, 498, 536], [280, 536, 563], [560, 536, 563], [830, 536, 563]]) floor += `<path d="M${x} ${y}V${z}" stroke="#c98f55" stroke-width="3"/>`;
    return `<svg viewBox="0 0 1000 562.5" aria-hidden="true"><rect width="1000" height="562.5" fill="#9ccfc1"/>${paper}`
      // the window, evening outside
      + `<g><rect x="84" y="50" width="204" height="216" rx="8" fill="#fff6e6" ${ln(5)}/><clipPath id="pane"><rect x="98" y="64" width="176" height="188"/></clipPath><g clip-path="url(#pane)"><rect x="98" y="64" width="176" height="188" fill="#ffd9a0"/><rect x="98" y="64" width="176" height="80" fill="#ffc48a"/><circle cx="226" cy="150" r="26" fill="#fff0b8"/><path d="M98 208Q150 168 200 204T280 190V256H98Z" fill="#8bb573"/><path d="M98 232Q170 206 280 236V256H98Z" fill="#6f9a5b"/><g class="outcloud" fill="#fff" opacity=".85"><ellipse cx="140" cy="100" rx="26" ry="9"/><ellipse cx="152" cy="93" rx="15" ry="9"/></g></g><path d="M186 64V252M98 156H274" stroke="#fff6e6" stroke-width="9"/><rect x="98" y="64" width="176" height="188" fill="none" ${ln(3)}/><path d="M60 44Q104 60 98 170Q96 240 70 286H48V44Z" fill="#f4b860" ${ln(4)}/><path d="M312 44Q268 60 274 170Q276 240 302 286H324V44Z" fill="#f4b860" ${ln(4)}/><path d="M66 60Q80 150 62 280M306 60Q292 150 310 280" fill="none" stroke="#dd9a3c" stroke-width="4"/><rect x="38" y="36" width="296" height="13" rx="6" fill="#b97a4a" ${ln(4)}/></g>`
      + shelf
      // the clock
      + `<g transform="translate(940 160)"><path d="M-30 -18L0 -52L30 -18Z" fill="#8a5a3a" ${ln(4)}/><rect x="-25" y="-20" width="50" height="64" rx="5" fill="#b97a4a" ${ln(4)}/><circle cy="4" r="17" fill="#fffdf4" ${ln(3)}/><path d="M0 4V-7M0 4L8 8" ${ln(3)}/><g class="pendulum"><path d="M0 44V82" ${ln(3)}/><circle cy="86" r="9" fill="#ffd54a" ${ln(3)}/></g></g>`
      + `<rect y="352" width="1000" height="84" fill="#f8edd6"/><path d="M0 352H1000" stroke="#fffaf0" stroke-width="12"/><path d="M0 345H1000M0 359H1000" stroke="#d8c39a" stroke-width="2.5"/>${panels}<rect y="428" width="1000" height="10" fill="#e6d3ab"/>`
      + `<rect y="438" width="1000" height="125" fill="#dfa76c"/>${floor}`
      + `<ellipse cx="646" cy="512" rx="318" ry="44" fill="#4f7cac" ${ln(4)}/><ellipse cx="646" cy="512" rx="284" ry="35" fill="none" stroke="#fff0dc" stroke-width="6" stroke-dasharray="18 12"/><ellipse cx="646" cy="512" rx="236" ry="26" fill="#7fa6cf"/>`
      + `<ellipse cx="180" cy="524" rx="140" ry="27" fill="#f4e3c0" ${ln(4)}/><ellipse cx="180" cy="524" rx="114" ry="19" fill="none" stroke="#e2574c" stroke-width="5"/>`
      // the side table, the cat on it, and Grandma's yarn
      + `<g transform="translate(648 0)"><path d="M-5 408H5V496H-5Z" fill="#b97a4a" ${ln(4)}/><path d="M-26 504Q0 484 26 504Z" fill="#b97a4a" ${ln(4)}/></g>`
      + `<radialGradient id="warm"><stop offset=".2" stop-color="#fff6b8" stop-opacity=".95"/><stop offset="1" stop-color="#fff6b8" stop-opacity="0"/></radialGradient><ellipse class="turn g" cx="505" cy="300" rx="190" ry="240" fill="url(#warm)"/><ellipse class="turn p" cx="795" cy="300" rx="190" ry="240" fill="url(#warm)"/>`
      + person('g', 505) + person('p', 795)
      + `<g transform="translate(650 402)"><ellipse cx="0" cy="4" rx="46" ry="9" fill="#cf8f5a" ${ln(4)}/>${cat}</g>`
      + `<g transform="translate(362 0)"><g class="yarn"><circle cy="492" r="17" fill="#d6336c" ${ln(4)}/><path d="M-12 486Q0 478 13 484M-15 494Q0 486 16 493M-10 503Q2 495 13 502" fill="none" stroke="#ff8fab" stroke-width="3" stroke-linecap="round"/></g><path d="M14 502Q30 516 44 508T66 512" fill="none" stroke="#d6336c" stroke-width="4" stroke-linecap="round"/></g>`
      + '<g class="bits"></g></svg>';
  }

  // the two choices: a pair of glasses that keeps growing, or keeps shrinking, between its arrows
  const arrow = (x, y, a) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M-7 -8L6 0L-7 8Z" fill="#fff" ${ln(3)}/>`;
  const icon = {
    bigger: `<svg viewBox="-60 -60 120 120" aria-hidden="true"><g class="grow">${glasses('g', '#ffb703', 6)}</g>${arrow(-36, -36, 225)}${arrow(36, -36, 315)}${arrow(-36, 36, 135)}${arrow(36, 36, 45)}</svg>`,
    smaller: `<svg viewBox="-60 -60 120 120" aria-hidden="true"><g class="shrink">${glasses('g', '#ffb703', 6)}</g>${arrow(-34, -34, 45)}${arrow(34, -34, 135)}${arrow(-34, 34, 315)}${arrow(34, 34, 225)}</svg>`,
  };

  window.GrandmasGlassesArt = { INK, scene, glasses, hat, icon };
})();
