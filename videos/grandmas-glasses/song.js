/* Grandma's Glasses: Kyle's clips, and where things happen in them (seconds into each clip).
   Written by tools/grandmas_glasses_clips.py; don't edit by hand. Each is a packed clip (Kyle on
   top, his cut-out underneath: see README.md).
   verses:  the rhyme, biggest glasses and lowest voice first, teeny tiny and highest last.
            moves: when Kyle starts each motion: Grandma's glasses, hat, arms folded, on her lap;
            Grandpa's glasses, hat, arms folded, just like that.
   asks:    "bigger or smaller?"; words: when he says bigger, and smaller.
   wait:    Kyle waiting, looping from first to last.
   cues:    what the room does in the intro and the outro, [time, what, ...]. */
window.GRANDMAS_GLASSES = {
  "intro": {"file":"clips/intro.mp4","dur":74.87,"cues":[[1.2,"arrive"],[7.1,"g","glasses"],[9.8,"tiny"],[15.6,"size",1],[16.1,"g","glasses"],[21.9,"g","glasses"],[24.7,"g","hat"],[28.1,"g","fold"],[31.4,"g","lap"],[33.8,"p","look"],[36.1,"p","glasses"],[40.5,"p","hat"],[45.4,"p","fold"],[47.6,"p","that"],[53.4,"big"],[53.9,"small"],[55.5,"smaller"],[58.1,"smaller"],[63.5,"tiny"],[67.8,"big"],[68.4,"small"],[73.4,"off"]]},
  "verses": [
    {"file":"clips/v1.mp4","dur":16.62,"moves":[1.13,3.63,5.33,7.68,9.33,11.03,12.83,14.93]},
    {"file":"clips/v2.mp4","dur":17.22,"moves":[1.87,3.87,5.67,7.67,9.67,11.57,13.37,15.47]},
    {"file":"clips/v3.mp4","dur":17.72,"moves":[1.77,3.72,5.47,7.77,9.67,12.12,13.82,15.97]},
    {"file":"clips/v4.mp4","dur":23.59,"moves":[6.24,8.34,10.24,12.69,14.84,17.64,19.44,21.59]}
  ],
  "asks": [
    {"file":"clips/q1.mp4","dur":2.8,"words":[1.43,2.04]},
    {"file":"clips/q2.mp4","dur":3.1,"words":[1.69,2.25]},
    {"file":"clips/q3.mp4","dur":2.87,"words":[1.58,2.36]}
  ],
  "wait": {"file":"clips/wait.mp4","dur":4.3,"first":0,"last":4.26},
  "outro": {"file":"clips/outro.mp4","dur":6.41,"cues":[[0.14,"cheer"],[2.15,"wave"],[3.85,"love"],[4.95,"bye"]]}
};
