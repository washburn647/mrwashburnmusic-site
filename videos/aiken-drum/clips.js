// Aiken Drum: the clips and the picture choices.
// A clip with no file plays as a stand-in (a grey figure), for testing the flow.
// first/last: where the music starts and where it hands back to the instrumental (seconds).
// Each take's own beat: one bar of banjo in (two for the make-your-own, where Kyle talks), one bar out, no final strum.
// bar: the take's bar length in seconds.
// pop: when the picture appears, in seconds into the clip (when the food is sung).
// Verse clips are named <part>_0, _1, _2 (the ideas, in order) and <part>_own (left blank).
window.AIKEN = {
  beat: 0.6036, barBeats: 4,
  clips: {
    talk: {file: "clips/talk.mp4", dur: 63.3},
    music: {file: "clips/music.mp4", dur: 22.0, first: 4.111, last: 18.694, bar: 2.4304},
    chorus: {file: "clips/chorus.mp4", dur: 22.1, first: 3.852, last: 18.147, bar: 2.3824},
    head_0: {file: "clips/head_0.mp4", dur: 22.0, first: 3.824, last: 18.119, bar: 2.3824, pop: 7.76},
    head_1: {file: "clips/head_1.mp4", dur: 22.2, first: 3.406, last: 17.773, bar: 2.3944, pop: 7.39},
    head_2: {file: "clips/head_2.mp4", dur: 21.9, first: 4.164, last: 18.444, bar: 2.3800, pop: 8.05},
    head_own: {file: "clips/head_own.mp4", dur: 21.9, first: 1.644, last: 18.371, bar: 2.3896, pop: 7.97},
    body_0: {file: "clips/body_0.mp4", dur: 22.1, first: 3.862, last: 18.178, bar: 2.3860, pop: 7.71},
    body_1: {file: "clips/body_1.mp4", dur: 21.9, first: 4.048, last: 18.436, bar: 2.3980, pop: 7.86},
    body_2: {file: "clips/body_2.mp4", dur: 21.9, first: 4.023, last: 18.274, bar: 2.3752, pop: 7.97},
    body_own: {file: "clips/body_own.mp4", dur: 21.9, first: 1.658, last: 18.360, bar: 2.3860, pop: 7.98},
    arms_0: {file: "clips/arms_0.mp4", dur: 22.0, first: 3.727, last: 18.036, bar: 2.3848, pop: 7.74},
    arms_1: {file: "clips/arms_1.mp4", dur: 21.7, first: 4.026, last: 18.357, bar: 2.3884, pop: 7.96},
    arms_2: {file: "clips/arms_2.mp4", dur: 21.7, first: 3.952, last: 18.247, bar: 2.3824, pop: 7.78},
    arms_own: {file: "clips/arms_own.mp4", dur: 21.7, first: 0.948, last: 17.700, bar: 2.3932, pop: 7.39},
    legs_0: {file: "clips/legs_0.mp4", dur: 22.0, first: 3.450, last: 17.745, bar: 2.3824, pop: 7.39},
    legs_1: {file: "clips/legs_1.mp4", dur: 21.8, first: 3.422, last: 17.759, bar: 2.3896, pop: 7.39},
    legs_2: {file: "clips/legs_2.mp4", dur: 21.8, first: 3.448, last: 17.728, bar: 2.3800, pop: 7.39},
    legs_own: {file: "clips/legs_own.mp4", dur: 22.2, first: 1.630, last: 18.312, bar: 2.3832, pop: 7.96},
    hair_0: {file: "clips/hair_0.mp4", dur: 22.1, first: 3.438, last: 17.805, bar: 2.3944, pop: 7.39},
    hair_1: {file: "clips/hair_1.mp4", dur: 22.0, first: 4.048, last: 18.472, bar: 2.4040, pop: 7.97},
    hair_2: {file: "clips/hair_2.mp4", dur: 21.9, first: 4.026, last: 18.378, bar: 2.3920, pop: 7.96},
    hair_own: {file: "clips/hair_own.mp4", dur: 22.1, first: 1.686, last: 18.472, bar: 2.3980, pop: 8.0},
    hands_0: {file: "clips/hands_0.mp4", dur: 21.9, first: 3.975, last: 18.415, bar: 2.4067, pop: 7.88},
    hands_1: {file: "clips/hands_1.mp4", dur: 22.1, first: 4.052, last: 18.353, bar: 2.3836, pop: 7.99},
    hands_2: {file: "clips/hands_2.mp4", dur: 22.1, first: 4.042, last: 18.409, bar: 2.3944, pop: 7.97},
    hands_own: {file: "clips/hands_own.mp4", dur: 22.1, first: 1.634, last: 18.361, bar: 2.3896, pop: 7.96},
    feet_0: {file: "clips/feet_0.mp4", dur: 21.9, first: 3.487, last: 17.882, bar: 2.3992, pop: 7.39},
    feet_1: {file: "clips/feet_1.mp4", dur: 21.7, first: 4.024, last: 18.232, bar: 2.3680, pop: 7.97},
    feet_2: {file: "clips/feet_2.mp4", dur: 21.7, first: 3.345, last: 17.582, bar: 2.3728, pop: 7.39},
    feet_own: {file: "clips/feet_own.mp4", dur: 21.7, first: 1.680, last: 18.273, bar: 2.3704, pop: 7.99},
    end: {file: "clips/end.mp4", dur: 27.1, first: 1.17, last: 27.1},
  },
  // Sung in this order. Pictures are in pics/ (w, h: their size in pixels).
  parts: [
    { id: 'head', ideas: [ { name: 'apple', img: 'apple.png', w: 520, h: 463 }, { name: 'pizza', img: 'pizza.png', w: 520, h: 470 }, { name: 'basketball', img: 'basketball.png', w: 510, h: 510 } ] },
    { id: 'body', ideas: [ { name: 'taco', img: 'taco.png', w: 520, h: 424 }, { name: 'racecar', img: 'racecar.png', w: 520, h: 196 }, { name: 'onion', img: 'onion.png', w: 520, h: 517 } ] },
    { id: 'arms', ideas: [ { name: 'hotdog', img: 'hotdog.png', w: 213, h: 520 }, { name: 'guitar', img: 'guitar.png', w: 193, h: 520 }, { name: 'pencil', img: 'pencil.png', w: 41, h: 520 } ] },
    { id: 'legs', ideas: [ { name: 'hockey stick', img: 'hockey-stick.png', w: 110, h: 520 }, { name: 'crayon', img: 'crayon.png', w: 43, h: 398 }, { name: 'violin', img: 'violin.png', w: 185, h: 520 } ] },
    { id: 'hair', ideas: [ { name: 'spaghetti', img: 'spaghetti.png', w: 680, h: 600 }, { name: 'macaroni', img: 'macaroni.png', w: 680, h: 600 }, { name: 'cotton candy', img: 'cotton-candy.png', w: 680, h: 600 } ] },
    { id: 'hands', ideas: [ { name: 'cookie', img: 'cookie.png', w: 520, h: 389 }, { name: 'soccer ball', img: 'soccer-ball.png', w: 520, h: 520 }, { name: 'dirty sock', img: 'dirty-sock.png', w: 222, h: 520 } ] },
    { id: 'feet', ideas: [ { name: 'ice cream', img: 'ice-cream.png', w: 516, h: 520 }, { name: 'bowling ball', img: 'bowling-ball.png', w: 483, h: 483 }, { name: 'cucumber', img: 'cucumber.png', w: 520, h: 153 } ] },
  ],
};
