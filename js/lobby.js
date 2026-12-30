// The Friends window: who is here, how to invite people, going to a friend, and talking.
import { $, el, figure, press, set } from './bits.js';
import { keyed } from './keys.js';
import { typing } from './card.js';
import { cleanText } from './net.js';
import { fmt } from './save.js';

const QUICK = [['Hello!', 'KeyZ'], ['Good luck!', 'KeyX'], ['Nice one!', 'KeyC'], ['Come to my table', 'KeyV']];
// A button of claude.ai's own around one of ours. It stays hidden where the page cannot offer it.
export const shareTag = (kind, b) => { const t = document.createElement('claude-' + kind); t.hidden = true; t.append(b); return t; };

export class Lobby {
  // on: net, place(f) in words, visit(f) goes there, can(f) '' or why not, talk(text), toast(text)
  constructor(on) {
    this.on = on; this.log = []; this.root = $('friends'); this.list = $('friends-list'); this.lines = $('chat-log'); this.input = $('chat-text'); this.unread = 0; const send = keyed(press('gold', 'Send', () => this.send()), 'Enter');
    if (this.net.web) { this.share = keyed(press('gold big', 'Copy invite link', () => this.copy()), 'KeyG'); this.link = el('input', 'link'); this.link.readOnly = true; this.link.setAttribute('aria-label', 'Invite link'); this.link.addEventListener('focus', () => this.link.select()); typing(this.link); $('friends-invite').prepend(this.share, this.link); } else $('friends-invite').prepend(this.share = shareTag('share', keyed(press('gold big', 'Invite friends', () => {}), 'KeyG'))); typing(this.input); this.input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.send(); } }); $('chat-line').append(send); const talk = keyed(press('plain', 'Write', () => this.input.focus()), 'KeyT'); $('chat-line').prepend(talk);
    $('chat-quick').append(...QUICK.map(([t, k]) => keyed(press('plain', t, () => this.say(t)), k)));
  }
  get net() { return this.on.net; }
  async copy() { try { await navigator.clipboard.writeText(this.net.link); this.on.toast('Link copied. Send it to your friends.'); } catch { this.link.focus(); this.on.toast('Copy the link in the box and send it to your friends.'); } }
  send() { const t = cleanText(this.input.value, 80); if (!t) { this.input.focus(); return; } this.input.value = ''; this.say(t); }
  say(t) { if (!this.net.live) return this.on.toast('You are not connected right now, so nobody can hear you.'); this.on.talk(t); this.add('You', t, true); }
  add(name, text, me) { this.log.push({ name, text, me }); if (this.log.length > 60) this.log.shift(); if (!this.root.hidden) this.talk(); else if (!me) this.unread++; }
  // Everything that can be told in one line about the connection.
  status() { const n = this.net.others, s = this.net.state; return s === 'on' ? [n ? `${n === 1 ? 'One friend is' : `${n} friends are`} playing now` : 'You are online. Nobody else is here yet.', 'on'] : s === 'connecting' || s === 'off' ? ['Connecting', 'wait'] : s === 'lost' ? ['The connection was lost. Trying again.', 'wait'] : [this.net.why === 'blocked' ? 'Your network lets no other players through.' : this.net.web ? 'Cannot reach the other players. Trying again.' : 'Not online here, so you play on your own.', 'off']; }
  // How to get people in, or why it does not work now.
  how(none) {
    if (this.net.web) return !none ? 'Send this link to your friends. They need no account: they open it on a computer and walk into the same casino as you.' : this.net.why === 'blocked' ? 'Another Wi-Fi or the hotspot of a phone usually helps. Networks at work or school often do this. Until then you play on your own.' : 'You can play on your own meanwhile. Your friends come in as soon as it works again.';
    return none ? 'Playing together works when you open the game on claude.ai while signed in, and the person who made it has invited you with Share.' : this.share.hidden ? 'Anyone who can open this page while signed in to Claude can join you. The person who made it can invite people with Share.' : 'Invite people by name or email. They sign in to Claude, open the game, and walk into the same casino as you.';
  }
  fill() { this.unread = 0; this.sig = ''; this.draw(); this.talk(); }
  talk() { this.lines.replaceChildren(...this.log.slice(-40).map(l => el('li', l.me ? 'me' : '', el('b', '', l.name), el('span', '', l.text)))); this.lines.hidden = !this.log.length; this.lines.scrollTop = this.lines.scrollHeight; }
  draw() {
    if (this.root.hidden) return; const [t, k] = this.status(), st = $('friends-state'); set(st.lastElementChild, t); st.className = 'net ' + k; const none = this.net.state === 'none'; $('chat').hidden = none; set($('friends-how'), this.how(none)); if (this.link) { const l = this.net.link; this.share.hidden = this.link.hidden = !l || none; if (this.link.value !== l) this.link.value = l; }
    const me = this.on.name(); set($('friends-me'), none ? '' : me ? `They see you as ${me}. Press P to change your name.` : 'They see you as Player. Press P to give yourself a name.');
    const l = [...this.net.friends.values()].sort((a, b) => (a.name < b.name ? -1 : 1)), sig = l.map(f => [f.i, f.name, this.on.place(f), this.on.can(f), f.away].join('|')).join('\n'); if (sig === this.sig) return; this.sig = sig; const had = this.list.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    this.list.replaceChildren(...l.map((f, i) => { const c = el('canvas'); c.width = c.height = 88; figure(c, { seed: f.name, female: f.look.build === 'f' }); const why = this.on.can(f), b = press('plain', f.floor === 6 ? 'Visit' : 'Go to', () => this.on.visit(f)); b.disabled = !!why; if (!why && i < 9) keyed(b, 'Digit' + (i + 1), true); return el('li', '', c, el('div', '', el('strong', '', f.name), el('span', '', f.away ? `Away. ${this.on.place(f)}` : this.on.place(f)), why && el('span', 'why', why)), b); })); this.list.hidden = !l.length; if (had) this.list.querySelector(`[data-k="${had}"]`)?.focus();
  }
  won(f, n, game) { this.on.toast(`${f.name} just won ${fmt(n)}${game ? ` at ${game}` : ''}`); }
}
