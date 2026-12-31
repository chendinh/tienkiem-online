'use client';
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPE } from 'react';
import * as B from '@/lib/blocks';
import { WORLDS, worldOf, worldPic, worldThumb, worldVars, type World } from '@/lib/blockworlds';
import { getAudio, sfx } from '@/lib/audio';
import * as C from '@/lib/content';
import { useFx } from '../fx/FxProvider';
import { loadTex } from '../fx/SkillFx';
import { HELP } from '../Help';
import { InfoTip } from '../ds/InfoTip';
import { GameBg } from './GameBg';
import { PayLine, PayText, usePay } from './pay';

// Xếp Linh Ngọc: the block puzzle. Plain DOM; the rules are in lib/blocks.ts. The piece under the finger is moved by its transform only (no React render per move);
// React draws again only when the cell it would land on changes. The free game in progress and the best scores are kept in this browser only.
// Time mode: the clock of the turn lives in refs and is drawn by the animation frame straight into the bar (no React render per frame); React only hears when the red fire starts or the time is out.
// Once the score has opened the gate, a board left empty breaks through to the next world (lib/blockworlds.ts): `look` is the world on the screen, which follows the count in the game after the gate has opened.
const KEY = 'tutien-bp2', FAR = 'tutien-bp-gates', BEST = 'tutien-bp-best', BEST_T = 'tutien-bp-best-t';   // 2: gems became the five elements, with Linh Lực and tribulations
const MARK = [...B.ELS, 'Kiếp'];
// the techniques a broken line casts, by element: name and the picture (public/art/fx) that crosses the line
const ARTS: [name: string, tex: string][][] = [[],
  [['Vạn Kiếm Quy Tông', 'blade_wave'], ['Kim Quang Kiếm', 'slash_arc'], ['Phá Giáp Thương', 'thrust']],
  [['Vạn Diệp Phi Hoa', 'leaf'], ['Thanh Đằng Triền', 'vine']],
  [['Giao Long Xuất Hải', 'dragon'], ['Bích Ba Trảm', 'water_swirl']],
  [['Chu Tước Phần Thiên', 'phoenix'], ['Liệt Diễm Quyết', 'fire_swirl']],
  [['Khai Sơn Ấn', 'rock'], ['Phật Thủ Trấn Thiên', 'palm']],
];
const elColor = (el: number) => C.EL[B.ELS[el]]?.color || '#e9d27a';
const GOLD = '#e9d27a', BOLT = '#b78bff';
const store = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} };
const bestKey = (m: B.Mode) => (m === 'time' ? BEST_T : BEST);
const readBest = (m: B.Mode) => { try { return Math.max(0, Math.floor(Number(localStorage.getItem(bestKey(m))) || 0)); } catch { return 0; } };
const readGame = () => { try { return B.restore(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return null; } };
const readFar = () => { try { return Math.max(0, Math.floor(Number(localStorage.getItem(FAR)) || 0)); } catch { return 0; } };   // the most worlds broken in one game
const gem = (c: number) => ({ className: `bp-gem${c === B.STONE ? ' stone' : ''}`, 'data-mark': MARK[c], style: { '--c': `var(--h${c})`, '--g': `var(--g${c})` } as CSSProperties });
const skin = (w: World) => (w.cut === 'square' ? '' : ' skin');
const GATE = { open: 650, cover: 750, end: 3100 };   // ms after the break: the gate opens over the board, the new world is in place under it, the words are gone

interface Drag { slot: number; id: number; touch: boolean; x: number; y: number; sx: number; sy: number; moved: boolean }
interface Spell { row: boolean; i: number; el: number; name: string; tex: string; main?: string; beam?: string; hit?: string }
interface Burst { key: number; cells: { i: number; c: number }[]; spells: Spell[]; shouts: string[]; gain: number }
interface Gate { key: number; w: World; no: number; fresh: boolean }
interface Storm { key: number; cells: number[]; url?: string }

function PieceView({ p }: { p: B.Piece }) {
  const sh = B.SHAPES[p.s];
  return (
    <span className="bp-piece" style={{ '--w': sh.w, '--h': sh.h } as CSSProperties}>
      {sh.cells.map(([x, y]) => { const g = gem(p.c); return <i key={`${x}.${y}`} {...g} style={{ ...g.style, gridColumn: x + 1, gridRow: y + 1 }} />; })}
    </span>
  );
}

// Vạn Giới: the worlds met so far, and the ones still to be found
function Worlds({ far, now, onClose }: { far: number; now: number; onClose: () => void }) {
  const open = Math.min(WORLDS.length, far + 1);
  return (
    <div className="mm-end bp-worlds" role="dialog" aria-modal="true" aria-label="Vạn Giới" onClick={onClose}>
      <div className="mm-endbox" onClick={(e) => e.stopPropagation()}>
        <h2>Vạn Giới {open}/{WORLDS.length}</h2>
        <p>Đủ điểm thì Giới Môn mở, khi đó dọn sạch bàn để sang giới kế tiếp.</p>
        <ul>
          {WORLDS.map((w, i) => {
            const seen = i < open;
            return (
              <li key={w.id} className={`${seen ? '' : 'no'}${i === now ? ' now' : ''}`} style={worldVars(w) as CSSProperties}>
                <img src={worldThumb(w)} alt="" width={52} height={52} />
                <div>
                  <b>{seen ? w.name : 'Giới chưa khám phá'}</b>
                  <small>{seen ? w.gem : `Phá ${i} giới trong một ván`}</small>
                  {seen && <span className="bp-gems skin">{[1, 2, 3, 4, 5].map((c) => <i key={c} {...gem(c)} />)}</span>}
                </div>
              </li>
            );
          })}
        </ul>
        <button type="button" className="mg-btn hot" onClick={onClose}>Chơi tiếp</button>
      </div>
    </div>
  );
}

// the pictures are tinted once and kept (components/fx/SkillFx.ts); a spell that is not ready within a moment plays without them
const tex = async (id: string, color: string) => (await Promise.race([loadTex(id, color), new Promise<null>((r) => setTimeout(() => r(null), 250))]))?.url;
const spellOf = async (c: B.Cast, art?: [string, string]): Promise<Spell> => {
  const [name, id] = art || ARTS[c.el][Math.floor(Math.random() * ARTS[c.el].length)], color = elColor(c.el);
  const [main, beam, hit] = await Promise.all([tex(id, color), tex('beam', color), tex('burst_star', color)]);
  return { row: c.row, i: c.i, el: c.el, name, tex: id, main, beam, hit };
};

export function BlockPuzzle() {
  const fx = useFx();
  const { note, pay, clear } = usePay();
  const [game, setGame] = useState<B.State | null>(null);   // null until the saved game is read (the server draws an empty board)
  const [mode, setMode] = useState<B.Mode>('free'), [late, setLate] = useState(false), [low, setLow] = useState(false);   // late: the clock ran out
  const [best, setBest] = useState(0), [record, setRecord] = useState(false);
  const [drag, setDrag] = useState<number | null>(null), [target, setTarget] = useState<{ x: number; y: number } | null>(null);
  const [tool, setTool] = useState<'turn' | 'sword' | null>(null);
  const [burst, setBurst] = useState<Burst | null>(null), [storm, setStorm] = useState<Storm | null>(null), [over, setOver] = useState(false);
  const [rune, setRune] = useState<string>();
  const [look, setLook] = useState(0), [gate, setGate] = useState<Gate | null>(null), [far, setFar] = useState(0), [album, setAlbum] = useState(false);
  const board = useRef<HTMLDivElement>(null), float = useRef<HTMLDivElement>(null);
  const dr = useRef<Drag | null>(null), tg = useRef<{ x: number; y: number } | null>(null), seq = useRef(0), bestAtStart = useRef(0);
  const timers = useRef<number[]>([]), run = useRef(0);
  const gameRef = useRef<B.State | null>(null), turn = useRef({ end: 0, total: 1 }), clockBar = useRef<HTMLElement>(null), clockNum = useRef<HTMLElement>(null);
  gameRef.current = game;
  const arm = (realm: number) => { const total = B.turnSeconds(realm) * 1000; turn.current = { end: performance.now() + total, total }; };
  const later = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms)); };
  const hush = () => { run.current++; timers.current.forEach(clearTimeout); timers.current = []; };

  useEffect(() => {
    getAudio();   // follows the sound settings of the game
    const b = readBest('free'), g = readGame();
    setBest(b); bestAtStart.current = b;
    setGame(g || B.newGame()); setLook(g?.gates || 0); setFar(Math.max(readFar(), g?.gates || 0));
    loadTex('rune', GOLD).then((t) => t && setRune(t.url));
    for (let el = 1; el <= B.COLORS; el++) for (const [, id] of ARTS[el]) loadTex(id, elColor(el));
    loadTex('lightning', BOLT);
    return hush;
  }, []);
  useEffect(() => {
    if (!game) return;
    const done = B.isOver(game);
    if (mode === 'free') store(KEY, done ? null : JSON.stringify(game));   // only the free game is kept; the clock game is not
    if (game.gates > readFar()) store(FAR, String(game.gates));
    if (game.score > readBest(mode)) { store(bestKey(mode), String(game.score)); setBest(game.score); }
    if (!done) return;
    pay('blocks', { score: game.score });
    // a moment to see the last move (and any lightning) before the result
    const t = setTimeout(() => { setRecord(game.score > bestAtStart.current); setOver(true); sfx('fail'); }, 2200);
    return () => clearTimeout(t);
  }, [game, mode]);

  // linh cơ: the pieces waiting can empty the board. The picture of the next world is fetched as soon as the board gets low, so the gate opens on it.
  const open = !!game && B.gateOpen(game), wasOpen = useRef<boolean | null>(null);
  const luck = useMemo(() => !!game && B.gateOpen(game) && B.wipeable(game.board, game.tray.flatMap((p) => (p ? [p.s] : []))), [game]);
  useEffect(() => {   // the gate opens: said once, when the score gets there
    if (!game) return;
    if (open && wasOpen.current === false) { fx.ring({ ...spot(4, 4), color: worldOf(game.gates).glow, size: 260 }); sfx('gong'); }
    wasOpen.current = open;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, game]);
  const near = open && !!game && B.filled(game.board) <= B.WIPE_MAX, upcoming = worldOf((game?.gates || 0) + 1);
  useEffect(() => { if (near) new Image().src = worldPic(upcoming, matchMedia('(min-aspect-ratio: 1/1)').matches); }, [near, upcoming]);

  // the clock of the turn
  useEffect(() => {
    if (mode !== 'time' || over) return;
    let raf = 0, hiddenAt = 0, lastSec = -1, hot = false;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const g = gameRef.current;
      if (!g || B.isOver(g)) return;   // no place left: the result is on its way
      const { end, total } = turn.current, left = end - performance.now();
      if (left <= 0) { cancelAnimationFrame(raf); timeUp(g); return; }
      if (clockBar.current) clockBar.current.style.transform = `scaleX(${Math.min(1, left / total)})`;
      const sec = Math.ceil(left / 1000);
      if (sec !== lastSec) { lastSec = sec; if (clockNum.current) clockNum.current.textContent = ` ${sec}s`; }
      const h = left <= Math.max(3000, total * 0.3);   // the last third of the turn, and never less than 3 seconds
      if (h !== hot) { hot = h; setLow(h); }
    };
    // a hidden tab does not burn the turn
    const vis = () => { if (document.hidden) hiddenAt = performance.now(); else if (hiddenAt) { turn.current.end += performance.now() - hiddenAt; hiddenAt = 0; } };
    document.addEventListener('visibilitychange', vis);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); setLow(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, over]);
  const timeUp = (g: B.State) => {
    dr.current = null; tg.current = null; setDrag(null); setTarget(null); setTool(null);
    setLate(true); setRecord(g.score > bestAtStart.current); setOver(true); sfx('fail');
    pay('blocks', { score: g.score });
  };

  const restart = useCallback(() => {
    hush(); clear();
    if (game && !late && !B.isOver(game) && game.score > 0) pay('blocks', { score: game.score });   // a game given up is paid for what it scored (a finished one was paid as it ended)
    bestAtStart.current = readBest(mode); dr.current = null; tg.current = null;
    setDrag(null); setTarget(null); setTool(null); setBurst(null); setStorm(null); setOver(false); setRecord(false); setLate(false); setGate(null); setLook(0); setGame(B.newGame());
    if (mode === 'time') arm(0);
  }, [game, late, mode, pay, clear]);
  // the other way to play. The free game is already kept; a clock game given up is paid for what it scored
  const switchMode = (m: B.Mode) => {
    if (m === mode || !game) return;
    hush(); clear();
    if (mode === 'time' && !late && !B.isOver(game) && game.score > 0) pay('blocks', { score: game.score });
    const g = m === 'free' ? readGame() || B.newGame() : B.newGame();
    bestAtStart.current = readBest(m); setBest(readBest(m)); dr.current = null; tg.current = null;
    setDrag(null); setTarget(null); setTool(null); setBurst(null); setStorm(null); setOver(false); setRecord(false); setLate(false); setGate(null); setLook(g.gates);
    setMode(m); setGame(g);
    if (m === 'time') arm(g.realm);
  };

  // particles at a spot of the board, given in cells
  const spot = (cx: number, cy: number) => { const r = board.current?.getBoundingClientRect(); return r ? { x: r.left + (cx / B.N) * r.width, y: r.top + (cy / B.N) * r.height } : {}; };
  const shake = (hard: boolean) => { const el = board.current; if (!el) return; el.classList.remove('shake', 'hard'); void el.offsetWidth; el.classList.add('shake'); if (hard) el.classList.add('hard'); };

  // what follows a break: the techniques cross their lines, then a new realm calls the lightning down
  const celebrate = async (cells: { i: number; c: number }[], casts: B.Cast[], shouts: string[], gain: number, trib: B.Trib, gates: number | null, art?: [string, string]) => {
    const me = run.current, key = ++seq.current;
    if (casts.length) {
      const spells = await Promise.all(casts.map((c) => spellOf(c, art)));
      if (run.current !== me) return;
      if (trib.passed) shouts.push(`Vượt kiếp! +${trib.passed}`);
      setBurst({ key, cells, spells, shouts, gain });
      later(1300, () => setBurst((b) => (b?.key === key ? null : b)));
      const c = casts[0], mid = spot(c.row ? 4 : c.i + 0.5, c.row ? c.i + 0.5 : 4);
      fx.burst({ ...mid, kind: 'spark', color: elColor(c.el), count: 20 + casts.length * 10 });
      if (casts.length > 1 || casts.some((x) => x.sinh)) { fx.ring({ ...mid, color: elColor(c.el), size: 180 }); shake(casts.length > 2); }
      sfx('whoosh'); sfx(casts.length > 2 || casts.some((x) => x.sinh) || trib.passed ? 'rare' : casts.length > 1 ? 'tame' : 'chime');
    }
    if (gates !== null) {   // the board was emptied: the gate to the next world opens over it
      const k = ++seq.current, fresh = gates > far && gates < WORLDS.length;
      if (gates > far) setFar(gates);
      later(GATE.open, () => { setGate({ key: k, w: worldOf(gates), no: gates, fresh }); fx.ring({ ...spot(4, 4), color: worldOf(gates).glow, size: 320 }); shake(true); sfx('gong'); });
      later(GATE.open + GATE.cover, () => { setLook(gates); fx.burst({ ...spot(4, 4), kind: 'spark', color: worldOf(gates).glow, count: 40 }); sfx('rare'); });
      later(GATE.end, () => setGate((g) => (g?.key === k ? null : g)));
    }
    if (trib.realmUp === null) return;
    later(gates !== null ? GATE.end : casts.length ? 900 : 120, async () => {
      const url = await tex('lightning', BOLT);
      if (run.current !== me) return;
      const k = ++seq.current;
      setStorm({ key: k, cells: trib.strikes, url });
      later(1900, () => setStorm((s) => (s?.key === k ? null : s)));
      fx.flash('violet'); shake(true); sfx('thunder'); sfx('gong');
    });
  };

  // where the floating piece is (finger: lifted above it, so it is not hidden) and the cell it would land on
  const follow = useCallback(() => {
    const d = dr.current, f = float.current, bd = board.current;
    if (!d || !f || !bd || !game) return;
    const p = game.tray[d.slot]; if (!p) return;
    const sh = B.SHAPES[p.s], r = bd.getBoundingClientRect(), cell = bd.clientWidth / B.N, edge = (r.width - bd.clientWidth) / 2;
    const left = d.x - (sh.w * cell) / 2, top = d.touch ? d.y - sh.h * cell - Math.max(56, cell * 1.3) : d.y - (sh.h * cell) / 2;
    f.style.setProperty('--u', `${cell}px`);
    if (!f.dataset.k) {   // the piece grows from the size it had in the tray to the size of the board cells, instead of jumping
      const g = document.querySelector(`.bp-tray .bp-slot:nth-child(${d.slot + 1}) .bp-piece i`), u0 = g ? g.getBoundingClientRect().width + 2 : cell / 2;
      f.dataset.k = '1'; f.style.setProperty('--k', String(Math.min(1, Math.max(0.2, u0 / cell))));
    }
    f.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    // the nearest free place among the four cells around the exact spot
    const gx = (left - r.left - edge) / cell, gy = (top - r.top - edge) / cell;
    let hit: { x: number; y: number } | null = null, near = 0.8;
    for (const x of [Math.floor(gx), Math.ceil(gx)]) for (const y of [Math.floor(gy), Math.ceil(gy)]) {
      const dist = Math.hypot(x - gx, y - gy);
      if (dist < near && B.canPlace(game.board, p.s, x, y)) { near = dist; hit = { x, y }; }
    }
    if (hit?.x !== tg.current?.x || hit?.y !== tg.current?.y) { tg.current = hit; setTarget(hit); }
  }, [game]);
  useLayoutEffect(() => { if (drag !== null) follow(); }, [drag, follow]);

  const turnPiece = (slot: number) => { const next = game && B.turn(game, slot); if (!next) return false; setGame(next); sfx('equip'); return true; };

  const lift = (slot: number) => (e: RPE<HTMLDivElement>) => {
    if (dr.current || over || !game?.tray[slot] || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    if (tool === 'turn') { if (turnPiece(slot)) setTool(null); return; }
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    dr.current = { slot, id: e.pointerId, touch: e.pointerType !== 'mouse', x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
    setTool(null); tg.current = null; setTarget(null); setDrag(slot);
  };
  const move = (e: RPE) => { const d = dr.current; if (!d || d.id !== e.pointerId) return; d.x = e.clientX; d.y = e.clientY; if (Math.hypot(d.x - d.sx, d.y - d.sy) > 10) d.moved = true; follow(); };
  const drop = (e: RPE, cancel = false) => {
    const d = dr.current; if (!d || d.id !== e.pointerId) return;
    if (!cancel) { d.x = e.clientX; d.y = e.clientY; follow(); }
    const at = tg.current; dr.current = null; tg.current = null; setDrag(null); setTarget(null);
    if (cancel || !game) return;
    if (!d.moved) { if (game.tray[d.slot]?.r) turnPiece(d.slot); return; }   // a tap on a piece that carries the charm turns it
    if (!at) return;
    const m = B.play(game, d.slot, at.x, at.y);
    if (!m) return;
    const p = game.tray[d.slot]!, full = game.board.slice();
    for (const [x, y] of B.SHAPES[p.s].cells) full[(at.y + y) * B.N + at.x + x] = p.c;
    const shouts: string[] = [];
    if (m.wiped) shouts.push('Vạn Pháp Quy Nhất!');
    if (m.casts.some((c) => c.sinh)) shouts.push('Ngũ Hành Tương Sinh ×2');
    if (m.casts.length && m.state.combo > 1) shouts.push(`Kiếm Ý ×${m.state.combo}`);
    if (!m.casts.length) sfx('tick');
    setGame(m.state);
    if (mode === 'time') { arm(m.state.realm); if (m.broke) turn.current.end += GATE.end; }   // a new turn, as long as the new realm allows; it waits for the gate
    celebrate(m.placed.cleared.map((i) => ({ i, c: full[i] })), m.casts, shouts, m.gain, m.trib, m.broke ? m.state.gates : null);
  };

  const cut = (e: RPE<HTMLDivElement>) => {
    if (tool !== 'sword' || !game) return;
    const r = e.currentTarget.getBoundingClientRect();
    const m = B.sword(game, Math.floor(((e.clientY - r.top) / r.height) * B.N));
    if (!m) return;
    setTool(null); setGame(m.state);
    if (mode === 'time' && m.broke) turn.current.end += GATE.end;
    celebrate(m.cleared.map((i) => ({ i, c: game.board[i] })), [m.cast], m.wiped ? ['Vạn Pháp Quy Nhất!'] : [], m.gain, m.trib, m.broke ? m.state.gates : null, ['Phi Kiếm', 'blade_wave']);
  };
  const useRedeal = () => { const next = game && B.redeal(game); if (!next) return; setTool(null); setGame(next); sfx('open'); fx.burst({ ...spot(4, 9), kind: 'qi' }); };

  const held = drag !== null ? game?.tray[drag] || null : null;
  const ghost = new Set<number>(), will = new Set<number>();
  let opens = false;   // letting go here would empty the board
  if (game && held && target) {
    for (const [x, y] of B.SHAPES[held.s].cells) ghost.add((target.y + y) * B.N + target.x + x);
    const after = B.put(game.board, held, target.x, target.y);
    for (const i of after.cleared) will.add(i);
    opens = open && after.board.every((v) => !v);
  }
  const realm = game?.realm || 0, here = B.REALMS[realm], next = B.REALMS[realm + 1];
  const progress = next ? Math.min(1, Math.max(0, ((game?.score || 0) - here.at) / (next.at - here.at))) : 1;
  const energy = game?.energy || 0;
  const stuck = !!game && !B.canPlaceAny(game) && !B.isOver(game);
  const hint = tool === 'sword' ? 'Chạm vào hàng muốn chém' : tool === 'turn' ? 'Chạm vào khối muốn xoay' : stuck ? 'Hết chỗ đặt, hãy dùng pháp bảo!' : opens ? 'Thả tay để Phá Giới!' : luck ? 'Linh cơ: các khối này dọn sạch được bàn' : game?.kiep ? 'Đang độ kiếp: phá hết Kiếp Thạch' : game && game.combo > 1 ? `Kiếm Ý ×${game.combo}` : '';
  const world = worldOf(look), tier = open ? 'Giới Môn đã mở: dọn sạch bàn!' : `${world.name} · Giới Môn: ${game?.gateAt ?? B.REALMS[1].at} điểm`;
  const TOOLS = [
    { id: 'turn', name: 'Định Thân Phù', cost: B.COST.turn, run: () => setTool(tool === 'turn' ? null : 'turn') },
    { id: 'redeal', name: 'Càn Khôn Đỉnh', cost: B.COST.redeal, run: useRedeal },
    { id: 'sword', name: 'Phi Kiếm', cost: B.COST.sword, run: () => setTool(tool === 'sword' ? null : 'sword') },
  ];

  return (
    <main className={`mg bp${skin(world)}`} style={worldVars(world) as CSSProperties}>
      {mode === 'time' && low && !over && <div className="bp-fire" aria-hidden="true"><i /><i /><i /><i /></div>}
      <GameBg id="xepngoc" />
      {look > 0 && <picture key={look} className="bp-sky" aria-hidden="true"><source media="(min-aspect-ratio: 1/1)" srcSet={worldPic(world, true)} /><img src={worldPic(world)} alt="" /></picture>}
      <header className="mg-top bp-top">
        <Link href="/tro-choi" className="mg-back">‹ Giải Trí</Link>
        <h1>Xếp Linh Ngọc</h1>
        <div className="bp-right">
          <div className="bp-modes" role="group" aria-label="Chế độ chơi">
            <button type="button" aria-pressed={mode === 'free'} onClick={() => switchMode('free')}>Tự do</button>
            <button type="button" aria-pressed={mode === 'time'} onClick={() => switchMode('time')}>Giờ{mode === 'time' && <b ref={clockNum} />}</button>
          </div>
          <InfoTip {...HELP.blocks(B.COMBO_GRACE, B.WIPE_BONUS, B.COST, B.KIEP_ENERGY, { base: B.TURN_BASE, step: B.TURN_STEP, min: B.TURN_MIN })} className="bp-info" />
        </div>
      </header>

      <section className="bp-play">
        <div className="bp-bar">
          <span>Kỷ lục <b>{best}</b></span>
          <strong aria-live="polite">{game?.score ?? 0}</strong>
          <button type="button" className="bp-new" onClick={restart} disabled={!game || game.score === 0}>Ván mới</button>
        </div>
        <div className="bp-realm">
          <b>{here.name}</b>
          <span className="bp-meter"><i style={{ transform: `scaleX(${progress})` }} /></span>
          <small>{next ? `${next.name} ${next.at}` : 'Đỉnh phong'}</small>
        </div>
        <div className={`bp-hint${opens || (luck && !tool && !stuck) ? ' luck' : game?.kiep || stuck ? ' warn' : ''}`}>
          {hint || (!over && note && <PayText note={note} />) || (mode === 'time' ? <span>{tier}</span> : <button type="button" className="bp-tier" onClick={() => setAlbum(true)}>{tier} ›</button>)}
        </div>

        <div ref={board} className={`bp-board${game?.kiep ? ' kiep' : ''}${mode === 'time' && low && !over ? ' low' : ''}${tool === 'sword' ? ' aim' : ''}${open ? ' gated' : ''}${opens ? ' opens' : ''}`} onPointerDown={cut}>
          {mode === 'time' && <span className={`bp-clock${low && !over ? ' low' : ''}`} role="timer" aria-label="Thời gian của lượt"><i ref={clockBar} /></span>}
          {rune && <span className="bp-array" style={{ backgroundImage: `url(${rune})` }} aria-hidden="true" />}
          {(game?.board || B.emptyBoard()).map((v, i) => {
            const g = ghost.has(i), w = will.has(i), c = w && held ? held.c : v || (g && held ? held.c : 0), k = c ? gem(c) : null;
            return <span key={i} className="bp-cell">{k && <i {...k} className={`${k.className}${g && !v ? ' ghost' : ''}${w ? ' will' : ''}`} />}</span>;
          })}
          {burst && (
            <div key={burst.key} className="bp-fx" aria-hidden="true">
              {burst.cells.map(({ i, c }) => { const k = gem(c); return <i key={i} {...k} className={`${k.className} bp-pop`} style={{ ...k.style, gridColumn: (i % B.N) + 1, gridRow: Math.floor(i / B.N) + 1, animationDelay: `${(burst.spells[0]?.row ? i % B.N : Math.floor(i / B.N)) * 35}ms` }} />; })}
              {burst.spells.map((s) => (
                // a column is drawn as a row and turned a quarter with the whole square
                <div key={`${s.row}${s.i}`} className="bp-turn" style={s.row ? undefined : { transform: 'rotate(90deg)' }}>
                  <div className="bp-lane" style={{ top: `${(s.row ? s.i : B.N - 1 - s.i) * 12.5}%`, '--el': elColor(s.el) } as CSSProperties}>
                    {s.beam ? <img className="bp-beam" src={s.beam} alt="" /> : <span className="bp-beam plain" />}
                    {s.main && <img className={`bp-art${/swirl|leaf|rock|palm|vine/.test(s.tex) ? ' spin' : ''}`} src={s.main} alt="" />}
                    {s.hit && <img className="bp-hit" src={s.hit} alt="" />}
                  </div>
                </div>
              ))}
              <div className="bp-gain">
                {[...new Set(burst.spells.map((s) => s.name))].slice(0, 2).map((n) => <em key={n} style={{ color: elColor(burst.spells.find((s) => s.name === n)!.el) }}>{n}</em>)}
                {burst.shouts.map((t) => <b key={t}>{t}</b>)}
                <span>+{burst.gain}</span>
              </div>
            </div>
          )}
          {gate && (
            <div key={gate.key} className="bp-gate skin" style={worldVars(gate.w) as CSSProperties} aria-hidden="true">
              <span className="bp-portal"><img src={worldPic(gate.w)} alt="" /></span>
              <span className="bp-orbit">{[1, 2, 3, 4, 5].map((c) => { const g = gem(c); return <span key={c} style={{ '--a': `${c * 72 - 72}deg` } as CSSProperties}><i {...g} /></span>; })}</span>
              <div className="bp-newworld"><b>Phá Giới!</b><span>{gate.w.name}</span><small>{gate.fresh ? 'Giới mới khám phá' : `Đã phá ${gate.no} giới`}</small></div>
            </div>
          )}
          {storm && (
            <div key={storm.key} className="bp-storm" aria-hidden="true">
              {storm.url && storm.cells.map((i, n) => <img key={i} src={storm.url} alt="" style={{ left: `${((i % B.N) + 0.5) * 12.5}%`, height: `${(Math.floor(i / B.N) + 1) * 12.5 + 6}%`, animationDelay: `${n * 140}ms` }} />)}
              <div className="bp-up"><b>Đột phá!</b><span>{here.name}</span>{storm.cells.length > 0 && <small>Thiên kiếp giáng xuống</small>}</div>
            </div>
          )}
        </div>

        <div className="bp-dock">
        <div className="bp-tray">
          {[0, 1, 2].map((slot) => {
            const p = game?.tray[slot] || null;
            const dead = !!p && !!game && !B.fitsAnywhere(game.board, p.s);
            return (
              <div key={slot} className={`bp-slot${drag === slot ? ' held' : ''}${dead ? ' stuck' : ''}${tool === 'turn' && p ? ' aim' : ''}${p?.r ? ' charm' : ''}`} aria-label={p ? `Khối ${slot + 1}${dead ? ', không còn chỗ đặt' : ''}` : 'Ô trống'}
                onPointerDown={lift(slot)} onPointerMove={move} onPointerUp={(e) => drop(e)} onPointerCancel={(e) => drop(e, true)} onContextMenu={(e) => e.preventDefault()}>
                {p && <PieceView p={p} />}
                {p?.r && <span className="bp-turnmark" aria-hidden="true">↻</span>}
              </div>
            );
          })}
        </div>

        <div className="bp-power">
          <span className="bp-meter qi" aria-label={`Linh Lực ${energy} trên ${B.ENERGY_MAX}`}><i style={{ transform: `scaleX(${energy / B.ENERGY_MAX})` }} /><small>Linh Lực {energy}/{B.ENERGY_MAX}</small></span>
          {TOOLS.map((t) => (
            <button key={t.id} type="button" className={`bp-tool${tool === t.id ? ' on' : ''}`} disabled={!game || over || energy < t.cost} onClick={t.run} aria-pressed={tool === t.id}>
              <b>{t.name}</b><small>{t.cost} linh lực</small>
            </button>
          ))}
        </div>
        </div>
      </section>

      {held && <div ref={float} className="bp-float" aria-hidden="true"><PieceView p={held} /></div>}

      {album && <Worlds far={far} now={look % WORLDS.length} onClose={() => setAlbum(false)} />}
      {over && game && (
        <div className="mm-end" role="dialog" aria-modal="true" aria-label="Kết quả">
          <div className="mm-endbox">
            <h2>{late ? 'Hết giờ!' : 'Tẩu hỏa nhập ma!'}</h2>
            <p>Cảnh giới <b>{here.name}</b></p>
            <p className="bp-final">{game.score}</p>
            {late && <p>Hết thời gian của lượt</p>}
            <p>Đã phá <b>{game.lines}</b> hàng và cột{game.gates > 0 && <>, vượt <b>{game.gates}</b> giới</>}</p>
            <PayLine note={note} />
            {record ? <p className="mm-new">Kỷ lục mới!</p> : <p>Kỷ lục: <b>{best}</b></p>}
            <div className="mm-btns"><button type="button" className="mg-btn hot" onClick={restart}>Tu lại</button><Link href="/tro-choi" className="mg-btn bp-out">Giải Trí</Link></div>
            <Link href="/" className="mg-link">Về game</Link>
          </div>
        </div>
      )}
    </main>
  );
}
