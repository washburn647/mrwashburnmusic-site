// No More Pie: where each part starts and ends, in seconds into its clip (made by render.py; see
// the README). song.lines: each of Kyle's 18 lines, when he starts singing it (at) and the gap
// where the class echoes it (echo). ask.at: when Kyle has asked (Again and All done come up).
// minDb: how loud an echo must be to count.
(function () {
  const words = [
    'Oh my,', 'No more pie!', 'Pie’s too sweet,', 'I want a piece of meat.', 'Meat’s too red,',
    'I want a piece of bread.', 'Bread’s too brown,', 'I’m going into town.', 'Town’s too far,',
    'I think I’ll take a car.', 'Car won’t go,', 'I fell and stubbed my toe.', 'Toe gives me pain,',
    'I think I’ll take a train.', 'Train had a wreck,', 'I fell and hurt my neck.', 'Oh my,', 'No more pie!',
  ];
  const at = [3.38, 6.8, 10.13, 13.46, 16.76, 19.99, 23.35, 26.7, 30.05, 33.34, 36.62, 40.08, 43.47, 46.85, 50.24, 53.51, 56.84, 60.17];
  const echoes = [[5.56, 6.75], [8.9, 10.08], [12.27, 13.41], [15.55, 16.71], [18.85, 19.94], [22.14, 23.3], [25.46, 26.65], [28.84, 30.0], [32.16, 33.29], [35.47, 36.57], [38.86, 40.03], [42.25, 43.42], [45.63, 46.8], [48.99, 50.19], [52.29, 53.46], [55.61, 56.79], [58.96, 60.12], [62.26, 63.62]];
  window.NO_MORE_PIE = {
    "intro": {"file": "clips/intro.mp4", "first": 0, "last": 16.48},
    "song": {"file": "clips/song.mp4", "first": 0, "last": 66.05,
      "lines": words.map((w, i) => ({ words: w, at: at[i], echo: echoes[i] }))},
    "ask": {"file": "clips/ask.mp4", "first": 0, "last": 3.17, "at": 2.4},
    "idle": {"file": "clips/idle.mp4", "first": 0, "last": 1.78},
    "outro": {"file": "clips/outro.mp4", "first": 0, "last": 4.07},
    "minDb": -40
  };
})();
