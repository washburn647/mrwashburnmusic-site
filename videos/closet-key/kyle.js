/* Kyle on the stage: standing on the left, as big as the game says (he grows as Mookie gets
   closer to the key, or as the class sings louder). His clips are packed: each frame is Kyle on
   top and his cut-out underneath (white where he is, black where he isn't), and WebGL puts them
   together so the garden shows around him. His last frame stays up between clips.

   const k = ClosetKyle.create(box)    box: the element he stands in
   k.size(s)        0.4 (far) to 1 (close); he glides there
   k.show(clip)     the clip playing now: { name, video() (or null), t(), spec }
   k.hand()         where his hand is on the stage, for the key to fly to
   k.tick(now)      once a frame */
(function (root) {
  'use strict';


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

  function create(box) {
    const canvas = document.createElement('canvas');
    canvas.className = 'kvid';
    box.append(canvas);
    const label = document.createElement('div');
    label.className = 'klabel';
    box.append(label);
    const pack = packer(canvas);
    let clip = null;
    let size = 0.7;
    let want = 0.7;
    let last = performance.now();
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
        // His last filmed frame stays up until the next clip is ready to draw.
        const v = clip?.video?.() || null;
        if (pack && v) pack.draw(v);
      },
    };

    return k;
  }

  root.ClosetKyle = { create };
})(typeof window !== 'undefined' ? window : globalThis);
