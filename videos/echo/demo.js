/* A stand-in echo song for trying the player before anything is filmed: every clip is a card
   that sings its tones. A real song lists its filmed clips' files here instead. */
window.ECHO_SONG = {
  clips: {
    intro: { dur: 2 },
    call_1: { tones: ['G4', 'E4'] },
    call_2: { tones: ['G4', 'G4', 'E4'] },
    call_3: { tones: ['G4', 'E4', 'G4', 'G4', 'E4'], beat: 0.4 },
    great: { dur: 1.5 },
    louder: { dur: 1.5 },
    again: { dur: 1.5 },
    onward: { dur: 1.5 },
    end: { dur: 2 },
  },
  steps: [
    { clip: 'intro' },
    { clip: 'call_1', echo: { notes: ['G4', 'E4'] }, great: 'great', louder: 'louder', again: 'again', onward: 'onward' },
    { clip: 'call_2', echo: { notes: ['G4', 'G4', 'E4'] }, great: 'great', louder: 'louder', again: 'again', onward: 'onward' },
    { clip: 'call_3', echo: { notes: ['G4', 'E4', 'G4', 'G4', 'E4'], for: 3.2 }, great: 'great', louder: 'louder', again: 'again', onward: 'onward' },
    { clip: 'end' },
  ],
};
