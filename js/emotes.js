// Emotes: small acts you and the guests can put on. Each one only moves the target pose, so it flows in and out of whatever the body was doing.
import { TAU, clamp, lerp, smooth } from './util.js';
import { HIP_Y, THIGH, SHIN } from './body.js';

// name, how long it lasts, feet: needs both feet on the floor, both: needs both hands, icon: drawn on a 24 x 24 grid
export const EMOTES = [
  { id: 'wave', name: 'Wave', dur: 2.6, icon: 'M7.5 12.5V6.8a1.3 1.3 0 0 1 2.6 0V11M10.100 10.500V5.100a1.300 1.300 0 0 1 2.600 0V10.500M12.700 10.700V6a1.300 1.300 0 0 1 2.600 0V12M15.300 12V8.500a1.300 1.300 0 0 1 2.600 0V14.500a6 6 0 0 1-6 6c-2.700 0-4.200-1.300-5.500-3.500L4 13.200c-.9-1.600 1-2.800 2.200-1.600L7.500 13M19.500 4.500c1 .9 1.600 2 1.700 3.400M17.600 2.600c1.900.6 3.500 1.900 4.400 3.600' },
  { id: 'clap', name: 'Clap', dur: 3.4, both: 1, icon: 'M6 13.500l-1.600-2.700M4 15l4.800 5.200c2.600 2.300 6 1.600 8.200-.6 2-2 2.400-4 2-6.600l-.8-5c-.3-1.500-2.300-1.300-2.300.200l.1 3.300-5-6c-1-1.100-2.600.1-1.700 1.300l3.300 4.200-4.400-4.600c-1.100-1-2.500.4-1.600 1.500l4.100 4.700-3.600-3.200c-1.100-.9-2.300.5-1.400 1.500l3 3M9.500 2v2M13 1.800l-.6 1.900M5.800 3.200l1 1.700' },
  { id: 'cheer', name: 'Cheer', dur: 2.8, icon: 'M12 9.500a2.700 2.700 0 1 0 0-5.400 2.700 2.700 0 0 0 0 5.400zM4 3.500l3.500 7.300L12 12.500l4.500-1.700L20 3.500M12 12.500V17M12 17l-3 5M12 17l3 5' },
  { id: 'yes', name: 'Yes!', dur: 1.9, icon: 'M8 11V7.200a1.500 1.500 0 0 1 3 0V10M11 9.500V6.200a1.500 1.500 0 0 1 3 0V10M14 9.500V7a1.500 1.500 0 0 1 3 0v6c0 3-1.300 4.500-2 5.500V22H9v-3.500C7.300 17 5 15 5 12.800V9.500a1.500 1.500 0 0 1 3 0V12h4M3 4.500L5 6M20.500 4.500l-2 1.500M12 1.500V4' },
  { id: 'laugh', name: 'Laugh', dur: 3.2, icon: 'M12 21.500a9.500 9.500 0 1 0 0-19 9.500 9.500 0 0 0 0 19zM6.500 13h11c-.4 3.300-2.600 5.200-5.500 5.200S6.900 16.300 6.500 13zM6.800 9.300c.7-1 2.300-1 3 0M14.200 9.300c.7-1 2.300-1 3 0' },
  { id: 'kiss', name: 'Blow a kiss', dur: 2.3, icon: 'M12 20.500C7.500 16.600 4 13.500 4 9.500 4 7 5.900 5 8.300 5c1.500 0 2.900.8 3.700 2.100C12.800 5.800 14.200 5 15.700 5 18.100 5 20 7 20 9.500c0 4-3.500 7.100-8 11z' },
  { id: 'shrug', name: 'Shrug', dur: 2, icon: 'M12 8.500a2.700 2.700 0 1 0 0-5.400 2.700 2.700 0 0 0 0 5.400zM2.500 9.500l3.700 4.300 2.600-2.300c2-1 4.400-1 6.400 0l2.600 2.300 3.700-4.300M8.800 12v9.500M15.200 12v9.500M1.800 7.500l1.500 2M22.200 7.500l-1.500 2' },
  { id: 'toast', name: 'Raise a glass', dur: 2.8, icon: 'M7 2.500h10l-1 7a4 4 0 0 1-8 0zM12 13.500V21M8.500 21.500h7M7.600 6.500h8.800M20 3l1.500-1M20.500 6.500h2M4 3L2.500 2' },
  { id: 'bow', name: 'Bow', dur: 2.6, feet: 1, icon: 'M6.500 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM9.500 9.500c3 .2 5.500 1.300 7 3.500V22M13.500 14.500L12 22M9.800 10.500l-1.300 5 3-1.500' },
  { id: 'dance', name: 'Dance', dur: 9, feet: 1, icon: 'M13 6.500a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600zM5 6l4.500 3.500 4 .3 4.500-3M9.500 9.500l1.200 5L7 21.500M13.500 9.800l.2 4.700 4 2.500-1 4.500M20 11.500v4a1.300 1.300 0 1 1-1-1.200M20 11.500l2 .8' },
];
export const EMOTE = Object.fromEntries(EMOTES.map(e => [e.id, e]));

// Bend both knees so the hips come down by `drop` metres and the feet stay flat where they are.
function bend(P, drop) { const T = P.tgt, a = Math.acos(clamp(1 - Math.max(0, drop) / (THIGH + SHIN), .4, 1)); T.hy -= drop; for (const k of ['L', 'R']) { T[k][0] += a; T[k][1] += a * 2; T[k][2] -= a; } }
// A point given for somebody standing upright, moved along with a body that leans forward.
const LEAN = [0, 0]; function leaning(P, y, z) { const a = P.cur.lean + P.cur.spine * .6, h = y - HIP_Y; LEAN[0] = P.cur.hy + h * Math.cos(a) - z * Math.sin(a); LEAN[1] = h * Math.sin(a) + z * Math.cos(a); return LEAN; }

/* Play one emote on a person. e: { id, t }. o.busy: [left, right] hands that hold something, o.near: seen from their own eyes, o.move: they are walking.
   x is always counted outwards from the middle, so the same act works with either hand. */
export function play(P, e, dt, o = {}) {
  const E = EMOTE[e.id], T = P.tgt, busy = o.busy || [], S = busy[1] && !busy[0] ? 1 : -1, t = e.t += dt, D = E.dur, w = smooth(0, .22, t) * (1 - smooth(D - .3, D, t)); if (t >= D) return false;
  const own = o.near ? 1 : 0, set = (s, x, y, z, f, n, pole) => { if (busy[s > 0 ? 0 : 1]) return; const [Y, Z] = leaning(P, y - own * .1, z + own * .12); P.arm(s, s * x, Y, Z, [s * f[0], f[1], f[2]], [s * n[0], n[1], n[2]], pole ? [s * pole[0], pole[1], pole[2]] : undefined); if (s > 0) P.busyL = true; else P.busyR = true; }, fist = (s, k) => { const i = s > 0 ? 0 : 1; if (!busy[i]) P.want[i] = Math.max(P.want[i], k * w); };
  P.handRate = 13; if (w < .5 && t > D / 2) return true; // the arms are already on their way back
  switch (e.id) {
    case 'wave': { const q = Math.sin(t * 10.5); set(S, .36 + q * .035, 1.6, .2, [q * .42 + .06, 1, .02], [0, .05, 1], [.9, -.7, -.15]); T.roll -= S * .02; P.glad = P.t + .3; break; }
    case 'clap': { P.handRate = 24; const a = Math.abs(Math.sin(t * 9.4)); for (const s of [1, -1]) set(s, .028 + .1 * a, 1.27 + (s > 0 ? .01 : 0), .36, [-.16, .72, .62], [-1, 0, .12], [.85, -.8, -.2]); if (busy[0] || busy[1]) set(S, .02 + .07 * a, 1.2, .3, [-.5, .4, .8], [-1, 0, 0], [.8, -.8, -.2]); T.hp = -.03; P.glad = P.t + .3; break; }
    case 'cheer': { P.handRate = 17; const q = Math.abs(Math.sin(t * 6.2)); for (const s of [1, -1]) set(s, .29 + .03 * q, 1.82 + .07 * q, .1, [.12, 1, .06], [-.2, 0, 1], [1, -.1, -.35]); fist(1, 2); fist(-1, 2); if (!o.move && !o.seat) bend(P, .05 * (1 - q)); T.hp = -.2; T.spine -= .05; P.glad = P.t + .3; P.speak = P.t + .2; break; }
    case 'yes': { P.handRate = 22; const u = smooth(.1, .42, t), d = smooth(.45, .62, t), r = d * Math.exp(-(t - .62) * 5) * Math.sin((t - .5) * 16) * .03; set(S, lerp(.27, .24, d), lerp(lerp(1.1, 1.62, u), 1.17, d) + (d >= 1 ? r : 0), lerp(lerp(.2, .24, u), .2, d), [-.12, lerp(1, .72, d), lerp(.1, .7, d)], [-1, 0, .1], [.6, -1, -.5]); fist(S, 2); if (!o.move && !o.seat) bend(P, .06 * d * (1 - smooth(1.1, 1.6, t))); T.lean += .09 * d; T.hp = .1 * d; P.glad = P.t + .3; if (t > .42 && t < 1.1) P.speak = P.t + .15; break; }
    case 'laugh': { const q = Math.sin(t * 15) * Math.exp(-((t % 1.5) * .9)); set(S, .06, 1.13 + q * .008, .2, [-.95, .12, .12], [0, .08, -1], [1, -.5, -.3]); T.spine += .02 + q * .035 + .07 * Math.sin(t * 2.2); T.lean += -.05 + .07 * Math.sin(t * 2.2 + .4); T.hp = -.22 + q * .05 + .16 * Math.sin(t * 2.2); P.glad = P.t + .3; P.speak = P.t + .2; break; }
    case 'kiss': { const u = smooth(.05, .4, t) * (1 - smooth(.85, 1.15, t)), a = smooth(.85, 1.25, t), z = .24; if (a < .02) set(S, lerp(.2, .055, u), lerp(1.2, 1.512, u), z - .03 * u, [lerp(.2, -.18, u), .95, lerp(.4, -.18, u)], [-.1, .1, -1], [.8, -.9, -.1]); else set(S, lerp(.055, .2, a), lerp(1.512, 1.4, a), lerp(z - .03, .47, a), [lerp(-.18, .12, a), lerp(.95, .4, a), lerp(-.18, 1, a)], [-.1, lerp(.1, 1, a), lerp(-1, -.3, a)], [.8, -.9, -.1]); T.hp = .06 * u - .1 * a; P.glad = P.t + .3; break; }
    case 'shrug': { const u = smooth(.05, .4, t); for (const s of [1, -1]) set(s, lerp(.27, .39, u), lerp(1, 1.2, u), lerp(.1, .22, u), [.62, .3 * u, .72], [.1, 1, -.1], [.45, -1, -.35]); T.hp = .05; T.hyaw = Math.sin(t * 5) * .22; T.spine -= .02; T.roll += .035; break; }
    case 'toast': { const u = smooth(.05, .55, t), s = busy[0] ? 1 : busy[1] ? -1 : S, [Y, Z] = leaning(P, lerp(1.13, 1.52, u) - own * .12, lerp(.27, .4, u) + own * .08); P.arm(s, s * lerp(.19, .17, u), Y, Z, [-s * .55, .1, .82], [-s * .8, 0, -.6], [s * .8, -.8, -.1]); if (s > 0) P.busyL = true; else P.busyR = true; T.hp = -.12 * u; P.glad = P.t + .3; if (t > .5 && t < 1.2) P.speak = P.t + .15; break; }
    case 'bow': { const u = smooth(.12, .8, t) * (1 - smooth(1.55, 2.25, t)); T.lean += .56 * u; T.spine += .34 * u; T.hz -= .1 * u; T.hp = .3 * u; set(S, .05, 1.25, .175, [-.95, .22, .1], [0, .05, -1], [1, -.45, -.1]); set(-S, lerp(.27, .42, u), lerp(.92, 1.02, u), lerp(.05, -.16, u), [.5, -.75, -.3], [-.5, -.5, .5], [.5, -.1, -1]); break; }
    case 'dance': {
      const b = t * TAU * .7, side = Math.sin(b), hop = Math.abs(Math.cos(b)), k = smooth(0, .6, t) * (1 - smooth(D - .6, D, t)), turn = Math.floor(t / 2.86) % 2; P.handRate = 15; T.hx = .055 * side * k; T.roll += -.075 * side * k; T.twist += .2 * Math.sin(b + .5) * k; T.spine += .05 * Math.sin(b * 2) * k; bend(P, (.022 + .035 * hop) * k); T.hyaw = -.12 * side; T.hp = .05 * Math.sin(b * 2);
      // the weight goes from one foot to the other: the free heel comes up
      for (const [n, s] of [['L', 1], ['R', -1]]) { const up = Math.max(0, -side * s) * k; T[n][0] += .24 * up; T[n][1] += .5 * up; T[n][2] += .16 * up; }
      if (turn) for (const s of [1, -1]) { const q = Math.sin(b * 2 + (s > 0 ? 0 : Math.PI)); set(s, .29, 1.6 + q * .08, .2, [-.1, 1, .12], [-.2, 0, 1], [1, -.45, -.2]); } else for (const s of [1, -1]) { const q = Math.sin(b + (s > 0 ? .4 : -.4)); set(s, .24 + .06 * q * s, 1.16 + .09 * Math.sin(b * 2 + (s > 0 ? 0 : 1.6)), .3, [-.32, .3, .9], [-.9, -.3, 0], [.9, -.7, -.4]); }
      fist(1, .9); fist(-1, .9); P.glad = P.t + .3; break; }
  }
  return true;
}

// How people around you answer. most: how many join in; act: what they do; say: what the nearest one says.
export const ANSWERS = {
  wave: { most: 2, act: 'wave', say: ['Hello there!', 'Good evening!', 'Hey, good to see you.', 'Having a good night?'] },
  clap: { most: 5, act: 'clap', say: ['Bravo!', 'Well done!', 'That deserves a round of applause.'] },
  cheer: { most: 5, act: 'cheer', say: ['Woo!', 'That is the spirit!', 'Somebody is having fun!'] },
  yes: { most: 2, act: 'clap', say: ['Nice one!', 'Good for you!', 'I want some of that luck.'] },
  laugh: { most: 3, act: 'laugh', say: ['What is so funny?', 'Oh, tell me the joke.', 'Now I have to laugh too.'] },
  kiss: { most: 1, act: 'kiss', say: ['Oh, stop it.', 'Well, hello.', 'You are sweet.'] },
  shrug: { most: 1, act: 'shrug', say: ['Who knows.', 'That is gambling for you.', 'Beats me.'] },
  toast: { most: 5, act: 'toast', say: ['Cheers!', 'To good luck!', 'Your health!'] },
  bow: { most: 1, act: 'bow', say: ['How charming.', 'Such manners.', 'The pleasure is mine.'] },
  dance: { most: 3, act: 'dance', rest: 'clap', say: ['Nice moves!', 'Now it is a party.', 'Teach me that one.'] },
};
