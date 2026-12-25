// Remembers how far the page got, so a phone that closed the page tells us where, and the page does not load itself again and again.
// A normal goodbye clears the note. A browser that stops the page gives no goodbye, so the note stays.
// After some calm seconds in the menu or in a match the start was good, and the note goes too: people also swipe the app away.
const createBoot = (store, key = 'czuczor-start', later = (f, ms) => setTimeout(f, ms)) => {
  const io = f => { try { return f(); } catch (e) { return null; } }; // private windows can refuse storage: then there is simply no note
  const NAMES = { map: 'the map', engine: 'the lights', upload: 'the map on the graphics chip', players: 'the players and guns', pictures: 'the pictures', shaders: 'the light programs', reflections: 'the reflections', first: 'the first live picture', menu: 'the menu', match: 'the match' }, CALM = { menu: 6000, match: 12000 };
  const failed = io(() => store.getItem(key)); let now = null, away = false;
  const write = () => { if (now) io(() => away ? store.removeItem(key) : store.setItem(key, now)); }; // before the first step, the note of the last visit must stay
  return {
    failed: failed && NAMES[failed] ? failed : null, where: NAMES[failed] || null,
    step(s) { now = s; write(); if (CALM[s]) later(() => { if (now === s) this.clear(); }, CALM[s]); },
    hidden(on) { away = on; write(); }, // a page in the background may be closed at any time, and that is no fault
    clear() { now = null; io(() => store.removeItem(key)); }
  };
};
if (typeof module !== 'undefined') module.exports = createBoot;
