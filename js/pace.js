// Keeps the game smooth: draws the scene a little less finely when frames take too long, and finely again when there is room.
// It never guesses what is slow. It lowers the sharpness, looks whether that helped, and puts it back if it did not.
const SLOW = 19, FAST = 17.6;
export class Pace {
  constructor() { this.n = this.t = this.smooth = this.fail = this.from = this.rest = this.up = this.block = this.ms = 0; this.span = 12; this.start = null; this.place = ''; }
  // One frame of dt seconds. place: where the player is; a new place gets a fresh start. Returns the new sharpness, or 0 for no change.
  frame(dt, ratio, floor, top, place) {
    this.n++; this.t += dt; if (this.t < 1) return 0; const ms = this.ms = this.t / this.n * 1000; this.n = this.t = 0; this.rest--; this.up--; this.block--;
    if (place !== this.place) { this.place = place; this.block = this.from = this.fail = 0; this.span = 12; this.start = null; }
    if (ms <= SLOW) {
      this.from = this.fail = 0; this.start = null; if (ms > FAST) return 0; this.span = 12; if (ratio > top - .02 || this.rest > 0) return 0;
      if (++this.smooth <= (ms < 12 ? 1 : 4)) return 0; this.smooth = 0; this.up = 5; return Math.min(top, ratio * (ms < 12 ? 1.2 : 1.1));
    }
    this.smooth = 0; if (this.up > 0) this.rest = 25; if (this.block > 0) return 0; const low = ratio <= floor + .01, s = this.start;
    if (this.from) this.fail = ms > this.from * .95 ? this.fail + 1 : 0;
    if (s && ms > s.ms * .9 && (this.fail > 1 || low)) { this.block = this.span; this.span = Math.min(100, this.span * 2); this.from = this.fail = 0; this.start = null; return s.ratio; } // no use: something else is the limit
    if (low) { this.from = 0; this.start = null; return 0; }
    if (!s) this.start = { ms, ratio }; this.from = ms; return Math.max(floor, ratio * .84);
  }
}
