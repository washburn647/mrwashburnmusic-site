/* Old Bald Eagle: Kyle's clips, and where things happen in them (seconds into each clip).
   Written by tools/old_bald_eagle_clips.py; don't edit by hand. Each is a packed clip (Kyle on
   top, his cut-out underneath: see README.md).
   verses:  "Old bald eagle", then one to twelve: verses[n] is n eagles'.
   hatch, ask: the ways he asks who's ready to hatch, and how many are flying.
   wait:    Kyle still, looping from first to last.
   music:   the freeze music. parts: [from, to] of each, counted from its first strum; the first is
            the vamp it starts with, the rest can go in any order. clips: Kyle playing each, silent.
   cues:    what the intro shows, [time, what]. fly: "let's fly away", in the outro. */
window.OLD_BALD_EAGLE = {
  "intro": {"file":"clips/intro.mp4","dur":35.54,"cues":[[1.6,"old"],[9.4,"crack"],[11.9,"hatch"],[15.9,"count"],[19.4,"all"],[27.2,"freeze"],[30.0,"catch"],[32.8,"reset"]]},
  "verses": [
    {"file":"clips/v0.mp4","dur":11.18},
    {"file":"clips/v1.mp4","dur":11.18},
    {"file":"clips/v2.mp4","dur":11.18},
    {"file":"clips/v3.mp4","dur":11.14},
    {"file":"clips/v4.mp4","dur":10.91},
    {"file":"clips/v5.mp4","dur":10.81},
    {"file":"clips/v6.mp4","dur":10.91},
    {"file":"clips/v7.mp4","dur":10.98},
    {"file":"clips/v8.mp4","dur":11.28},
    {"file":"clips/v9.mp4","dur":11.24},
    {"file":"clips/v10.mp4","dur":11.24},
    {"file":"clips/v11.mp4","dur":11.41},
    {"file":"clips/v12.mp4","dur":11.38}
  ],
  "hatch": [
    {"file":"clips/hatch1.mp4","dur":2.77},
    {"file":"clips/hatch2.mp4","dur":2.67},
    {"file":"clips/hatch3.mp4","dur":3.8},
    {"file":"clips/hatch4.mp4","dur":3.87}
  ],
  "ask": [
    {"file":"clips/ask1.mp4","dur":3.17},
    {"file":"clips/ask2.mp4","dur":2.5},
    {"file":"clips/ask3.mp4","dur":3.27},
    {"file":"clips/ask4.mp4","dur":2.44},
    {"file":"clips/ask5.mp4","dur":2.74}
  ],
  "wait": {"file":"clips/wait.mp4","dur":3.0,"first":0,"last":2.96},
  "all": {"file":"clips/all.mp4","dur":11.98},
  "music": { "parts": [[0.0,4.11],[4.11,15.19],[15.19,26.17],[26.17,39.0],[39.0,56.44],[56.44,71.92],[71.92,82.51],[82.51,98.35]],
    "clips": [
      {"file":"clips/m0.mp4","dur":4.14},
      {"file":"clips/m1.mp4","dur":11.11},
      {"file":"clips/m2.mp4","dur":11.01},
      {"file":"clips/m3.mp4","dur":12.85},
      {"file":"clips/m4.mp4","dur":17.45},
      {"file":"clips/m5.mp4","dur":15.48},
      {"file":"clips/m6.mp4","dur":10.61},
      {"file":"clips/m7.mp4","dur":15.85}
    ] },
  "outro": {"file":"clips/outro.mp4","dur":5.67,"fly":3.0}
};
