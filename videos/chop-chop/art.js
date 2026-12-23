/* Chop Chop Chippity Chop: the kitchen. Everything is SVG markup, drawn on the stage's own grid
   (1000 x 562.5, so 10 to an em), in the foods' brown outline (foods.js).
     scene()    the wall, the window behind Kyle, the clock, the spoons on their rail
     counter()  the worktop in front of Kyle, and the hot plate the pot sits on
     board(), knife(), spoon(), taster()
     pot        its back, its front and its face, round the soup (player.css's .soup) */
(function (root) {
  'use strict';
  const O = '#43261b';
  const p = (d, fill, w = 4) => `<path d="${d}" fill="${fill}" stroke="${O}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const f = (d, fill, o) => `<path d="${d}" fill="${fill}"${o ? ` opacity="${o}"` : ''}/>`;
  const l = (d, c, w = 3, o) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o ? ` opacity="${o}"` : ''}/>`;
  const c = (x, y, r, fill, w = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${O}" stroke-width="${w}"/>`;
  const dot = (x, y, r, fill, o) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${o ? ` opacity="${o}"` : ''}/>`;
  const e = (x, y, rx, ry, fill, w = 4) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${O}" stroke-width="${w}"/>`;
  const svg = (w, h, s, x = 0, y = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" aria-hidden="true">${s}</svg>`;

  // ---- the wall
  function scene() {
    let s = '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#AEE2FA"/><stop offset="1" stop-color="#EAF8FE"/></linearGradient><clipPath id="pane"><path d="M76 34H344V246H76Z"/></clipPath></defs>';
    s += '<rect width="1000" height="430" fill="#9FD8CB"/>';
    for (let x = 0; x < 1000; x += 50) s += f(`M${x} 0H${x + 25}V262H${x}Z`, '#A9DED2');
    // the tiles
    s += '<rect y="262" width="1000" height="170" fill="#F6F6EA"/>';
    for (let y = 262, k = 0; y < 432; y += 40, k++) { s += l(`M0 ${y}H1000`, '#D5E6DB', 3); for (let x = k % 2 ? 0 : 30; x < 1000; x += 60) s += l(`M${x} ${y}V${y + 40}`, '#D5E6DB', 3); }
    s += '<rect y="254" width="1000" height="13" fill="#FFFDF4"/>' + l('M0 254H1000M0 267H1000', O, 3);
    // the window behind him
    s += p('M62 20H358V262H62Z', '#FFFDF4') + '<path d="M76 34H344V246H76Z" fill="url(#sky)"/><g clip-path="url(#pane)">'
      + dot(302, 82, 25, '#FFD95E') + '<g class="cloud">' + f('M96 104C84 104 82 88 95 87C97 74 117 72 122 83C134 78 143 89 137 98C136 103 130 104 126 104Z', '#fff') + '</g><g class="cloud b">' + f('M226 66C216 66 214 53 225 52C227 42 243 40 248 49C258 45 266 54 261 62C260 65 255 66 252 66Z', '#fff', 0.9) + '</g>'
      + f('M60 222C110 176 170 178 214 204C262 180 320 184 360 214V260H60Z', '#A6DB8B') + f('M60 240C130 208 190 220 236 232C286 216 330 222 360 236V260H60Z', '#86C873') + '</g>'
      + `<path d="M76 34H344V246H76Z" fill="none" stroke="${O}" stroke-width="3.4"/>`;
    // curtains on their rod
    s += p('M66 22C70 90 82 132 62 186C54 208 58 232 52 252H30C34 180 28 90 34 22Z', '#FFCE5C') + p('M354 22C350 90 338 132 358 186C366 208 362 232 368 252H390C386 180 392 90 386 22Z', '#FFCE5C')
      + l('M46 30C44 100 50 160 42 244M57 30C58 90 64 130 53 178M374 30C376 100 370 160 378 244M363 30C362 90 356 130 367 178', '#E9AE34', 3.4) + p('M44 176L72 184L68 198L41 190Z', '#F2785C', 3.4) + p('M376 176L348 184L352 198L379 190Z', '#F2785C', 3.4)
      + p('M30 14H390V26H30Z', '#A8683A', 3.6) + c(26, 20, 8, '#A8683A', 3.6) + c(394, 20, 8, '#A8683A', 3.6);
    // herbs on the sill
    for (const x of [96, 324]) s += p(`M${x} 236C${x - 20} 226 ${x - 22} 208 ${x - 12} 204C${x - 4} 206 ${x} 218 ${x} 236Z`, '#5BAA47', 3) + p(`M${x} 236C${x + 20} 226 ${x + 22} 208 ${x + 12} 204C${x + 4} 206 ${x} 218 ${x} 236Z`, '#4C9A3E', 3) + p(`M${x} 236C${x - 10} 218 ${x - 6} 200 ${x} 194C${x + 6} 200 ${x + 10} 218 ${x} 236Z`, '#8CCF6B', 3) + p(`M${x - 17} 234H${x + 17}L${x + 13} 260H${x - 13}Z`, '#E07A4E', 3.4);
    // a clock, where the cutting board goes later
    s += '<g class="clock">' + c(546, 197, 54, '#FFFDF4', 5) + `<circle cx="546" cy="197" r="45" fill="none" stroke="#F2785C" stroke-width="6"/>`;
    for (let a = 0; a < 12; a++) s += `<path d="M546 161V${a % 3 ? 165 : 170}" stroke="${O}" stroke-width="${a % 3 ? 3 : 5}" stroke-linecap="round" transform="rotate(${a * 30} 546 197)"/>`;
    s += l('M546 197V171', O, 6) + l('M546 197L566 208', O, 6) + dot(546, 197, 5.4, O) + '</g>';
    // the rail
    s += l('M722 92H978', O, 13) + l('M722 92H978', '#D9E0E6', 6) + [742, 958].map((x) => c(x, 92, 7, '#D9E0E6', 3.4)).join('');
    const hook = (x) => l(`M${x} 90V104`, O, 4);
    // a ladle, a whisk, a spatula, an oven glove
    s += hook(780) + p('M776 104H784L783 176H777Z', '#F2785C', 3.4) + p('M762 176H798C798 198 762 198 762 176Z', '#F2785C', 3.4);
    s += hook(828) + p('M823 104H833V140H823Z', '#5E9BD6', 3.4) + `<path d="M828 140C806 156 812 194 828 196C844 194 850 156 828 140ZM828 140C820 158 820 182 828 196C836 182 836 158 828 140Z" fill="none" stroke="${O}" stroke-width="3.4"/>`;
    s += hook(876) + p('M872 104H880V150H872Z', '#A8683A', 3.4) + p('M860 150H892L889 196H863Z', '#FFCE5C', 3.4) + l('M870 162V184M882 162V184', O, 3.4);
    s += hook(928) + p('M906 128C906 104 950 104 950 128L948 182H908L907 160C894 162 888 146 896 140C901 137 906 140 906 144Z', '#6DBE9B', 3.4) + p('M905 180H951V194H905Z', '#FFFDF4', 3.4) + l('M920 124L936 140M936 124L920 140', '#FFFDF4', 3.4);
    return svg(1000, 562.5, s);
  }

  // ---- the worktop (it hides Kyle from the belt down) and the hot plate
  function counter() {
    let s = '<rect y="20" width="1000" height="150" fill="#E6B173"/><rect y="20" width="1000" height="13" fill="#F6D09B"/>' + l('M0 20H1000', O, 4.4);
    s += l('M0 62H1000M0 104H1000', '#CD9654', 3) + l('M150 33V62M420 62V104M700 33V62M250 104V160M610 104V160M880 62V104M80 104V160', '#CD9654', 3);
    s += l('M40 47H96M300 84H352M520 47H590M740 130H800M330 132H384M930 47H966', '#D9A563', 3);
    // the hot plate
    s += f('M720 100C760 112 920 112 962 100C962 92 720 92 720 100Z', '#B57F42', 0.55) + p('M744 60H936C950 60 952 94 936 94H744C728 94 730 60 744 60Z', '#6A6676', 4) + e(840, 62, 98, 14, '#3F3B48', 4) + '<ellipse class="hot" cx="840" cy="62" rx="78" ry="9" fill="#FF8437"/><ellipse class="hot" cx="840" cy="62" rx="48" ry="5" fill="#FFC861"/>' + c(766, 82, 6.4, '#F2785C', 3) + c(786, 82, 6.4, '#FFCE5C', 3);
    return svg(1000, 162.5, s);
  }

  // ---- the cutting board, leaning on the wall (280 x 380)
  const board = () => svg(280, 380, p('M108 58C100 22 118 6 140 6C162 6 180 22 172 58H244C262 58 274 70 274 88V342C274 362 262 374 244 374H36C18 374 6 362 6 342V88C6 70 18 58 36 58Z', '#DDA25B', 5) + c(140, 36, 13, '#F6F6EA', 4.4)
    + f('M36 66H244C258 66 266 74 266 88V336C266 350 258 358 244 358H36C22 358 14 350 14 336V88C14 74 22 66 36 66Z', '#EDBC79') + l('M40 96C90 88 130 104 176 94M60 330C120 322 170 340 236 328M34 200C40 230 34 260 40 284M246 130C240 160 248 190 242 214', '#D9A25C', 3.4));

  // ---- the knife (250 x 70): its edge along the bottom, the handle at the right
  const knife = () => svg(250, 70, p('M4 44C30 14 70 6 158 6V54H14C6 54 1 50 4 44Z', '#DCE5EC', 4) + f('M14 46C40 40 100 40 158 40V52H16C10 52 8 48 14 46Z', '#F9FCFE') + l('M44 24C70 14 110 12 146 12', '#F9FCFE', 4)
    + p('M156 4H172V44H156Z', '#8D99A6', 4) + p('M170 6C196 0 226 2 240 10C248 16 246 34 236 36C216 40 196 34 170 38Z', '#C9483A', 4) + dot(188, 21, 3.6, '#FFE3C2') + dot(208, 21, 3.6, '#FFE3C2') + dot(227, 22, 3.6, '#FFE3C2') + l('M176 11C196 6 216 6 230 10', '#EE8272', 3));

  // ---- the big wooden spoon, handle up (40 x 300); the little tasting spoon, its handle at the left (120 x 36)
  const spoon = () => svg(40, 300, p('M15 4C15 1 25 1 25 4L27 230H13Z', '#D39A56', 4) + p('M20 222C36 222 38 246 36 266C34 288 28 297 20 297C12 297 6 288 4 266C2 246 4 222 20 222Z', '#D39A56', 4) + l('M12 250C10 266 13 280 18 286', '#F0C68C', 4));
  const taster = () => svg(120, 36, p('M4 14H78V21H4C1 21 1 14 4 14Z', '#D39A56', 3.6) + p('M74 17C74 4 92 2 102 4C114 6 118 12 118 17C118 23 114 29 102 31C92 33 74 30 74 17Z', '#D39A56', 3.6) + '<path class="sip" d="M80 17C82 9 94 8 101 9C110 10 113 14 113 17C113 21 110 25 101 26C94 27 82 26 80 17Z" fill="#E9B44C"/>');

  // ---- the pot (280 x 240). The glass runs from x 25 to 255 and y 34 to 222.
  const GLASS = 'M27 36H253V170C253 206 232 222 204 222H76C48 222 27 206 27 170Z';
  const pot = {
    back: () => svg(280, 240, e(140, 36, 118, 17, '#C43D31', 5) + '<ellipse cx="140" cy="37" rx="106" ry="11.5" fill="#7E2119"/>' + f(GLASS, '#EAF7F8', 0.72)),
    front: () => svg(280, 240, '<g class="marks">' + [0, 1, 2, 3, 4].map((i) => l(`M232 ${188 - i * 30}H246`, O, 3.6, 0.5)).join('') + '</g>'
      + l('M42 66C40 110 40 150 46 178', '#fff', 8, 0.75) + l('M58 60C57 74 57 84 57 94', '#fff', 6, 0.6)
      + `<path d="${GLASS}" fill="none" stroke="${O}" stroke-width="5"/>` + p('M64 214H216C214 232 206 236 194 236H86C74 236 66 232 64 214Z', '#E5483B', 5)
      + p('M28 74C6 70 2 90 4 104C6 122 18 128 30 122L30 110C20 112 16 104 16 98C16 88 20 85 29 87Z', '#E5483B', 4.4) + p('M252 74C274 70 278 90 276 104C274 122 262 128 250 122L250 110C260 112 264 104 264 98C264 88 260 85 251 87Z', '#E5483B', 4.4)
      + p('M22 36C22 56 258 56 258 36V46C258 68 22 68 22 46Z', '#E5483B', 5) + l('M40 55C70 62 110 64 150 64', '#FF9A88', 4.4)),
    // the face: which eyes and mouth show is up to the class on it (player.css)
    face: () => svg(120, 90, dot(14, 48, 10, '#FF8F7E', 0.8).replace('<circle', '<circle class="cheek"') + dot(106, 48, 10, '#FF8F7E', 0.8).replace('<circle', '<circle class="cheek"')
      + '<g class="eyes">' + e(38, 26, 14, 17, '#fff', 4) + e(82, 26, 14, 17, '#fff', 4) + '<g class="look">' + dot(40, 28, 7.6, O) + dot(80, 28, 7.6, O) + dot(43, 24.6, 2.6, '#fff') + dot(83, 24.6, 2.6, '#fff') + '</g></g>'
      + '<g class="glad">' + l('M26 30C30 16 46 16 50 30M70 30C74 16 90 16 94 30', O, 6) + '</g>'
      + '<g class="ill">' + l('M28 18L48 34M48 18L28 34M72 18L92 34M92 18L72 34', O, 6) + '</g>'
      + '<g class="m smile">' + l('M40 58C48 70 72 70 80 58', O, 6) + '</g>'
      + '<g class="m wide">' + p('M40 54H80C82 76 72 86 60 86C48 86 38 76 40 54Z', '#7E2119', 4.6) + f('M48 78C54 70 66 70 72 78C68 84 52 84 48 78Z', '#FF7E8E') + '</g>'
      + '<g class="m yum">' + l('M38 56C46 72 74 72 82 56', O, 6) + p('M62 66C64 60 78 58 80 62C84 72 78 82 72 82C64 82 60 74 62 66Z', '#FF7E8E', 4) + '</g>'
      + '<g class="m yuck">' + l('M38 66C44 56 50 72 58 62C64 54 72 72 82 60', O, 6) + p('M52 66C54 62 66 62 67 66C69 78 66 86 60 86C53 86 50 78 52 66Z', '#8FCB5A', 4) + '</g>'),
  };

  root.ChopArt = { scene, counter, board, knife, spoon, taster, pot, O };
})(typeof window !== 'undefined' ? window : globalThis);
