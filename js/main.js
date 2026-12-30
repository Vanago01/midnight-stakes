// Boot, lighting, rendering and input.
import * as THREE from 'three';
import { faceLayers } from './face.js';
import { Post } from './post.js';
import { Pace } from './pace.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { shadowsOnly, damp, keepOut, smooth, cull, reveal } from './util.js';
import { flushUber, restoreUber, setLight } from './uber.js';
import { makeMaterials } from './materials.js';
import { loadModels } from './models.js';
import { LIVE as W } from './build.js';
import { Building, FLOORS } from './floors.js';
import { Crowd, mannequins } from './people.js';
import { pending, work } from './tailor.js';
import { Player } from './player.js';
import { PANELS, UI, loadSettings } from './ui.js';
import { Purse, fmt } from './save.js';
import { BlackjackTable } from './blackjack.js';
import { RouletteTable } from './roulette.js';
import { BaccaratTable } from './baccarat.js';
import { PokerTable } from './poker.js';
import { SlotMachine } from './slots.js';
import { BigSixTable, CrapsTable, DragonTable, SicBoTable, ThreeCardTable, WarTable } from './felts.js';
import { jackpotNow } from './games.js';
import { Sound } from './sound.js';
import { dress } from './dress.js';
import { Confetti, Shimmer } from './fx.js';
import { Held } from './held.js';
import { Studio } from './studio.js';
import { Gate, Social } from './social.js';
import { CAST, Quests } from './quests.js';
import { PrizeWheel } from './wheel.js';
import { VIP, statusOf } from './items.js';
import { TIERS } from './tables.js';
import { floorY } from './world.js';
import { EMOTE } from './emotes.js';
import { hit, keyed, steer } from './keys.js';
import { Net, hash } from './net.js';
import { Friends } from './friends.js';
import { Lobby, shareTag } from './lobby.js';

const $ = id => document.getElementById(id), view = $('view');
const QUALITY = {
  low: { dpr: 0.85, min: 0.62, out: 1, bloom: 0, ao: 0, mirror: 0, msaa: 0, shadow: 0, spots: 1, near: 2.6 },
  medium: { dpr: 1, min: 0.77, out: 1.5, bloom: 0.42, ao: 0.85, mirror: 1, msaa: 0, shadow: 1024, spots: 2, near: 3.6 },
  high: { dpr: 2, min: 1, out: 2, bloom: 0.42, ao: 0.9, mirror: 1, msaa: 0, shadow: 2048, spots: 5, near: 7 },
};
const LAYOUT = 8; // places saved in an older building are not used
const settings = loadSettings(); if (!QUALITY[settings.quality]) settings.quality = 'medium';
const tick = () => new Promise(r => setTimeout(r, 16));
const progress = async (p, t) => { performance.mark(t); $('bar').style.width = p + '%'; $('load-text').textContent = t; await tick(); };

async function start(saved = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: view, antialias: false, powerPreference: 'high-performance' }); }
  catch { view.hidden = true; $('load-text').textContent = 'This game needs 3D graphics (WebGL), and they are switched off here right now. Close the browser completely and open it again. If that does not help, use Chrome or Edge on a computer.'; return; }
  // The graphics card can drop the picture, for example after sleep or when memory runs out, also while the game is still loading. Wait for it, then rebuild what lived only there.
  let lost = 0, relight = null; const envs = {};
  view.addEventListener('webglcontextlost', e => { e.preventDefault(); if (relight) { $('load-text').textContent = 'Bringing the picture back'; $('loading').hidden = false; } lost = setTimeout(() => { $('load-text').textContent = 'The graphics card stopped. Reload the page to carry on. Your chips are saved.'; }, 12000); });
  view.addEventListener('webglcontextrestored', () => { clearTimeout(lost); lost = 0; restoreUber(); renderer.shadowMap.needsUpdate = true; if (relight) { reshade(); relight(); $('loading').hidden = true; } });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2; renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0605); scene.fog = new THREE.Fog(0x1a0d09, 32, 105);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.06, 170);

  await progress(8, 'Opening the doors'); try { await Promise.race([Promise.all(['64px "Limelight"', '64px "Tilt Neon"', '600 32px "Outfit"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 3500))]); } catch { /* fallback fonts are fine */ }
  await progress(12, 'Bringing in the furniture'); try { await loadModels(k => { $('bar').style.width = 12 + k * 16 + '%'; }); } catch (e) { console.error(e); $('load-text').textContent = 'Part of the casino did not load. Check your connection and reload the page.'; return; }
  await progress(28, 'Laying the carpet'); const M = makeMaterials();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3;
  await progress(36, 'Building the tables'); const building = new Building(scene, M);
  await progress(50, 'Dressing the guests'); const crowd = new Crowd(W.group, W, M, 1);
  await progress(64, 'Dressing the guests'); for (const f of faceLayers) { f(); await progress(65, 'Dressing the guests'); } await progress(66, 'Dressing the guests'); mannequins(W.group, W.spots.mannequins); { const [x, z] = saved.x !== undefined ? [saved.x, saved.z] : W.at.spawn; crowd.soon(x, z, 16); const n = pending(); for (let i = 0; pending(); i++) { work(true); if (i % 6 === 5) await progress(68 + 17 * i / n, 'Combing hair'); } }
  await progress(86, 'Lighting the chandeliers');

  // ---- lights ----
  const hemi = new THREE.HemisphereLight(0xffd9ae, 0x5a2a20, 1.0); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffd8ab, 0.95); key.shadow.camera.left = key.shadow.camera.bottom = -11; key.shadow.camera.right = key.shadow.camera.top = 11; key.shadow.camera.near = 1; key.shadow.camera.far = 20; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.025; key.shadow.radius = 5; scene.add(key, key.target);
  const spots = Array.from({ length: 5 }, (_, i) => { const s = new THREE.SpotLight(0xffc98f, 0, 8.5, 0.86, 0.75, 1.7); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.015; s.shadow.camera.near = 0.3; scene.add(s, s.target); s.lamp = null; return s; });
  for (const l of [key, spots[0]]) { const s = l.shadow, at = s.updateMatrices; s.autoUpdate = false; s.needsUpdate = true; s.updateMatrices = function (...a) { shadowsOnly(true); at.apply(this, a); }; }
  const reshade = () => { key.shadow.needsUpdate = spots[0].shadow.needsUpdate = renderer.shadowMap.needsUpdate = true; };

  const player = new Player(scene, W, camera);
  const purse = new Purse(saved.save), at = saved.x !== undefined ? saved : purse.d.pos;
  const here = at?.v === LAYOUT, upstairs = here && FLOORS[(at.f || 1) - 1] && at.f > 1 ? at : null; if (here && !upstairs) { player.pos.set(at.x, 0, at.z); player.yaw = player.camYaw = at.yaw || Math.PI; }
  const door = () => { if (W.floor !== 1) return go(1, 0.75, 41.6, Math.PI); player.pos.set(W.at.spawn[0], 0, W.at.spawn[1]); player.yaw = player.camYaw = Math.PI; }; if (player.pos.z < -25 && Math.abs(player.pos.x) < 15 && statusOf(purse.d.worn) < VIP) door();
  dress(player.p, purse.d.look, purse.d.worn, { big: true });

  // Capture the finished room once, so marble, brass and glass reflect the real casino.
  const post = new Post(renderer, scene, camera), reflect = () => { const n = W.floor; if (!envs[n]) { const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(0.1, 120, rt); cc.position.set(0, 3.2, n === 1 ? 12.2 : 8); if (W.mirror) W.mirror.visible = false; player.group.visible = false; setLight(W.glow, W.size.w, W.size.d, 1.5, W.size.h); reveal(W, cc.position); flushUber(renderer); cc.update(renderer, scene); envs[n] = pm.fromCubemap(rt.texture).texture; rt.dispose(); player.group.visible = true; } setLight(W.glow, W.size.w, W.size.d, 1.5, W.size.h); post.floor(W.polish, W.size.w, W.size.d); post.depth = building.depth; post.over(W.over); scene.environment = envs[n]; scene.environmentIntensity = n === 1 ? 0.85 : 1.25; }; reflect();

  // ---- renderer pipeline ----
  let Qy = QUALITY[settings.quality], ratio = 1;
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); post.size(w, h, Math.min(Qy.out, Math.max(ratio, devicePixelRatio || 1)), ratio); };
  const setQuality = q => {
    Qy = QUALITY[q]; ratio = Math.min(Qy.dpr, Math.max(1, devicePixelRatio) * (Qy.dpr < 1 ? 0.85 : 1)); crowd.near = Qy.near;
    key.castShadow = Qy.shadow > 0; spots.forEach((s, i) => { s.castShadow = i === 0 && Qy.shadow > 0; s.visible = i < Qy.spots; });
    for (const l of [key, spots[0]]) { l.shadow.map?.dispose(); l.shadow.map = null; if (Qy.shadow) l.shadow.mapSize.setScalar(l === key ? Qy.shadow : 1024); } reshade();
    post.setup(Qy); size();
  };
  setQuality(settings.quality); addEventListener('resize', size);

  // ---- input ----
  let playing = false, paused = false, locked = false, drag = false, canLock = true;
  const lock = () => { if (!canLock || paused || !playing || studio.on || wheel.on || spotOf(player.seat)) return; if (!view.requestPointerLock) { canLock = false; return; } const plain = () => { try { view.requestPointerLock()?.catch?.(() => { canLock = false; }); } catch { canLock = false; } }; try { const r = view.requestPointerLock({ unadjustedMovement: true }); r?.catch?.(e => { if (e?.name === 'NotSupportedError') plain(); else canLock = false; }); } catch { plain(); } }; let lockT = 0;
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === view; lockT = performance.now(); if (!locked) player.keys.clear(); }); document.addEventListener('pointerlockerror', () => { canLock = false; ui.noLock = true; });
  // ---- the live table: the one you sit at, or the nearest one you can watch ----
  const GAMES = { blackjack: BlackjackTable, roulette: RouletteTable, baccarat: BaccaratTable, poker: PokerTable, slot: SlotMachine, sicbo: SicBoTable, craps: CrapsTable, bigsix: BigSixTable, threecard: ThreeCardTable, war: WarTable, dragon: DragonTable }, spotOf = s => s?.table || s?.machine || null; let game = null;
  const sound = new Sound(settings), confetti = new Confetti(scene), desk = { scene, crowd, player, purse, say: t => ui.toast(t), play: (n, at, vol) => sound.play(n, at, vol), burst: (v, n) => confetti.burst(v, n), react: (net, bet) => { if (net > 0 && (net >= bet * 5 || net >= 1e5) && net >= 500) online.once('b', Math.round(net), game?.table.kind || ''); if (crowd.react(player.pos, net, bet)) sound.play('cheer', { x: player.pos.x + 1.5, z: player.pos.z + 1.5 }, .8); } };
  // The shared table: friends are here and one of us sits at it.
  desk.friendOf = i => online.friends.get(i); desk.bodyOf = i => friends.body(i); desk.asleep = () => document.hidden && performance.now() - slept0 > 4000; desk.myId = () => online.id; desk.myName = () => ui.card.name;
  desk.wireFor = g => { const t = g.table, w = W.floor === 6 ? `t-6-${hash(suiteOf()).toString(36)}-${t.id}` : `t-${W.floor}-${t.id}`; return online.table(w.toLowerCase(), g.kindOnline && ((player.seat?.table === t && player.mode !== 'standing') || friends.at(t).length > 0)); }; desk.unwire = l => online.drop(l);
  const manage = () => {
    const mine = player.mode !== 'standing' ? spotOf(player.seat) : null, far = t => Math.hypot(t.x - player.pos.x, t.z - player.pos.z) + Math.abs(t.y - player.pos.y) * 9; let want = mine;
    if (!want) { let d = 6; for (const t of W.tables) { const q = far(t) - (game?.table === t ? 1.5 : 0); if (q < d) { d = q; want = t; } } }
    if (game?.table !== want || game?.stale) { game?.close(); game = want ? new GAMES[want.kind](desk, want) : null; }
    if (game && mine && player.mode === 'seated' && !game.human) game.sitIn(player.seat);
  };
  const act = () => {
    if (!playing || paused || riding || studio.on || wheel.on) return; const n = player.bars(player.focus); if (n) return ui.toast(`This seat needs ${n} Status and you have ${fmt(player.status)}. Clothes from the Boutique raise it.`, 6);
    if (W.floor === 6 && player.focus?.table?.kind === 'poker' && !rooms().company && ![...online.friends.values()].some(f => friends.here(f))) return ui.toast('Poker needs other players. Press K and choose company to invite some.', 6); if (player.focus) { if (player.sit()) { sound.play('sit'); purse.tell('sit', { table: !!player.seat.table }); if (spotOf(player.seat)) document.exitPointerLock?.(); } return; } if (near()) return talk(); if (suite.near()) return ui.open('suite'); if (atLift()) { rode = 0; return ui.open('lift'); } if (W.floor === 1 && wheel.near()) return wheel.open(); const room = W.floor === 1 && studio.near(); if (room) studio.open(room);
  };
  // ---- quests and the people who give them ----
  const people = Object.fromEntries(Object.keys(CAST).map(w => [w, crowd.list.find(p => p.who === w)]));
  const near = () => { if (W.floor !== 1 || (player.mode !== 'walk' && player.mode !== 'seated')) return null; let best = null, bd = 1e9; for (const [w, p] of Object.entries(people)) { const g = p.group.position, d = Math.hypot(g.x - player.pos.x, g.z - player.pos.z); if (d < CAST[w].r && d < bd && Math.abs(g.y - player.pos.y) < .5) { bd = d; best = w; } } return best; };
  const talk = () => { const w = near(); if (!w || paused || studio.on || wheel.on) return; purse.tell('talk', { who: w }); ui.talk(w); };
  // ---- emotes ----
  const emote = id => {
    const E = EMOTE[id], seat = player.mode === 'seated'; if (!E || paused || riding || (!seat && player.mode !== 'walk')) return; if (E.feet && seat) return ui.toast('Stand up for that one.'); if (id === 'toast') { if (!held.toast()) return ui.toast('You need a drink in your hand for that. Order one at the bar, from a waiter or at your seat.', 5); } else { if (held.act) return; player.emote = { id, t: 0 }; } online.once('e', id);
    ({ clap: () => sound.play('clap'), cheer: () => sound.play('cheer', null, .5), kiss: () => setTimeout(() => sound.play('kiss'), 850), laugh: () => sound.play('laugh') })[id]?.(); const r = crowd.answer(id, player); if (r) social.say(r.p, r.text, .7); if (r && (id === 'clap' || id === 'dance')) setTimeout(() => sound.play('clap', { x: r.p.group.position.x, z: r.p.group.position.z }, .7), 700);
  };
  // ---- the lift ----
  const liftOf = () => player.mode === 'walk' && !riding && W.lifts.find(l => l.inside(player.pos)) || null, atLift = () => !!liftOf(), veil = $('veil'), wait = ms => new Promise(r => setTimeout(r, ms)); let riding = false;
  const go = (n, x, z, yaw, put) => { game?.close(); game = null; friends.clear(); if (n !== 6) host = null; const R = rooms(); building.go(n); if (n === 6) { crowd.company = R.company; crowd.suiteSeed = hash(suiteOf()); W.reprice(R.tier in TIERS ? R.tier : 'low'); } hemi.color.set([0xffd9ae, 0xe6e4ff, 0xcfdcff, 0xffd2be, 0xffe2b0, 0xf0d8ff][n - 1]); hemi.groundColor.set([0x5a2a20, 0x4a4c60, 0x2c4270, 0x6a2430, 0x5c4420, 0x48304e][n - 1]); hemi.intensity = n === 1 ? 1 : 1.55; crowd.go(n); if (n === 6) crowd.guests(R.company, hash(suiteOf())); player.refresh(); player.pos.set(x ?? W.lift.x, 0, z ?? W.lift.z); player.yaw = player.camYaw = yaw ?? W.lift.yaw; put?.(); player.pos.y = floorY(player.pos.x, player.pos.z); player.focus = player.taken = null; for (const s of spots) { s.lamp = null; s.intensity = 0; } reshade(); reflect(); ui?.floor(); };
  // While the lift moves you turn round to face the doors.
  const turnOut = async L => { const p = L.world(0, 0), q = L.world(0, 1), to = Math.atan2(q[0] - p[0], q[1] - p[1]), a = player.camYaw, d = ((to - a) % 6.2832 + 9.4248) % 6.2832 - 3.1416, b = player.camPitch, t0 = performance.now(); for (;;) { const k = Math.min(1, (performance.now() - t0) / 1200), e = k * k * (3 - 2 * k); player.camYaw = player.yaw = a + d * e; player.camPitch = b * (1 - e) + 0.02 * e; if (k === 1) return; await wait(12); } };
  // At a table the picture is shifted up a little, so that the felt is not hidden behind the betting panel.
  const RISE = { roulette: 0.62, craps: 0.62, sicbo: 0.5, bigsix: 0.4 }, shift = { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: 0, width: 1, height: 1 }; let tall = 0, seen = 0;
  const lens = dt => { if (studio.on || wheel.on) return; if ((seen -= dt) < 0) { seen = 0.4; const p = $('play'); tall = p && !p.hidden ? p.offsetHeight / innerHeight : 0; } const to = game?.human && player.mode === 'seated' ? Math.min(0.3, tall * (RISE[game.table.kind] ?? 0.3)) : 0, y = Math.abs(shift.offsetY - to) < 0.0005 ? to : damp(shift.offsetY, to, 4, dt); if (y !== shift.offsetY || (y > 0) !== !!camera.view) { shift.offsetY = y; camera.view = y > 0 ? shift : null; camera.updateProjectionMatrix(); } };
  // You stand in the car. The doors shut, the floor outside is changed for another one, and the doors open again.
  const ride = async n => {
    const L = liftOf(); if (riding || !L || n === W.floor || !FLOORS[n - 1]) return; riding = true; if (n === 6) host = null; ui.close(); lock(); L.press(n); L.want = 0; sound.play('lift'); const up = n > W.floor, t0 = performance.now();
    try { while (L.at > 0.001 && performance.now() - t0 < 4000) await wait(40); L.at = 0; player.shake = 1; sound.play('hum'); await Promise.all([turnOut(L), wait(1300 + 250 * Math.abs(n - W.floor))]); const [a, b] = L.local(player.pos), turn = player.camYaw - L.yaw, body = player.yaw - L.yaw, i = L.i; L.press(0); go(n, W.lifts?.[i]?.x, W.lifts?.[i]?.z, 0, () => { const N = W.lifts[i] || W.lifts[0], [x, z] = N.world(Math.max(-0.8, Math.min(0.8, a)), Math.max(-2.1, Math.min(-0.55, b))); N.at = N.want = 0; N.press(n); player.pos.set(x, 0, z); player.camYaw = N.yaw + turn; player.yaw = N.yaw + body; player.car = true; player.curDist = 0; }); await wait(700); player.shake = 0; sound.play('ding'); for (const l of W.lifts) l.press(0); }
    finally { player.shake = 0; riding = false; rode = W.floor; keep(); } void up; arrived(n);
  };
  const arrived = n => { if (n === 6 && host) return ui.toast(`You are a guest in the suite of ${hostName()}`, 6); if (n === 6) return ui.toast(`Your private suite: ${TIERS[purse.d.suite.tier].name.toLowerCase()}, ${purse.d.suite.company ? 'with company' : 'just for you'}. Press K to change that.`, 6); quests.event('floor', { n }); ui.toast(`${FLOORS[n - 1].name}: ${FLOORS[n - 1].tiers.map(k => `${fmt(TIERS[k].min)} to ${fmt(TIERS[k].max)}`).join(', and ')}`, 6);
  };
  // Quick travel: the picture goes dark, you are there, and it comes back. where: looks up the place once the floor is there.
  const trip = async (n, where, note) => { if (riding || player.mode !== 'walk' || studio.on || wheel.on) return false; riding = true; ui.close(); lock(); veil.hidden = false; $('veil-text').textContent = note || ''; void veil.offsetWidth; veil.classList.add('in'); await wait(660); const was = W.floor; try { const put = () => { const [x, z, yaw = Math.PI] = where(W); player.pos.set(x, floorY(x, z), z); player.yaw = player.camYaw = yaw; player.camPitch = 0.12; player.focus = player.taken = null; }; if (n !== was) go(n, 0, 0, 0, put); else put(); player.vel.set(0, 0); player.speed = 0; player.curDist = 0; await wait(380); } finally { veil.classList.remove('in'); riding = false; rode = W.floor; keep(); setTimeout(() => { if (!riding) veil.hidden = true; }, 680); } if (n !== was) arrived(n); return true; };
  // The suite: which stakes, and whether anyone else plays. Both can be changed whenever you are not sitting down.
  // Whose suite you are in: your own, or that of the friend you visit.
  let host = null; const suiteOf = () => host || online.id, hostName = () => online.friends.get(host)?.name || 'your friend', rooms = () => (host && online.friends.get(host)?.room) || purse.d.suite, furnish = () => { game?.close(); game = null; friends.clear(); const R = rooms(); W.reprice(R.tier in TIERS ? R.tier : 'low'); crowd.guests(R.company, hash(suiteOf())); };
  const inSuite = async (i, where, note) => { const was = host; if (W.floor === 6) return trip(6, w => { host = i; furnish(); return where(w); }, note); host = i; const ok = await trip(6, where, note); if (!ok) host = was; return ok; };
  const suite = { get here() { return W.floor === 6; }, get guest() { return W.floor === 6 && host ? hostName() : ''; }, let: open => { purse.d.suite.open = open; purse.save(); ui.toast(open ? 'Friends can visit your suite now.' : 'Your suite is closed to visitors.'); }, near: () => W.floor === 6 && Math.hypot(W.at.host[0] - player.pos.x, W.at.host[1] - player.pos.z) < 2.1, set: (tier, company) => { if (player.mode !== 'walk') return ui.toast('Stand up first, then change your suite.'); if (W.floor === 6 && host) return; const o = purse.d.suite; if (tier) o.tier = tier; if (company !== undefined) o.company = company; purse.save(); if (W.floor === 6) furnish(); }, enter: () => inSuite(null, () => [0, 11.4], 'Your private suite'), exit: () => trip(1, () => [-22.5, 41], 'Grand Hall') };
  // The doors open when you come near. Step inside and the floors are shown.
  let rode = 0, within = 0; const lifts = dt => { const L = riding ? null : liftOf(); player.car = riding || !!L; if (!riding) for (const l of W.lifts) l.want = l.near(player.pos) ? 1 : 0; if (!L) { if (!riding) { rode = 0; within = 0; } return; } if (rode) return; within += dt; if (within > 0.45 && within < 9 && player.speed < 0.6 && !ui.panel) { within = 9; ui.open('lift'); } };
  const news = [], quests = new Quests(purse, { done: q => { sound.play('quest'); ui.strip(q, true); }, note: t => news.push(t), moved: q => ui.strip(q) }), fresh = () => { quests.event('status', { n: player.status }); if (vipIn) quests.event('vip'); }; let vipIn = false;
  purse.tell = (type, e = {}) => { const g = purse.d.drink; quests.event(type, { ...e, drink: !!g && g.left > 0 && !held.wait }); };
  const leave = () => { if (game?.human) game.leave(); player.stand(); };
  const stand = () => { if (paused || player.mode !== 'seated') return; if (game?.human && game.atRisk) { $('leave-text').textContent = `You have ${fmt(game.atRisk)} chips riding on this round. If you stand up now, you give them up.`; ui.open('leave'); } else leave(); };
  const reset = () => { if (player.mode !== 'walk') return false; purse.reset(); ui.queue.length = 0; quests.roll(); held.clear(); door(); redress(); return true; };
  const menu = () => { if (paused || studio.on || wheel.on) return; if (!held.where()) return ui.toast('You can order at the bar, from a waiter passing by, or from any seat.', 5); ui.open('drinks'); };
  const gate = new Gate(W.group, W, M), social = Object.assign(new Social(player, crowd, $('speech')), { shut: () => !!ui.modal }), shimmer = new Shimmer(scene), say = t => ui.toast(t, 5), held = new Held({ scene, player, purse, crowd, M, say });
  held.play = purse.sound = n => sound.play(n); player.onStep = () => { const p = player.pos; sound.marble = W.map.some(o => ((o.k === 'walk' || o.k === 'hard') && p.x > o.x0 && p.x < o.x1 && p.z > o.z0 && p.z < o.z1) || (o.k === 'ring' && Math.hypot(p.x - o.x, p.z - o.z) < o.r)); sound.play('step'); };
  const changed = () => { const s = player.status = statusOf(purse.d.worn); gate.set(s); social.set(s, purse.d.worn); held.sync(); quests.event('status', { n: s }); }, redress = () => { dress(player.p, purse.d.look, purse.d.worn, { big: true }); changed(); };
  const studio = player.studio = new Studio({ player, purse, renderer, scene, camera, say, changed }); purse.changed = () => { if (studio.on) studio.close(); if (wheel.on) wheel.close(); quests.roll(); redress(); }; social.news = w => quests.news(w);
  const wheel = new PrizeWheel({ player, purse, scene, camera, W, say: t => ui.toast(t, 6), tell: (t, e) => { purse.tell(t, e); held.sync(); } }); wheel.play = (n, v) => sound.play(n, W.at.wheel, v);
  const ui = new UI(W, player, settings, { act, sound, stand, reset, menu, held, room: () => W.floor === 1 && studio.near(), vip: () => W.floor === 1 && gate.near(player.pos) && VIP, lift: atLift, ride, suite, trip, emote, studio, made: n => building.made[n], floors: FLOORS, quests, wheel: Object.assign(wheel, { near: () => W.floor === 1 && PrizeWheel.prototype.near.call(wheel) }), near, talk, fresh, person: w => people[w], lobby: () => lobby, speaker: () => social.who, forfeit: leave, game: () => game, quality: setQuality, pause: p => { paused = p; player.keys.clear(); if (p) document.exitPointerLock?.(); } }, purse); ui.portrait = c => studio.portrait(c); changed();
  // ---- friends online: they walk through the same casino and sit at the same tables ----
  const beside = f => w => { const v = new THREE.Vector3(); for (const r of [1.15, 1.5, 2, 2.6]) for (let i = 0; i < 12; i++) { const a = f.yaw + i * 2.4, x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r; v.set(x, floorY(x, z), z); keepOut(w, v, 0.32); if (Math.hypot(v.x - x, v.z - z) < 0.03) return [x, z, Math.atan2(f.x - x, f.z - z)]; } return w.at.spawn; };
  const placeOf = f => { if (f.floor === 6) return (f.suite || f.i) === f.i ? 'In their private suite' : f.suite === online.id ? 'In your private suite' : 'In a private suite'; const s = f.seat >= 0 ? building.made[f.floor]?.seats[f.seat] : null, w = FLOORS[f.floor - 1].name; return s?.table ? `${s.table.label}, ${w}` : s?.kind === 'slot' ? `At the slots, ${w}` : w; };
  const inVip = f => f.floor === 1 && f.z < -28.3 && Math.abs(f.x) < 14.8, canVisit = f => { if (player.mode !== 'walk') return 'Stand up first'; if (f.floor === 6) { const o = f.suite || f.i; if (o === online.id) return ''; const h = online.friends.get(o); return h?.room.open ? '' : 'Closed to visitors'; } return inVip(f) && player.status < VIP ? `In the VIP room, which opens at ${VIP} Status` : ''; };
  const visit = f => { const no = canVisit(f); if (no) return ui.toast(no); if (f.floor !== 6) return trip(f.floor, beside(f), `To ${f.name}`); const o = f.suite || f.i; return inSuite(o === online.id ? null : o, beside(f), `To ${f.name}`); };
  const online = new Net({
    ready: () => playing,
    joined: (f, first) => { f.body = null; if (playing && !first) { ui.later(`${f.name} is here. Press Y to see where.`, 5); sound.play('ding'); } },
    left: f => { friends.left(f); if (!playing) return; ui.later(`${f.name} has left the casino`, 4); if (host === f.i && W.floor === 6) { if (player.mode === 'seated') { if (game?.human) game.leave(); player.stand(); } gone = 1; } },
    changed: (f, was) => { friends.changed(f, was); if (playing && f.win[0] > was.win[0] && f.win[1] > 0) lobby.won(f, f.win[1], f.win[2]); if (host === f.i && W.floor === 6 && (f.room.tier !== was.room.tier || f.room.company !== was.room.company)) { if (player.mode === 'seated') { if (game?.human) game.leave(); player.stand(); } furnish(); } },
    state: s => { if (s === 'none' && online.why === 'blocked' && !told) { told = true; const say = () => (playing ? ui.later('Your network lets no other players through, so you play on your own. Press Y to see what helps.', 9) : setTimeout(say, 1500)); say(); } if (playing && s === 'lost') ui.toast('The connection was lost. You can keep playing, and your friends come back when it does.', 6); },
    here: () => { const g = player.seat, d = purse.d.drink, o = purse.d.suite, r = (v, n = 100) => Math.round(v * n) / n; if (g !== seatWas) { seatWas = g; seatN = g ? W.seats.indexOf(g) : -1; } return { n: ui.card.name || '', k: purse.d.look, o: purse.d.worn, f: W.floor, h: W.floor === 6 ? suiteOf() : undefined, p: [r(player.pos.x), r(player.pos.z), r(player.yaw % 6.2832), r(player.speed || 0, 10)], m: player.mode, q: seatN >= 0 ? seatN : undefined, d: g && d && d.left > 0 && !held.wait ? d.id : undefined, z: document.hidden ? 1 : undefined, u: { t: o.tier, c: o.company ? 1 : 0, o: o.open ? 1 : 0 } }; },
  }); let seatWas = null, seatN = -1, gone = 0, told = false;
  const friends = new Friends(online, { player, crowd, W, suite: suiteOf, game: () => game, hears: (f, t, seen) => { lobby.add(f.name, t); if (!seen && playing) ui.toast(`${f.name}: ${t}`, 6); sound.play('chip', null, .35); }, emoted: (f, id) => { const at = f.body?.p.group.position; if (at) ({ clap: () => sound.play('clap', at, .8), cheer: () => sound.play('cheer', at, .4), laugh: () => sound.play('laugh', at, .8) })[id]?.(); } });
  const lobby = new Lobby({ net: online, place: placeOf, can: canVisit, visit, talk: t => online.once('c', t), toast: t => ui.toast(t, 5), name: () => ui.card.name });
  $('page-tools').append(...[['share', 'Share', 'KeyG'], ['comment', 'Comment', 'KeyC'], ['people', 'Who is here', 'KeyW']].map(([k, t, c]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'plain'; b.textContent = t; return shareTag(k, keyed(b, c)); }));
  // Two people went for the same chair: one of them keeps it.
  const clash = () => { const s = player.seat; if (!s || player.mode === 'standing') return; for (const f of online.friends.values()) if (f.i < online.id && friends.here(f) && friends.seatOf(f) === s) { if (game?.human) game.leave(); player.leanTo = 0; player.aim = null; player.mode = 'standing'; player.time = 0; ui.toast(`${f.name} was a moment faster and has this seat. Take another one.`, 5); return; } };
  // The casino goes on for the others while this page is in the background.
  let slept = performance.now(), slept0 = 0; const doze = () => { const t = performance.now(); if (!document.hidden || !playing) { slept = t; return; } online.update(); if (game?.crowded) for (let s = Math.min(3, (t - slept) / 1000); s > 0; s -= 0.05) game.update(0.05); slept = t; };
  setInterval(doze, 500); document.addEventListener('visibilitychange', () => { slept = slept0 = performance.now(); if (playing) { online.update(); if (game?.crowded) game.update(0.001); } });
  // where the pointer touches the felt, in the table's own space
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0)), spot = new THREE.Vector3(); let down = null;
  const felt = e => { if (!game?.human || player.mode !== 'seated') return null; ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); plane.constant = -(game.table.y + game.table.h); return ray.ray.intersectPlane(plane, spot) ? [spot.x - game.table.x, spot.z - game.table.z] : null; };
  view.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, far: 0 }; }); view.addEventListener('pointermove', e => { if (studio.on || wheel.on) { view.style.cursor = studio.on ? 'grab' : ''; return; } if (down) down.far = Math.max(down.far, Math.hypot(e.clientX - down.x, e.clientY - down.y)); if (paused || locked) return; const p = down?.far > 6 ? null : felt(e); view.style.cursor = p && game.hover(...p) ? 'pointer' : ''; });
  view.addEventListener('pointerup', e => { const d = down; down = null; if (!paused && d && d.far <= 6) { const p = felt(e); if (p) game.click(...p); } });
  view.addEventListener('pointerdown', e => { if (!playing) return; drag = true; view.setPointerCapture?.(e.pointerId); lock(); }); addEventListener('pointerup', () => { drag = false; });
  addEventListener('pointermove', e => { if (wheel.on) return; if (studio.on) { if (drag) studio.turn(e.movementX); } else if (playing && !paused && (locked || drag) && performance.now() - lockT > 60 && !(game?.human && down && down.far <= 6)) player.look(e.movementX, e.movementY); }); view.addEventListener('wheel', e => { e.preventDefault(); if (!wheel.on) (studio.on ? studio : player).zoom(Math.sign(e.deltaY) * 0.3); }, { passive: false }); view.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return; const c = e.key === '?' ? 'Slash' : e.key === ',' ? 'Comma' : e.code, on = /^(BUTTON|INPUT|SELECT)$/.test(e.target.tagName), press = on && /^(Space|Enter)$/.test(c), done = () => e.preventDefault();
    if (!playing) { if (c === 'Enter' && !on && !$('enter').hidden) $('enter').click(); return; } if (e.repeat && !/^(Arrow|Key[WASD])/.test(c)) return;
    if (wheel.on) { if (c === 'Escape') wheel.close(); else if (!press && hit(wheel.el, c)) done(); return; }
    if (studio.on) { if (c === 'Escape') return studio.close(); if (press) return; if (c === 'KeyA' || c === 'KeyD') studio.turn(c === 'KeyA' ? -26 : 26); else if (/^(Equal|NumpadAdd|Minus|NumpadSubtract)$/.test(c)) studio.zoom(/Equal|Add/.test(c) ? -0.3 : 0.3); else if (steer(studio.el, c) || hit(studio.el, c)) done(); return; }
    // An open panel: its own keys first, then the keys that open another one.
    if (ui.modal) { if (c === 'Escape') return ui.close(); if (press) return; const p = $(ui.modal); if (steer(p, c) || hit(p, c)) return done(); if (PANELS[c]) { done(); ui.toggle(PANELS[c]); } return; }
    if (c === 'Escape') { if (ui.dock.open) return ui.dock.show(false); return ui.panel ? ui.close() : ui.open('menu'); } if (riding) return; if (press) return;
    if (ui.dock.open && hit(ui.dock.tray, c)) return done(); if (c === 'Enter' && !$('host').hidden) { $('host-take').click(); return done(); } if (game?.human && player.mode === 'seated' && game.key(c)) return done(); if (hit($('hud'), c)) return done(); if (PANELS[c]) { done(); return ui.toggle(PANELS[c]); }
    if (/^(Arrow|Key[WASDEQ]|Shift|Space)/.test(c)) done(); ({ KeyE: act, KeyQ: stand, KeyF: () => held.sip(), KeyG: () => held.drag(), KeyX: () => held.putDown(), KeyB: menu, KeyT: talk })[c]?.(); if (/^(Arrow|Key[WASD]|Shift)/.test(c)) player.keys.add(c);
  }); addEventListener('keyup', e => player.keys.delete(e.code)); addEventListener('blur', () => player.keys.clear());
  W.jackpot = () => jackpotNow(purse.d.jack);
  $('enter').onclick = () => { if (playing) return; playing = true; sound.start(); document.body.classList.add('playing'); $('title').hidden = true; $('hud').hidden = false; view.focus(); if (!purse.isNew) lock();
    if (!purse.works) ui.toast('This browser is blocking storage, so your chips will not be saved here.', 8); else if (purse.note) ui.toast(purse.note, 8); if (purse.isNew) ui.open('welcome'); else { if (!purse.wheelWait()) ui.later('A prize wheel spin is ready for you, in the Prize Theatre at the north end.', 6, () => !wheel.on && !purse.wheelWait()); if (quests.claims.length) ui.later('You have quest rewards to claim. Press J.', 5); } for (const t of news.splice(0)) ui.later(t, 6); };
  setInterval(() => { if (playing && quests.roll()) { ui.later('Three new daily quests are ready.', 5); for (const t of news.splice(0)) ui.later(t, 6); if (ui.panel === 'quests') ui.log(); } }, 1000);
  // position is saved now and then, and when the page is closed
  const keep = () => { const e = player.seat?.entry, x = e ? e[0] : player.pos.x, z = e ? e[1] : player.pos.z, o = purse.d.pos; if (!playing || riding || (o && o.v === LAYOUT && (o.f || 1) === W.floor && Math.hypot(o.x - x, o.z - z) < 0.3)) return; purse.d.pos = { v: LAYOUT, f: W.floor, x: +x.toFixed(2), z: +z.toFixed(2), yaw: +player.camYaw.toFixed(2) }; purse.save(); };
  setInterval(keep, 4000); addEventListener('pagehide', keep);

  // ---- frame ----
  const lampPick = [], fpsEl = $('fps'), pace = new Pace(); let last = performance.now(), time = 0, frame = 0;
  const lights = dt => {
    const p = playing ? player.pos : camera.position; key.target.position.set(Math.round(p.x * 2) / 2, 0, Math.round(p.z * 2) / 2); key.position.copy(key.target.position).add(new THREE.Vector3(2.6, 13, 3.4));
    // the two shadow lights take turns, so no frame pays for both
    if (frame % 2 === 0) { (frame % 4 ? spots[0] : key).shadow.needsUpdate = true; renderer.shadowMap.needsUpdate = true; }
    if (frame % 10 === 0) { lampPick.length = 0; for (const l of W.lamps) l.d = Math.hypot(l.x - p.x, l.z - p.z); lampPick.push(...W.lamps.filter(l => l.d < 15).sort((a, b) => a.d - b.d).slice(0, Qy.spots)); for (const s of spots) if (s.lamp && !lampPick.includes(s.lamp)) s.lamp = null; for (const l of lampPick) if (!spots.some(s => s.lamp === l)) { const s = spots.find((s, i) => !s.lamp && i < Qy.spots); if (s) { s.lamp = l; s.intensity = 0; s.position.set(l.x, l.y, l.z); s.target.position.set(l.x, 0, l.z); } }
      // the closest lamp gets the one shadow-casting light
      const near = spots.find(s => s.lamp === lampPick[0]); if (near && near !== spots[0]) { const a = spots[0], t = a.lamp, i = a.intensity; a.lamp = near.lamp; a.intensity = near.intensity; near.lamp = t; near.intensity = i; a.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true; for (const s of [a, near]) if (s.lamp) { s.position.set(s.lamp.x, s.lamp.y, s.lamp.z); s.target.position.set(s.lamp.x, 0, s.lamp.z); } } }
    for (const s of spots) s.intensity = damp(s.intensity, s.lamp ? 10.5 * smooth(15, 6, s.lamp.d) * (s.lamp.y > 3.5 ? 2.2 : 1) : 0, 5, dt);
    // in the wardrobe and the Boutique one lamp becomes a soft light from the front
    if (studio.on) { const s = spots[1]; s.lamp = null; s.position.set(p.x - 3.6, p.y + 2.7, p.z - 1.5); s.target.position.set(p.x, p.y + 0.95, p.z); s.intensity = 46; }
  };
  const step = dt => {
    time += dt; frame++;
    online.update(); if (playing && !riding) { friends.update(dt); clash(); if (gone && player.mode === 'walk' && !paused) { gone = 0; if (W.floor === 6 && host) { suite.exit(); ui.toast('Your friend has left, so their suite is closed.', 5); } } }
    if (playing) { lifts(dt); if (paused && game?.wire) { if (game.crowded) game.update(dt); else game.wiring(); } if (!paused) { player.leanTo = game?.wantLean && player.mode === 'seated' ? 1 : 0; player.update(dt, crowd); manage(); game?.update(dt); held.update(dt); wheel.update(dt, post.height); { const v = W.floor === 1 && player.pos.z < -28.3 && Math.abs(player.pos.x) < 14.8; if (v !== vipIn) { vipIn = v; if (v) quests.event('vip'); } } confetti.update(dt, post.height); shimmer.update(dt, player.p, player.speed || 0, player.group.visible); social.update(dt); held.smoke.u.h.value = held.fire.u.h.value = shimmer.p.u.h.value = post.height; } player.findSeat(crowd); player.marker(dt); player.camera(dt); lens(dt); crowd.seated = !!player.seat; }
    else { player.p.stand(); player.group.rotation.y = player.yaw; player.p.apply(dt); const a = time * 0.035; camera.position.set(Math.sin(a) * 7.5 - 1, 3.1 + Math.sin(a * 1.7) * 0.4, 12.0 + Math.cos(a * 0.8) * 0.9); camera.lookAt(Math.sin(a * 0.7) * 3, 2.35, 0); camera.fov = camera.aspect < 1 ? 74 : 56; camera.updateProjectionMatrix(); }
    if (playing) sound.listen(dt, player.pos.x, player.pos.z, player.camYaw, !paused);
    crowd.update(dt, camera.position, player, camera); lights(dt); for (const f of W.update) f(time, dt, frame, camera.position);
    if (W.mirror) { const z = W.mirrorZone, c = camera.position; W.mirror.visible = c.x > z[0] && c.x < z[1] && c.z > z[2] && c.z < z[3]; }
  };
  const walkers = () => { if (movers.of !== crowd.list || movers.n !== crowd.list.length || movers.turn !== crowd.turn) { movers.of = crowd.list; movers.turn = crowd.turn; movers.n = crowd.list.length; movers.list = [player.group, ...crowd.list.map(p => p.group)]; } return movers.list; }, movers = {};
  // What moves without walking, close enough to see: the picture keeps no trace of where it was.
  const rv = new THREE.Vector3(), rests = new Map(), moved = b => { b.getWorldPosition(rv); const o = rests.get(b); if (!o) { rests.set(b, rv.clone()); return false; } const d = o.distanceTo(rv); o.copy(rv); return d > .0016 && d < .5; }, restless = () => {
    const o = [], me = camera.position, add = (v, r) => { if (o.length < 12) o.push([v.x, v.y, v.z, r]); }, P = player.p, seated = player.mode === 'seated'; if (!playing) return o;
    if (W.floor === 1 && Math.hypot(me.x - W.at.wheel.x, me.z - W.at.wheel.z) < 34) add(rv.set(W.at.wheel.x, 3.15, W.at.wheel.z), 2.5);
    if (game) { const l = game.moves?.filter(m => m.o.visible) || []; if (l.length > 5) { let x = 0, y = 0, z = 0, r = 0; for (const m of l) { x += m.o.position.x / l.length; y += m.o.position.y / l.length; z += m.o.position.z / l.length; } for (const m of l) r = Math.max(r, Math.hypot(m.o.position.x - x, m.o.position.z - z)); add(game.world(x, y, z), r + .1); } else for (const m of l) add(game.world(m.o.position.x, m.o.position.y, m.o.position.z), .1); if (game.reels?.some(q => q.t < q.dur + .4)) add(game.at(rv.set(0, 1.06, .13)), .36); const d = game.dealer; if (d?.b) for (const k of ['haL', 'haR']) if (moved(d.b[k])) add(rv, .17); }
    if (seated || player.emote) for (const k of ['haL', 'haR']) if (moved(P.b[k])) add(rv, .16);
    for (const t of W.tables) if (t.rotor && Math.hypot(t.x - me.x, t.z - me.z) < 5) add(t.rotor.getWorldPosition(rv), t.kind === 'bigsix' ? .95 : .44); return o;
  };
  const draw = () => {
    shadowsOnly(false); const me = playing ? player.pos : camera.position, k = Qy.dpr < 1 ? 0.6 : Qy.dpr > 1 ? 1.6 : 1; camera.updateMatrixWorld(); post.follow(walkers()); post.hot = restless();
    if (W.mirror?.visible) W.mirror.draw(renderer, scene, camera, post.cw, post.ch, (eye, at) => { cull(eye, W, me, k, at); crowd.far(eye); flushUber(renderer); });
    cull(camera, W, me, k); crowd.far(camera); flushUber(renderer); post.render();
  };
  let away = 0; // when another window has the focus, draw less often and leave the computer free
  const loop = now => {
    if (lost) { last = now; return; } const raw = (now - last) / 1000; away = document.hasFocus() ? 0 : away + 1; const idle = away > 240; if (idle && raw < 0.045) return; last = now; step(Math.min(raw, 0.05)); if (playing) { if (frame & 1 || player.mode === 'seated' || ui.modal) ui.update(locked, game); friends.names(camera, ui.modal || studio.on || wheel.on); if (frame % 20 === 0) { ui.dock.crowd(online.others, lobby.unread); if (ui.modal === 'friends') lobby.draw(); } } draw();
    if (raw < 0.25 && !document.hidden && !idle) { const top = Math.min(Qy.dpr, devicePixelRatio || 1), q = pace.frame(raw, ratio, Math.min(Qy.min, top), top, W.floor + player.mode + (player.seat?.table?.kind || '')); if (q) { ratio = q; size(); } if (!pace.n && !fpsEl.hidden) fpsEl.textContent = `${Math.round(1000 / pace.ms)} fps · ${ratio.toFixed(2)}x`; }
  };
  if (upstairs) { await progress(90, 'Taking the lift up'); go(at.f, at.x, at.z, at.yaw); } await progress(94, 'Dealing you in'); try { studio.portrait(document.createElement('canvas')); } catch (e) { console.warn('No portrait', e); } step(0.016); renderer.info.autoReset = true; draw(); await progress(100, 'Ready');
  $('loading').hidden = true; $('enter').hidden = false; $('enter').focus({ preventScroll: true }); renderer.setAnimationLoop(loop); online.start();
  relight = () => { for (const k in envs) delete envs[k]; reflect(); }; self.claude?.hot?.snapshot?.(() => ({ v: LAYOUT, x: player.seat?.entry?.[0] ?? player.pos.x, z: player.seat?.entry?.[1] ?? player.pos.z, f: W.floor, yaw: player.camYaw, save: JSON.parse(JSON.stringify(purse.d)) }));
  window.casino = { online, friends, lobby, visit, go, ride, trip, suite, emote, building, sound, confetti, get game() { return game; }, purse, studio, held, social, gate, quests, wheel, people, redress, post, THREE, scene, camera, renderer, player, crowd, W, ui, step, draw, setQuality, key, spots, enter: () => $('enter').click() }; // handy for testing
}
if (self.claude?.hot?.ready) self.claude.hot.ready(start); else start(self.claude?.hot?.data ?? {});
