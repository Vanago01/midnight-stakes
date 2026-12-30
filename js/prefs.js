// How you like to play at the tables. ui.js fills this from your settings, the games read it.
export const prefs = {
  timer: 'on',      // 'on' | 'relaxed' | 'off'
  fast: false,      // fast dealing
  repeat: false,    // put the last bet down again by itself
  stand: false,     // stand on 17 and more by itself (blackjack)
  quick: false,     // short slot spins
  big: true,        // auto spin stops on a big win
  floor: 0,         // auto spin stops below this many chips; 0: no limit
  drawer: false,    // the quest drawer was left open
};
// Seconds to bet or to answer; 0: no limit.
export const seconds = (turn, long = 15) => (prefs.timer === 'off' ? 0 : prefs.timer === 'relaxed' ? 30 : turn ? long : 15);
let keep = () => {};
export const onKeep = f => { keep = f; };
export function choose(k, v) { prefs[k] = v; keep(); }
export function fillPrefs(o) {
  for (const k in prefs) if (o && typeof o[k] === typeof prefs[k]) prefs[k] = o[k];
  if (!['on', 'relaxed', 'off'].includes(prefs.timer)) prefs.timer = 'on'; if (!(prefs.floor >= 0)) prefs.floor = 0; return prefs;
}