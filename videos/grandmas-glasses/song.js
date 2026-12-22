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
  "intro": {"file":"clips/intro.mp4","dur":60.83,"cues":[[1.2,"arrive"],[6.38,"g","glasses"],[8.52,"tiny"],[13.57,"size",1],[14.07,"g","glasses"],[17.7,"g","glasses"],[20.5,"g","hat"],[23.01,"g","fold"],[25.16,"g","lap"],[26.94,"p","look"],[28.61,"p","glasses"],[32.39,"p","hat"],[35.7,"p","fold"],[37.2,"p","that"],[42.17,"big"],[42.67,"small"],[44.27,"smaller"],[46.47,"smaller"],[51.38,"tiny"],[54.47,"big"],[55.07,"small"],[59.36,"off"]]},
  "verses": [
    {"file":"clips/v1.mp4","dur":16.62,"moves":[1.13,3.63,5.33,7.68,9.33,11.03,12.83,14.93]},
    {"file":"clips/v2.mp4","dur":17.22,"moves":[1.87,3.87,5.67,7.67,9.67,11.57,13.37,15.47]},
    {"file":"clips/v3.mp4","dur":17.72,"moves":[1.77,3.72,5.47,7.77,9.67,12.12,13.82,15.97]},
    {"file":"clips/v4.mp4","dur":23.02,"moves":[6.24,8.34,10.24,12.69,14.28,17.08,18.88,21.03]}
  ],
  "asks": [
    {"file":"clips/q1.mp4","dur":2.8,"words":[1.43,2.04]},
    {"file":"clips/q2.mp4","dur":3.1,"words":[1.69,2.25]},
    {"file":"clips/q3.mp4","dur":2.87,"words":[1.58,2.36]}
  ],
  "wait": {"file":"clips/wait.mp4","dur":4.3,"first":0,"last":4.26},
  "outro": {"file":"clips/outro.mp4","dur":6.41,"cues":[[0.14,"cheer"],[2.15,"wave"],[3.85,"love"],[4.95,"bye"]]}
};
