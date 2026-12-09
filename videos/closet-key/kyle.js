/* Kyle on the stage: standing on the left, as big as the game says (he grows as Mookie gets
   closer to the key, or as the class sings louder). His clips are packed: each frame is Kyle on
   top and his cut-out underneath (white where he is, black where he isn't), and WebGL puts them
   together so the garden shows around him. Until a clip is filmed, a drawn stand-in acts it out.

   const k = ClosetKyle.create(box)    box: the element he stands in
   k.size(s)        0.4 (far) to 1 (close); he glides there
   k.show(clip)     the clip playing now: { name, video() (or null), t(), spec }
   k.hand()         where his hand is on the stage, for the key to fly to
   k.tick(now)      once a frame */
(function (root) {
  'use strict';

  const BEAT = 0.6;

  /* Draws packed frames (Kyle above, his cut-out below) with the cut-out as see-through. */
  function packer(canvas) {
    let gl = null;
    try { gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }); } catch { gl = null; }
    if (!gl) return null;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2((p.x+1.)*.5,(1.-p.y)*.5);gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float;uniform sampler2D t;varying vec2 uv;void main(){vec3 c=texture2D(t,vec2(uv.x,uv.y*.5)).rgb;float a=texture2D(t,vec2(uv.x,.5+uv.y*.5)).g;a=smoothstep(.06,.94,a);gl_FragColor=vec4(c*a,a);}'));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return {
      draw(v) {
        if (!v || v.readyState < 2 || !v.videoWidth) return false;
        const w = v.videoWidth;
        const h = Math.round(v.videoHeight / 2);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          gl.viewport(0, 0, w, h);
        }
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
        } catch {
          return false;
        }
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        return true;
      },
      clear() {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      },
    };
  }

  /* What the stand-in does in each clip. */
  const POSES = { intro: 'talk', hideIntro: 'talk', wait: 'look', loop: 'play', banjo: 'nod', found: 'cheer', bye: 'wave', nudge: 'ear', warmup: 'loud' };

  function create(box) {
    const canvas = document.createElement('canvas');
    canvas.className = 'kvid';
    box.append(canvas);
    const fig = document.createElement('div');
    fig.className = 'kfigbox';
    fig.innerHTML = root.ClosetArt.kyle();
    box.append(fig);
    const label = document.createElement('div');
    label.className = 'klabel';
    box.append(label);
    const q = (s) => fig.querySelector(s);
    const parts = { body: q('.k-body'), armL: q('.k-arm.l'), armR: q('.k-arm.r'), banjo: q('.k-banjo'), head: q('.k-head'), mouth: q('.k-mouth ellipse'), eyes: q('.k-eyes') };
    const pack = packer(canvas);
    let clip = null;
    let shown = false; // a filmed frame has been drawn
    let size = 0.7;
    let want = 0.7;
    let last = performance.now();
    let armL = 12;
    let armR = -12;
    const k = {
      debug: false,
      size(s) { want = Math.max(0.3, Math.min(1, s)); },
      now: () => size,
      show(c) {
        clip = c;
        label.textContent = k.debug && c && !c.video() ? c.name : '';
      },
      hand: () => [380, 1080 - (1080 - 640) * size],
      tick(now) {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        size += (want - size) * (1 - Math.exp(-dt / 0.22));
        box.style.transform = `scale(${size.toFixed(4)})`;
        const v = clip?.video?.() || null;
        const drawn = !!pack && !!v && pack.draw(v);
        if (drawn) shown = true;
        // A filmed clip that isn't ready yet (just started, or seeking) keeps his last frame up:
        // the drawn stand-in is only for clips with no film, or when video can't play at all.
        const filmed = !!pack && shown && !!clip?.spec?.file && !clip?.failed?.();
        const real = drawn || filmed;
        canvas.style.visibility = real ? 'visible' : 'hidden';
        fig.style.visibility = real ? 'hidden' : 'visible';
        if (!real) act(now / 1000, dt);
      },
    };

    /* The stand-in's moves: arms (degrees from hanging down), head, mouth, the banjo. */
    function act(t, dt) {
      const name = clip?.name || 'wait';
      let pose = POSES[name] || 'look';
      const ct = clip?.t ? clip.t() : t;
      if (name === 'warmup' && clip.spec?.soft && ct >= clip.spec.soft[0] - 1.4) pose = 'soft';
      const beat = (ct / BEAT) % 1;
      let L = 10;
      let R = -10;
      let mouth = 3;
      let tilt = 0;
      let jump = 0;
      if (pose === 'talk') {
        L = 14 + Math.sin(t * 3) * 8;
        R = -18 - Math.sin(t * 2.4 + 1) * 16;
        mouth = 3 + Math.abs(Math.sin(t * 11)) * 9;
      } else if (pose === 'look') {
        L = 8;
        R = -168;
        tilt = Math.sin(t * 0.9) * 8;
      } else if (pose === 'play' || pose === 'nod') {
        L = 58;
        R = 34 + Math.sin(beat * Math.PI * 2) * 10;
        tilt = Math.sin(beat * Math.PI * 2) * 3;
        mouth = pose === 'play' ? 4 + Math.abs(Math.sin(ct * 5.2)) * 10 : 3;
      } else if (pose === 'cheer') {
        L = 160 + Math.sin(t * 9) * 10;
        R = -160 - Math.sin(t * 9) * 10;
        mouth = 14;
        jump = Math.abs(Math.sin(t * 6)) * 30;
      } else if (pose === 'wave') {
        L = 10;
        R = -150 + Math.sin(t * 9) * 18;
        mouth = 3 + Math.abs(Math.sin(t * 8)) * 6;
      } else if (pose === 'ear') {
        L = 10;
        R = -128;
        tilt = 10;
      } else if (pose === 'loud') {
        L = 105 + Math.sin(t * 4) * 6;
        R = -105 - Math.sin(t * 4) * 6;
        mouth = 6 + Math.abs(Math.sin(ct * 5.2)) * 12;
      } else if (pose === 'soft') {
        L = 8;
        R = -150;
        mouth = 2;
        tilt = -4;
      }
      const glide = 1 - Math.exp(-dt / 0.12);
      armL += (L - armL) * glide;
      armR += (R - armR) * glide;
      parts.armL.setAttribute('transform', `translate(148 386) rotate(${armL.toFixed(1)})`);
      parts.armR.setAttribute('transform', `translate(252 386) rotate(${armR.toFixed(1)})`);
      parts.banjo.style.display = pose === 'play' || pose === 'nod' ? '' : 'none';
      parts.head.setAttribute('transform', `rotate(${tilt.toFixed(1)} 200 320)`);
      parts.mouth.setAttribute('ry', mouth.toFixed(1));
      parts.body.setAttribute('transform', `translate(0 ${(-jump).toFixed(1)})`);
    }
    return k;
  }

  root.ClosetKyle = { create };
})(typeof window !== 'undefined' ? window : globalThis);
