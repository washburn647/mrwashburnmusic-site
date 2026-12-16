// No More Pie: where each part starts and ends, in seconds into its clip (made by render.py; see
// the README). song.echoes: the gaps where the class echoes each of Kyle's 18 lines.
// ask.at: when Kyle has asked (Again and All done come up). minDb: how loud an echo must be to count.
window.NO_MORE_PIE = {
  "intro": {"file": "clips/intro.mp4", "first": 0, "last": 19.05},
  "song": {"file": "clips/song.mp4", "first": 0, "last": 68.2, "echoes": [[7.36, 8.55], [10.7, 11.88], [14.07, 15.21], [17.35, 18.51], [20.65, 21.74], [23.94, 25.1], [27.26, 28.45], [30.64, 31.8], [33.96, 35.09], [37.27, 38.37], [40.66, 41.83], [44.05, 45.22], [47.43, 48.6], [50.79, 51.99], [54.09, 55.26], [57.41, 58.59], [60.76, 61.92], [64.06, 65.42]]},
  "ask": {"file": "clips/ask.mp4", "first": 0, "last": 6.27, "at": 4.6},
  "idle": {"file": "clips/idle.mp4", "first": 0, "last": 1.78},
  "outro": {"file": "clips/outro.mp4", "first": 0, "last": 8.68},
  "minDb": -40
};
