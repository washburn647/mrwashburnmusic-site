/* What can come up on the line in Charlie Over the Ocean's fishing game, and their pictures.

   Each catch: { id, name, tier, fish, size: [min, max] in inches, draw() -> SVG markup }.
     tier 2  a little something (junk, tiny fish)       tier 3  a fish (or a fine sea creature)
     tier 4  a big catch                                 tier 5  rare: only for great singing
   fish: true when Kyle's reaction can call it a fish ("you caught a little fish", "nice fish").

   pick(tier, score, rnd, recent) chooses one; sizeText(c, rnd) gives its size ("8 in", "3½ ft").
   The pictures are drawn here (no files), 200 x 150, in the scene's style: flat colours with a
   dark outline. Works as a plain <script> (window.CharlieCatches) and in Node (tests). */
(function (root) {
  'use strict';

  const INK = '#3B2A20';
  let uid = 0; // clip-path ids must be unique on the page

  const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150"><g stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
  const eye = (x, y, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x - r * 0.25}" cy="${y}" r="${r * 0.5}" fill="${INK}" stroke="none"/><circle cx="${x - r * 0.45}" cy="${y - r * 0.3}" r="${r * 0.18}" fill="#fff" stroke="none"/>`;
  const sparkle = (x, y, s, c = '#FFF6B0') => `<path d="M${x} ${y - s}L${x + s * 0.25} ${y - s * 0.25}L${x + s} ${y}L${x + s * 0.25} ${y + s * 0.25}L${x} ${y + s}L${x - s * 0.25} ${y + s * 0.25}L${x - s} ${y}L${x - s * 0.25} ${y - s * 0.25}Z" fill="${c}" stroke="none"/>`;

  /* A fish facing left. o: { cx, cy, rx, ry, body, belly, fin, tail, pattern, extra } */
  function fish(o) {
    const id = `cf${++uid}`;
    const { cx = 100, cy = 78, rx = 62, ry = 34, body, belly = null, fin = body, tail = fin } = o;
    const x1 = cx + rx * 0.92;
    const t = o.tailSize || ry * 1.15;
    const tailPath = o.roundTail
      ? `M${x1 - 6} ${cy} Q${x1 + t * 1.2} ${cy - t * 1.1} ${x1 + t} ${cy} Q${x1 + t * 1.2} ${cy + t * 1.1} ${x1 - 6} ${cy}Z`
      : `M${x1 - 8} ${cy} L${x1 + t} ${cy - t * 0.85} Q${x1 + t * 0.55} ${cy} ${x1 + t} ${cy + t * 0.85}Z`;
    const dorsal = o.dorsal || `M${cx - rx * 0.35} ${cy - ry * 0.9} Q${cx - rx * 0.05} ${cy - ry - (o.finH || ry * 0.75)} ${cx + rx * 0.5} ${cy - ry * 0.72}Z`;
    const under = `M${cx + rx * 0.05} ${cy + ry * 0.92} Q${cx + rx * 0.3} ${cy + ry * 1.9} ${cx + rx * 0.5} ${cy + ry * 0.78}Z`;
    return svg(`
      <defs><clipPath id="${id}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/></clipPath></defs>
      ${o.behind || ''}
      <path d="${tailPath}" fill="${tail}"/>
      <path d="${dorsal}" fill="${fin}"/>
      <path d="${under}" fill="${fin}"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${body}"/>
      <g clip-path="url(#${id})" stroke="none">
        ${belly ? `<ellipse cx="${cx}" cy="${cy + ry * 0.95}" rx="${rx * 1.05}" ry="${ry * 0.6}" fill="${belly}"/>` : ''}
        ${o.pattern || ''}
      </g>
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none"/>
      <path d="M${cx - rx * 0.12} ${cy + ry * 0.12} q${rx * 0.22} ${-ry * 0.05} ${rx * 0.3} ${ry * 0.42} q${-rx * 0.2} ${ry * 0.04} ${-rx * 0.3} ${-ry * 0.42}Z" fill="${fin}" stroke-width="3"/>
      ${eye(cx - rx * 0.6, cy - ry * 0.28, o.eyeR || Math.max(5, ry * 0.22))}
      <path d="M${cx - rx + 3} ${cy + ry * 0.2} q8 2 12 -2" fill="none" stroke-width="3"/>
      ${o.extra || ''}`);
  }
  const bands = (xs, w, fill, line = true) => xs.map((x) => `<rect x="${x - w / 2}" y="0" width="${w}" height="150" fill="${fill}"${line ? ` stroke="${INK}" stroke-width="4"` : ''}/>`).join('');
  const spots = (pts, r, fill) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('');

  const DRAW = {
    // ---- tier 2: a little something
    boot: () => svg(`
      <path d="M62 20 L112 20 L114 84 Q150 86 162 104 L164 122 L50 122 L52 84 Z" fill="#8B5A2B"/>
      <path d="M50 112 L164 112 L164 124 Q164 130 158 130 L54 130 Q48 130 48 124 Z" fill="#4A3426"/>
      <path d="M60 20 L114 20 L114 32 L60 32 Z" fill="#6E4321"/>
      <path d="M78 44 L98 52 M78 56 L98 64 M78 68 L98 76" stroke="#E8D9B0" stroke-width="4"/>
      <path d="M118 94 q16 4 24 12" fill="none" stroke="#6E4321" stroke-width="3"/>
      <path d="M38 128 q-4 8 0 14 M30 116 q-4 6 0 10" fill="none" stroke="#7CC7EE" stroke-width="3"/>`),
    can: () => svg(`
      <path d="M62 34 L62 120 Q100 136 138 120 L138 34" fill="#B9C3CB"/>
      <ellipse cx="100" cy="34" rx="38" ry="12" fill="#DDE4EA"/>
      <path d="M62 58 Q100 72 138 58 L138 96 Q100 110 62 96 Z" fill="#E4573F"/>
      <path d="M78 80 L92 72 L104 84 L120 74" fill="none" stroke="#FFFFFF" stroke-width="4"/>
      <path d="M88 32 q12 -8 22 0" fill="none" stroke-width="3"/>
      <circle cx="140" cy="20" r="5" fill="#BFE9FB" stroke-width="2.5"/><circle cx="152" cy="34" r="3.5" fill="#BFE9FB" stroke-width="2.5"/>`),
    seaweed: () => svg(`
      <path d="M86 140 C70 110 104 92 84 64 C70 44 92 28 88 10 C104 30 96 46 104 64 C116 92 92 108 102 140 Z" fill="#4FAF5C"/>
      <path d="M104 140 C112 116 136 104 128 78 C124 62 140 50 150 40 C148 62 140 70 144 84 C150 110 124 120 120 140 Z" fill="#6CC46A"/>
      <path d="M80 140 C70 120 52 112 56 90 C58 78 48 68 40 62 C58 64 68 76 68 90 C68 106 86 116 92 140 Z" fill="#3E9A4F"/>
      <path d="M90 120 C94 100 92 84 94 64" fill="none" stroke="#2E7A3E" stroke-width="3"/>`),
    stick: () => svg(`
      <path d="M22 96 L170 58 L176 70 L28 110 Z" fill="#A06A3A"/>
      <path d="M96 78 L122 40 L132 44 L108 80 Z" fill="#A06A3A"/>
      <path d="M124 42 Q146 22 160 32 Q146 52 124 42 Z" fill="#6CC46A"/>
      <path d="M50 94 l14 -4 M140 68 l14 -4" stroke="#6E4321" stroke-width="3"/>`),
    sock: () => svg(`
      <path d="M70 14 L118 14 L120 84 Q122 104 140 110 Q160 116 158 128 Q154 142 130 138 L86 132 Q62 126 66 98 Z" fill="#FFFFFF"/>
      <path d="M69 30 L119 30 L119 44 L68 44 Z M68 60 L120 60 L120 74 L67 74 Z M66 90 L121 92 Q122 100 124 104 L66 104 Z" fill="#E4573F" stroke="none"/>
      <path d="M70 14 L118 14 L120 84 Q122 104 140 110 Q160 116 158 128 Q154 142 130 138 L86 132 Q62 126 66 98 Z" fill="none"/>
      <path d="M126 112 Q118 126 122 138" fill="none" stroke-width="3"/>`),
    duck: () => svg(`
      <path d="M46 92 Q44 128 98 128 Q150 128 156 96 Q140 104 126 98 Q138 80 128 64 Q116 44 92 50 Q72 56 74 80 Q60 76 46 92 Z" fill="#FFD43B"/>
      <path d="M72 66 Q52 64 46 74 Q56 82 74 78 Z" fill="#F79A2E"/>
      ${eye(92, 66, 6)}
      <path d="M96 96 Q112 112 132 100" fill="none" stroke-width="3.5"/>`),
    minnow: () => fish({ rx: 52, ry: 16, body: '#B8C9D2', belly: '#EEF4F7', fin: '#9AB0BC', tailSize: 20, pattern: '<rect x="40" y="76" width="120" height="5" fill="#6D8796"/>', eyeR: 6 }),
    sardine: () => fish({ rx: 56, ry: 20, body: '#5C8FC4', belly: '#E7F1F8', fin: '#8DB3D8', tailSize: 24, pattern: spots([[80, 70], [96, 68], [112, 70]], 3, '#2F5E8E'), eyeR: 6 }),
    shrimp: () => svg(`
      <path d="M58 60 Q60 30 100 34 Q148 38 150 76 Q152 108 124 116 L112 104 Q132 96 130 76 Q128 54 100 54 Q76 54 74 72 Z" fill="#F7A08A"/>
      <path d="M86 44 L92 62 M106 38 L104 56 M124 44 L116 60 M140 60 L126 70 M142 88 L128 86" fill="none" stroke-width="3"/>
      <path d="M118 112 L104 132 L124 124 L136 136 L134 114 Z" fill="#F28A72"/>
      <path d="M60 58 Q36 30 20 32 M62 62 Q34 50 18 58" fill="none" stroke-width="2.5"/>
      ${eye(70, 52, 5)}
      <path d="M84 70 l-6 14 M96 74 l-4 14 M108 76 l0 14" stroke-width="2.5"/>`),

    // ---- tier 3: a fish
    clownfish: () => fish({ rx: 54, ry: 30, body: '#F7862F', fin: '#F7862F', roundTail: true, tailSize: 26, pattern: bands([78, 112, 146], 12, '#FFFFFF') }),
    perch: () => fish({ rx: 60, ry: 30, body: '#C9D45A', belly: '#F2EBB8', fin: '#F28C3A', pattern: bands([84, 104, 124, 144], 9, '#6F8A35', false) }),
    flounder: () => svg(`
      <path d="M150 78 L184 52 Q174 78 184 104 Z" fill="#B98552"/>
      <ellipse cx="96" cy="78" rx="70" ry="44" fill="#C99A62"/>
      <path d="M40 54 Q96 22 152 54 M40 102 Q96 134 152 102" fill="none" stroke="#9C6F40" stroke-width="5" stroke-dasharray="2 9"/>
      ${spots([[86, 92], [110, 70], [126, 96], [96, 58], [70, 76]], 5, '#8A5E34').replace(/<circle/g, '<circle stroke="none"')}
      ${eye(58, 62, 7)}${eye(76, 52, 7)}
      <path d="M38 88 q8 4 12 -2" fill="none" stroke-width="3"/>`),
    crab: () => svg(`
      <path d="M48 92 L22 112 M54 102 L34 126 M152 92 L178 112 M146 102 L166 126 M62 108 L52 132 M138 108 L148 132" stroke-width="6"/>
      <path d="M56 70 L36 46 M144 70 L164 46" stroke-width="6"/>
      <path d="M22 44 Q22 18 44 22 L38 40 L52 36 Q52 56 32 58 Q22 56 22 44 Z" fill="#E4573F"/>
      <path d="M178 44 Q178 18 156 22 L162 40 L148 36 Q148 56 168 58 Q178 56 178 44 Z" fill="#E4573F"/>
      <ellipse cx="100" cy="92" rx="56" ry="34" fill="#E4573F"/>
      <path d="M84 58 L84 44 M116 58 L116 44" stroke-width="4"/>
      ${eye(84, 40, 7)}${eye(116, 40, 7)}
      <path d="M86 102 Q100 112 114 102" fill="none" stroke-width="3.5"/>
      ${spots([[70, 84], [130, 84]], 4, '#F7A08A').replace(/<circle/g, '<circle stroke="none"')}`),
    starfish: () => svg(`
      <path d="M100 14 Q112 46 124 58 Q156 58 184 66 Q160 86 140 96 Q146 128 146 140 Q120 126 100 112 Q80 126 54 140 Q54 128 60 96 Q40 86 16 66 Q44 58 76 58 Q88 46 100 14 Z" fill="#F7862F"/>
      ${spots([[100, 40], [150, 70], [130, 118], [70, 118], [50, 70], [100, 86], [88, 70], [112, 70]], 3.5, '#FFD08A').replace(/<circle/g, '<circle stroke="none"')}
      ${eye(90, 76, 5)}${eye(110, 76, 5)}
      <path d="M92 90 Q100 96 108 90" fill="none" stroke-width="3"/>`),
    clam: () => svg(`
      <path d="M30 102 Q30 34 100 30 Q170 34 170 102 Q100 118 30 102 Z" fill="#F4C9B6"/>
      <path d="M100 32 L100 108 M66 40 L76 106 M134 40 L124 106 M42 60 L54 104 M158 60 L146 104" fill="none" stroke="#C98F79" stroke-width="3.5"/>
      <path d="M30 102 Q100 118 170 102 Q164 126 100 128 Q36 126 30 102 Z" fill="#E7AE98"/>
      <path d="M86 116 L100 132 L114 116" fill="#F4C9B6"/>`),
    octopus: () => svg(`
      <path d="M58 96 Q40 120 22 112 Q38 108 44 92 M74 104 Q70 134 50 138 Q60 126 60 104 M100 106 Q100 136 86 144 Q92 128 88 106 M126 104 Q130 134 150 138 Q140 126 140 104 M142 96 Q160 120 178 112 Q162 108 156 92" fill="#A779D6" stroke-width="4"/>
      <path d="M44 84 Q40 18 100 16 Q160 18 156 84 Q156 108 100 108 Q44 108 44 84 Z" fill="#B48BE0"/>
      ${spots([[72, 40], [124, 34], [136, 56]], 6, '#9566C7').replace(/<circle/g, '<circle stroke="none"')}
      ${eye(82, 70, 9)}${eye(118, 70, 9)}
      <path d="M90 92 Q100 100 110 92" fill="none" stroke-width="3.5"/>
      <circle cx="66" cy="88" r="6" fill="#F7A6C4" stroke="none"/><circle cx="134" cy="88" r="6" fill="#F7A6C4" stroke="none"/>`),
    seahorse: () => svg(`
      <path d="M86 22 Q122 12 130 40 Q134 56 122 60 L140 64 Q130 74 116 72 Q132 96 118 120 Q108 140 92 136 Q78 132 82 120 Q86 112 96 116 Q104 118 104 110 Q106 94 92 84 Q78 74 80 56 Q72 52 70 40 Q72 26 86 22 Z" fill="#F7B733"/>
      <path d="M82 52 Q62 60 66 80 Q76 72 84 70 Z" fill="#F28C3A"/>
      <path d="M96 22 L100 10 L106 20 L112 8 L116 22" fill="#F28C3A"/>
      <path d="M96 84 L110 86 M98 96 L112 98 M100 108 L112 110" fill="none" stroke="#C98A20" stroke-width="3"/>
      ${eye(108, 36, 6)}`),

    // ---- tier 4: a big catch
    bass: () => fish({ cx: 94, rx: 66, ry: 36, body: '#5E9E4E', belly: '#EAF0C8', fin: '#4A8240', finH: 22, tailSize: 36, pattern: '<path d="M34 74 L56 70 L74 76 L94 70 L114 76 L134 72 L154 76" stroke="#2F5E2A" stroke-width="7" fill="none"/>', extra: '<path d="M30 86 q14 8 28 0" fill="none" stroke-width="3.5"/>' }),
    salmon: () => fish({ cx: 96, rx: 70, ry: 30, body: '#E98A86', belly: '#F7DCD6', fin: '#C9706C', tailSize: 32, pattern: spots([[92, 58], [108, 54], [124, 58], [140, 54], [116, 64], [100, 64]], 3, '#8A4A4A') }),
    catfish: () => fish({ cx: 98, rx: 68, ry: 30, body: '#8C8478', belly: '#D9D3C6', fin: '#6F675C', roundTail: true, tailSize: 28, pattern: spots([[90, 62], [116, 60], [140, 66]], 4, '#6B6358'),
      extra: '<path d="M36 82 Q16 92 10 112 M38 86 Q24 104 26 124 M40 72 Q20 66 8 72" fill="none" stroke-width="3"/>' }),
    swordfish: () => fish({ cx: 106, rx: 56, ry: 26, body: '#4C6FB3', belly: '#DCE6F5', fin: '#3D5A99', finH: 40, tailSize: 32,
      behind: '<path d="M56 74 L4 70 L56 80 Z" fill="#8FA9D8"/>' }),
    puffer: () => svg(`
      <path d="M150 78 L180 56 Q170 78 180 100 Z" fill="#F2B544"/>
      ${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => { const r = a * Math.PI / 180; const x = 96 + Math.cos(r) * 54, y = 78 + Math.sin(r) * 52; return `<path d="M${x} ${y} L${96 + Math.cos(r) * 70} ${78 + Math.sin(r) * 66}" stroke-width="4"/>`; }).join('')}
      <circle cx="96" cy="78" r="56" fill="#F7D158"/>
      <path d="M44 92 Q96 140 148 92 Q140 132 96 134 Q52 132 44 92 Z" fill="#FFF3C4" stroke="none"/>
      <circle cx="96" cy="78" r="56" fill="none"/>
      ${spots([[110, 46], [128, 64], [92, 40]], 5, '#D9A23A').replace(/<circle/g, '<circle stroke="none"')}
      ${eye(70, 66, 10)}
      <ellipse cx="46" cy="90" rx="7" ry="6" fill="#F28C3A"/>`),
    lobster: () => svg(`
      <path d="M162 84 Q178 60 192 68 Q182 84 192 100 Q178 108 162 84 Z" fill="#D9442E"/>
      <ellipse cx="156" cy="84" rx="11" ry="12" fill="#E4573F"/>
      <ellipse cx="141" cy="82" rx="13" ry="15" fill="#E4573F"/>
      <ellipse cx="125" cy="80" rx="14" ry="18" fill="#E4573F"/>
      <path d="M80 98 l-6 14 M92 100 l-2 14 M104 98 l4 14" stroke-width="3.5"/>
      <path d="M62 66 L36 42 M62 92 L36 114" stroke-width="6"/>
      <path d="M12 38 Q10 12 34 16 L28 34 L44 30 Q44 52 24 52 Q12 50 12 38 Z" fill="#E4573F"/>
      <path d="M12 118 Q10 144 34 140 L28 122 L44 126 Q44 104 24 104 Q12 106 12 118 Z" fill="#E4573F"/>
      <ellipse cx="88" cy="79" rx="36" ry="23" fill="#E4573F"/>
      <path d="M100 60 Q108 79 100 98" fill="none" stroke-width="3"/>
      <path d="M56 70 Q30 50 16 58 M56 76 Q34 80 22 92" fill="none" stroke-width="2.5"/>
      ${eye(64, 70, 6)}`),
    turtle: () => svg(`
      <path d="M52 104 Q30 124 40 134 Q58 132 70 110 Z M140 104 Q162 124 152 134 Q134 132 122 110 Z M56 62 Q36 40 46 32 Q64 36 72 56 Z M136 62 Q156 40 146 32 Q128 36 120 56 Z" fill="#8CCB6E"/>
      <path d="M160 84 L178 88 L160 92 Z" fill="#8CCB6E"/>
      <ellipse cx="32" cy="84" rx="20" ry="16" fill="#8CCB6E"/>
      ${eye(26, 78, 5)}
      <path d="M18 90 q6 4 12 0" fill="none" stroke-width="3"/>
      <ellipse cx="98" cy="84" rx="62" ry="42" fill="#5E9E4E"/>
      <path d="M98 50 L122 64 L122 96 L98 110 L74 96 L74 64 Z" fill="#7DB765"/>
      <path d="M98 50 L98 44 M122 64 L150 58 M122 96 L150 104 M98 110 L98 124 M74 96 L46 104 M74 64 L46 58" fill="none" stroke-width="3.5"/>`),

    // ---- rare: only for great singing
    chest: () => svg(`
      <path d="M32 62 Q34 26 100 24 Q166 26 168 62 Z" fill="#9A5F31"/>
      <path d="M36 50 Q100 20 164 50" fill="none" stroke="#F2C14E" stroke-width="8"/>
      <path d="M40 60 Q60 40 80 54 Q96 36 116 52 Q136 38 160 60 Z" fill="#FFD43B"/>
      ${sparkle(70, 40, 9)}${sparkle(132, 44, 7)}
      <circle cx="98" cy="50" r="7" fill="#E4573F"/><circle cx="118" cy="56" r="6" fill="#4FB7E3"/>
      <rect x="30" y="60" width="140" height="70" rx="6" fill="#B47843"/>
      <path d="M30 82 L170 82 M30 108 L170 108" stroke="#6E4321" stroke-width="4"/>
      <rect x="52" y="60" width="14" height="70" fill="#F2C14E"/><rect x="134" y="60" width="14" height="70" fill="#F2C14E"/>
      <rect x="88" y="70" width="24" height="28" rx="4" fill="#F2C14E"/><circle cx="100" cy="82" r="4" fill="${INK}" stroke="none"/>`),
    goldfish: () => fish({ rx: 58, ry: 32, body: '#FFC93B', belly: '#FFF0A8', fin: '#F7A51F', roundTail: true, tailSize: 30,
      pattern: '<ellipse cx="96" cy="64" rx="34" ry="8" fill="#FFF6C9" opacity=".8"/>',
      extra: `${sparkle(36, 30, 10, '#FFFFFF')}${sparkle(170, 28, 8, '#FFF6B0')}${sparkle(150, 126, 9, '#FFFFFF')}` }),
    tuna: () => fish({ cx: 92, rx: 70, ry: 34, body: '#2E4F8A', belly: '#D5DEE8', fin: '#F2C14E', tailSize: 32, finH: 20,
      pattern: '<rect x="20" y="70" width="170" height="6" fill="#6C8BBF"/>',
      extra: '<path d="M124 50 l6 -6 l4 7 M136 54 l6 -6 l4 7 M126 106 l6 6 l4 -7 M138 102 l6 6 l4 -7" fill="#F2C14E" stroke-width="2.5"/>' }),
    whale: () => svg(`
      <path d="M150 70 Q176 40 190 46 Q180 66 166 74 Q184 84 190 104 Q170 104 150 86 Z" fill="#4A88C7"/>
      <path d="M20 84 Q20 40 82 40 Q140 40 158 80 Q166 112 120 120 L60 120 Q20 118 20 84 Z" fill="#5C9DDB"/>
      <path d="M24 96 Q60 126 132 116 Q100 132 60 128 Q32 124 24 96 Z" fill="#DCEBF8" stroke="none"/>
      <path d="M20 84 Q20 40 82 40 Q140 40 158 80 Q166 112 120 120 L60 120 Q20 118 20 84 Z" fill="none"/>
      <path d="M32 98 Q60 112 92 100" fill="none" stroke-width="3.5"/>
      ${eye(54, 74, 7)}
      <circle cx="42" cy="90" r="6" fill="#F7A6C4" stroke="none"/>
      <path d="M84 40 Q78 20 66 14 M84 40 Q86 18 96 10 M84 40 Q92 24 106 22" fill="none" stroke="#7CC7EE" stroke-width="5"/>
      <path d="M96 100 Q110 118 124 104" fill="#4A88C7"/>`),
    hat: () => svg(`
      <path d="M14 98 Q30 40 100 36 Q170 40 186 98 Q150 82 100 84 Q50 82 14 98 Z" fill="#2E2A33"/>
      <path d="M8 102 Q100 66 192 102 Q176 118 100 112 Q24 118 8 102 Z" fill="#3E3946"/>
      <path d="M24 92 Q100 62 176 92" fill="none" stroke="#F2C14E" stroke-width="5"/>
      <path d="M100 48 L100 70 M90 56 L110 56 M88 66 Q100 76 112 66" fill="none" stroke="#F2C14E" stroke-width="4.5"/>
      <path d="M150 40 Q176 8 192 16 Q176 34 160 48 Z" fill="#E4573F"/>`),
    pearl: () => svg(`
      <path d="M30 96 Q30 30 100 26 Q170 30 170 96 Q100 84 30 96 Z" fill="#F4C9B6"/>
      <path d="M100 28 L100 88 M66 36 L74 90 M134 36 L126 90 M42 58 L52 92 M158 58 L148 92" fill="none" stroke="#C98F79" stroke-width="3.5"/>
      <path d="M26 100 Q100 88 174 100 Q166 134 100 136 Q34 134 26 100 Z" fill="#E7AE98"/>
      <path d="M50 108 Q100 98 150 108 Q142 126 100 128 Q58 126 50 108 Z" fill="#B9637D"/>
      <circle cx="100" cy="106" r="18" fill="#FBF8FF"/>
      <circle cx="94" cy="100" r="5" fill="#FFFFFF" stroke="none"/>
      ${sparkle(140, 60, 9, '#FFFFFF')}${sparkle(60, 54, 7, '#FFFFFF')}`),
    bottle: () => svg(`
      <path d="M40 78 Q40 52 66 52 L120 52 Q132 52 140 62 L156 62 L156 94 L140 94 Q132 104 120 104 L66 104 Q40 104 40 78 Z" fill="#8FD3A8" opacity=".95"/>
      <rect x="156" y="66" width="22" height="24" rx="4" fill="#B47843"/>
      <path d="M70 66 L112 66 Q118 78 112 90 L70 90 Q64 78 70 66 Z" fill="#F6ECCB"/>
      <path d="M76 74 L104 74 M76 82 L100 82" stroke="#B89A60" stroke-width="3"/>
      <path d="M52 66 Q48 78 52 90" fill="none" stroke="#FFFFFF" stroke-width="4" opacity=".8"/>`),
  };

  const LIST = [
    // tier 2
    ['boot', 'Old Boot', 2, false, [10, 12]], ['can', 'Tin Can', 2, false, [4, 5]], ['seaweed', 'Seaweed', 2, false, [10, 30]],
    ['stick', 'Stick', 2, false, [8, 20]], ['sock', 'Soggy Sock', 2, false, [8, 12]], ['duck', 'Rubber Duck', 2, false, [3, 4]],
    ['minnow', 'Minnow', 2, true, [1, 3]], ['sardine', 'Sardine', 2, true, [3, 6]], ['shrimp', 'Shrimp', 2, false, [2, 4]],
    // tier 3
    ['clownfish', 'Clownfish', 3, true, [3, 5]], ['perch', 'Perch', 3, true, [6, 12]], ['flounder', 'Flounder', 3, true, [10, 20]],
    ['crab', 'Crab', 3, false, [4, 9]], ['starfish', 'Starfish', 3, false, [5, 12]], ['clam', 'Clam', 3, false, [2, 5]],
    ['octopus', 'Little Octopus', 3, false, [6, 14]], ['seahorse', 'Seahorse', 3, false, [3, 8]],
    // tier 4
    ['bass', 'Big Bass', 4, true, [15, 25]], ['salmon', 'Salmon', 4, true, [24, 36]], ['catfish', 'Catfish', 4, true, [20, 40]],
    ['swordfish', 'Swordfish', 4, true, [60, 110]], ['puffer', 'Pufferfish', 4, true, [10, 18]], ['lobster', 'Lobster', 4, false, [12, 24]],
    ['turtle', 'Sea Turtle', 4, false, [30, 48]],
    // rare
    ['chest', 'Treasure Chest', 5, false, [24, 36]], ['goldfish', 'Golden Fish', 5, true, [8, 14]], ['tuna', 'Giant Tuna', 5, true, [72, 120]],
    ['whale', 'Friendly Whale', 5, false, [300, 600]], ['hat', 'Pirate Hat', 5, false, [14, 16]], ['pearl', 'Pearl in a Shell', 5, false, [4, 6]],
    ['bottle', 'Message in a Bottle', 5, false, [10, 12]],
  ].map(([id, name, tier, isFish, size]) => ({ id, name, tier, fish: isFish, size, draw: DRAW[id] }));

  const RARE_FROM = 0.75; // score where rare catches start, at RARE_MIN chance, up to RARE_MAX at 1
  const RARE_MIN = 0.12;
  const RARE_MAX = 0.35;

  /* One catch for a sung verse. recent: ids caught lately (not repeated while others are left).
     needFish: only fish (when Kyle's reaction will say "fish"). */
  function pick(tier, score = 0, rnd = Math.random, recent = [], needFish = false) {
    let t = Math.max(2, Math.min(4, tier));
    if (t === 4 && score >= RARE_FROM) {
      const chance = RARE_MIN + (RARE_MAX - RARE_MIN) * Math.min(1, (score - RARE_FROM) / (1 - RARE_FROM));
      if (rnd() < chance) t = 5;
    }
    let pool = LIST.filter((c) => c.tier === t && (!needFish || c.fish));
    if (!pool.length) pool = LIST.filter((c) => c.tier === t);
    const fresh = pool.filter((c) => !recent.includes(c.id));
    const from = fresh.length ? fresh : pool;
    return from[Math.floor(rnd() * from.length) % from.length];
  }

  /* "3 in", "18 in", "3½ ft", "40 ft" */
  function sizeText(c, rnd = Math.random) {
    const [a, b] = c.size;
    const inches = a + (b - a) * rnd();
    if (inches < 24) return `${Math.max(1, Math.round(inches))} in`;
    const feet = Math.round(inches / 6) / 2;
    if (feet >= 10) return `${Math.round(feet)} ft`;
    return `${Math.floor(feet)}${feet % 1 ? '½' : ''} ft`;
  }

  root.CharlieCatches = { LIST, pick, sizeText, RARE_FROM };
})(typeof window !== 'undefined' ? window : globalThis);
