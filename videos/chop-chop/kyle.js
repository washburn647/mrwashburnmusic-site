/* Chop Chop Chippity Chop: Kyle in his kitchen. His clips are packed: each frame is Kyle on top
   and his cut-out underneath (white where he is, black where he isn't), and WebGL puts them
   together so the kitchen shows round him (as Closet Key's do). The last frame stays up until the
   next clip has one, and then fades off it, so he moves from clip to clip without a jump.

   const k = ChopKyle.create(box);  k.draw(video)  once a frame */
(function (root) {
  'use strict';
  const FADE = 180; // ms
  function create(box) {
    const canvas = document.createElement('canvas'), was = document.createElement('canvas');
    was.className = 'was';
    box.append(canvas, was);
    let gl = null;
    try { gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true }); } catch { gl = null; }
    if (!gl) return { draw() { return false; }, clear() {} };
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2((p.x+1.)*.5,(1.-p.y)*.5);gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float;uniform sampler2D t;varying vec2 uv;void main(){float y=clamp(uv.y,.002,.998);vec3 c=texture2D(t,vec2(uv.x,y*.5)).rgb;float a=texture2D(t,vec2(uv.x,.5+y*.5)).g;a=smoothstep(.06,.94,a);gl_FragColor=vec4(c*a,a);}'));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return { draw() { return false; }, clear() {} };
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    let lastV = null, lastT = -1;
    return {
      /* Draws the video's frame, if it has a new one. False when it has none yet (the last stays). */
      draw(v) {
        if (!v || v.readyState < 2 || !v.videoWidth || v.seeking) return false;
        if (v === lastV && v.currentTime === lastT) return true;
        const w = v.videoWidth, h = Math.round(v.videoHeight / 2);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
        else if (lastV && v !== lastV) {
          was.width = w; was.height = h;
          was.getContext('2d').drawImage(canvas, 0, 0);
          was.getAnimations?.().forEach((a) => a.cancel());
          was.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: FADE, easing: 'ease-in-out', fill: 'forwards' });
        }
        lastV = v; lastT = v.currentTime;
        try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); } catch { return false; }
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        return true;
      },
      clear() { lastV = null; lastT = -1; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); was.width = was.width; },
    };
  }
  root.ChopKyle = { create };
})(typeof window !== 'undefined' ? window : globalThis);
