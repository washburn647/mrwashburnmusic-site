/* A MusicXML file someone chose, as a tune. */
import { readPieceFile, parseXML } from '/lesson/score.js';
import { fromXML } from './read.js';

/** { tune, news }: news says, in words, what the tune couldn't keep. Throws, in words, when there's
    no tune in it. */
export async function readTune(file) {
  let doc;
  try { doc = parseXML(await readPieceFile(file)); } catch { throw new Error(`Couldn’t open ${file.name}. It isn’t a MusicXML score.`); }
  try {
    const { tune, lost } = fromXML(doc);
    tune.title ||= file.name.replace(/\.(musicxml|xml|mxl)$/i, '');
    return { tune, news: lost.length ? `Opened a copy without ${lost.length > 1 ? `${lost.slice(0, -1).join(', ')} and ` : ''}${lost.at(-1)}` : '' };
  } catch (e) { throw new Error(`Couldn’t open ${file.name}. ${e.message}.`); }
}
/** What a file box takes. */
export const KINDS = '.musicxml,.xml,.mxl';
