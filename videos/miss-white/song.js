/* Miss White: Kyle's clips, and where things happen in them (seconds into each clip).
   Written by tools/miss_white_clips.py; don't edit by hand. Each is a packed clip (Kyle on top,
   his cut-out underneath: see README.md).
   verses:  the seven takes of the verse. beat: one beat (s); first: the first beat (his first
            word, and the pat with it; the count-in's four ticks come before it); lines: each
            line's stretch [from, to], Miss White, the moon, the ghost, the lamppost: from one
            hand-over to the next (the first from just before his first word, the last till
            after his voice ends). Patting the beat, so a thought line is quiet, pats and all.
   wait:    Kyle still, looping from first to last while the class moves the pictures.
   cues:    what the intro shows, [time, what, picture]. */
window.MISS_WHITE = {
  "intro": {"file":"clips/intro.mp4","dur":50.52,"cues":[[13.4,"rows"],[16.1,"pics"],[20.7,"say"],[31.6,"down",1],[35.4,"up",1],[36.4,"down",2],[38.1,"all-down"],[44.5,"all-up"],[49.6,"hide"]]},
  "verses": [
    {"file":"clips/v1.mp4","dur":10.58,"beat":0.4972,"first":2.278,"lines":[[2.158,4.181],[4.181,6.081],[6.081,8.191],[8.191,10.321]]},
    {"file":"clips/v2.mp4","dur":10.58,"beat":0.4951,"first":2.306,"lines":[[2.181,4.241],[4.241,6.121],[6.121,8.171],[8.171,10.341]]},
    {"file":"clips/v3.mp4","dur":10.58,"beat":0.4928,"first":2.306,"lines":[[2.181,4.211],[4.211,6.071],[6.071,8.111],[8.111,10.321]]},
    {"file":"clips/v4.mp4","dur":10.58,"beat":0.4925,"first":2.303,"lines":[[2.181,4.191],[4.191,6.101],[6.101,8.141],[8.141,10.301]]},
    {"file":"clips/v5.mp4","dur":10.58,"beat":0.4961,"first":2.287,"lines":[[2.167,4.181],[4.181,6.121],[6.121,8.171],[8.171,10.371]]},
    {"file":"clips/v6.mp4","dur":10.58,"beat":0.4962,"first":2.326,"lines":[[2.141,4.231],[4.231,6.141],[6.141,8.191],[8.191,10.361]]},
    {"file":"clips/v7.mp4","dur":10.58,"beat":0.4977,"first":2.291,"lines":[[2.171,4.201],[4.201,6.121],[6.121,8.191],[8.191,10.351]]}
  ],
  "wait": {"file":"clips/wait.mp4","dur":2.6,"first":0,"last":2.56},
  "outro": {"file":"clips/outro.mp4","dur":8.78}
};
