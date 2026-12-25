/* A MIDI keyboard, where the browser can hear one (Chrome, Edge and Firefox; not Safari, so not an
   iPad). */
export const here = () => !!navigator.requestMIDIAccess;
/** Whether he has already let the page listen, so it can again without asking. */
export const allowed = async () => { try { return (await navigator.permissions.query({ name: 'midi' })).state === 'granted'; } catch { return false; } };

/** Listens to every one that's plugged in, now or later: down(key, when) and up(key, when), a key being
    its number (60 is middle C). Returns { names(), stop() }. */
export async function listen(down, up) {
  const access = await navigator.requestMIDIAccess();
  const heard = ({ data: [kind, key, how], timeStamp }) => {
    const on = kind >> 4 === 9 && how > 0;
    if (on) down(key, timeStamp); else if (kind >> 4 === 9 || kind >> 4 === 8) up(key, timeStamp);
  };
  const plug = () => access.inputs.forEach((x) => { x.onmidimessage = heard; });
  plug();
  access.onstatechange = plug;
  return {
    names: () => [...access.inputs.values()].filter((x) => x.state === 'connected').map((x) => x.name),
    stop() { access.onstatechange = null; access.inputs.forEach((x) => { x.onmidimessage = null; }); },
  };
}
