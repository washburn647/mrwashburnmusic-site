/* Kyle's recordings for spots around the site: the studio Recorder's Miscellaneous section
   (/studio/record/), published with his voice takes as misc/<spot id>. A page plays one by
   the id shown on its card:

     import { recording } from '/assets/sounds/recordings.js';
     const welcome = await recording('welcome');   // null until it's recorded and published
     if (welcome) welcome.play();                  // resolves to stop() */

import { takes, now } from './samples.js';

let voice = null;

export async function recording(id) {
  voice ||= takes('kyle').catch(() => null);
  const kyle = await voice;
  const cue = `misc/${id}`;
  if (!kyle?.hasCue(cue)) return null;
  return { play: ({ vol = 1, dest } = {}) => kyle.cue(cue, now() + 0.05, { vol, dest }) };
}
