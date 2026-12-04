'use client';
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPE } from 'react';
import * as B from '@/lib/blocks';
import { getAudio, sfx } from '@/lib/audio';
import { HELP } from '../Help';
import { InfoTip } from '../ds/InfoTip';

// Xếp Linh Ngọc: the block puzzle. Plain DOM; the rules are in lib/blocks.ts. The piece under the finger is moved by its transform only (no React render per move);
// React draws again only when the cell it would land on changes. The game in progress and the best score are kept in this browser only.
const KEY = 'tutien-bp', BEST = 'tutien-bp-best';
const HUE = ['', '#e8545a', '#f0923c', '#e9c63f', '#4fc97a', '#3fc3d6', '#5b8cf0', '#ad72e8'];
const store = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} };
const readBest = () => { try { return Math.max(0, Math.floor(Number(localStorage.getItem(BEST)) || 0)); } catch { return 0; } };
const readGame = () => { try { return B.restore(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return null; } };
const hue = (c: number) => ({ '--c': HUE[c] }) as CSSProperties;

interface Drag { slot: number; id: number; touch: boolean; x: number; y: number }
interface Burst { key: number; cells: { i: number; c: number }[]; gain: number; combo: number; wiped: boolean; at: number }

function PieceView({ p }: { p: B.Piece }) {
  const sh = B.SHAPES[p.s];
  return (
    <span className="bp-piece" style={{ '--w': sh.w, '--h': sh.h, ...hue(p.c) } as CSSProperties}>
      {sh.cells.map(([x, y]) => <i key={`${x}.${y}`} className="bp-gem" style={{ gridColumn: x + 1, gridRow: y + 1 }} />)}
    </span>
  );
}

export function BlockPuzzle() {
  const [game, setGame] = useState<B.State | null>(null);   // null until the saved game is read (the server draws an empty board)
  const [best, setBest] = useState(0), [record, setRecord] = useState(false);
  const [drag, setDrag] = useState<number | null>(null), [target, setTarget] = useState<{ x: number; y: number } | null>(null);
  const [burst, setBurst] = useState<Burst | null>(null), [over, setOver] = useState(false);
  const board = useRef<HTMLDivElement>(null), float = useRef<HTMLDivElement>(null);
  const dr = useRef<Drag | null>(null), tg = useRef<{ x: number; y: number } | null>(null), seq = useRef(0), bestAtStart = useRef(0);

  useEffect(() => {
    getAudio();   // follows the sound settings of the game
    const b = readBest(), g = readGame();
    setBest(b); bestAtStart.current = b;
    setGame(g || B.newGame());
  }, []);
  useEffect(() => {
    if (!game) return;
    const done = B.isOver(game);
    store(KEY, done ? null : JSON.stringify(game));
    if (game.score > readBest()) { store(BEST, String(game.score)); setBest(game.score); }
    if (!done) return;
    // a moment to see the last move before the result
    const t = setTimeout(() => { setRecord(game.score > bestAtStart.current); setOver(true); sfx('fail'); }, 900);
    return () => clearTimeout(t);
  }, [game]);
  useEffect(() => {
    if (!burst) return;
    const t = setTimeout(() => setBurst(null), 900);
    return () => clearTimeout(t);
  }, [burst]);

  const restart = useCallback(() => {
    bestAtStart.current = readBest(); dr.current = null; tg.current = null;
    setDrag(null); setTarget(null); setBurst(null); setOver(false); setRecord(false); setGame(B.newGame());
  }, []);

  // where the floating piece is (finger: lifted above it, so it is not hidden) and the cell it would land on
  const follow = useCallback(() => {
    const d = dr.current, f = float.current, bd = board.current;
    if (!d || !f || !bd || !game) return;
    const p = game.tray[d.slot]; if (!p) return;
    const sh = B.SHAPES[p.s], r = bd.getBoundingClientRect(), cell = bd.clientWidth / B.N, edge = (r.width - bd.clientWidth) / 2;
    const left = d.x - (sh.w * cell) / 2, top = d.touch ? d.y - sh.h * cell - Math.max(56, cell * 1.3) : d.y - (sh.h * cell) / 2;
    f.style.setProperty('--u', `${cell}px`);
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

  const lift = (slot: number) => (e: RPE<HTMLDivElement>) => {
    if (dr.current || over || !game?.tray[slot] || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    dr.current = { slot, id: e.pointerId, touch: e.pointerType !== 'mouse', x: e.clientX, y: e.clientY };
    tg.current = null; setTarget(null); setDrag(slot);
  };
  const move = (e: RPE) => { const d = dr.current; if (!d || d.id !== e.pointerId) return; d.x = e.clientX; d.y = e.clientY; follow(); };
  const drop = (e: RPE, cancel = false) => {
    const d = dr.current; if (!d || d.id !== e.pointerId) return;
    if (!cancel) { d.x = e.clientX; d.y = e.clientY; follow(); }
    const at = tg.current; dr.current = null; tg.current = null; setDrag(null); setTarget(null);
    if (cancel || !at || !game) return;
    const m = B.play(game, d.slot, at.x, at.y);
    if (!m) return;
    const n = m.placed.rows.length + m.placed.cols.length;
    if (n) {
      const p = game.tray[d.slot]!, full = game.board.slice();
      for (const [x, y] of B.SHAPES[p.s].cells) full[(at.y + y) * B.N + at.x + x] = p.c;
      setBurst({ key: ++seq.current, cells: m.placed.cleared.map((i) => ({ i, c: full[i] })), gain: m.gain, combo: m.state.combo, wiped: m.wiped, at: Math.min(0.8, Math.max(0.2, (at.y + 0.5) / B.N)) });
      sfx(m.wiped || n > 2 || m.state.combo > 3 ? 'rare' : n > 1 || m.state.combo > 1 ? 'tame' : 'chime');
    } else sfx('tick');
    setGame(m.state);
  };

  const held = drag !== null ? game?.tray[drag] || null : null;
  const ghost = new Set<number>(), will = new Set<number>();
  if (game && held && target) {
    for (const [x, y] of B.SHAPES[held.s].cells) ghost.add((target.y + y) * B.N + target.x + x);
    for (const i of B.put(game.board, held, target.x, target.y).cleared) will.add(i);
  }

  return (
    <main className="mg bp">
      <header className="mg-top">
        <Link href="/tro-choi" className="mg-back">‹ Giải Trí</Link>
        <h1>Xếp Linh Ngọc</h1>
        <InfoTip {...HELP.blocks(B.COMBO_GRACE, B.WIPE_BONUS)} className="bp-info" />
      </header>

      <section className="bp-play">
        <div className="bp-bar">
          <span>Kỷ lục <b>{best}</b></span>
          <strong aria-live="polite">{game?.score ?? 0}</strong>
          <button type="button" className="bp-new" onClick={restart} disabled={!game || game.score === 0}>Ván mới</button>
        </div>
        <div className="bp-combo">{game && game.combo > 1 ? `Liên kích ×${game.combo}` : ''}</div>

        <div ref={board} className="bp-board">
          {(game?.board || B.emptyBoard()).map((v, i) => {
            const g = ghost.has(i), w = will.has(i), c = w && held ? held.c : v || (g && held ? held.c : 0);
            return <span key={i} className="bp-cell">{c ? <i className={`bp-gem${g && !v ? ' ghost' : ''}${w ? ' will' : ''}`} style={hue(c)} /> : null}</span>;
          })}
          {burst && (
            <div key={burst.key} className="bp-fx" aria-hidden="true">
              {burst.cells.map(({ i, c }) => <i key={i} className="bp-gem bp-pop" style={{ gridColumn: (i % B.N) + 1, gridRow: Math.floor(i / B.N) + 1, ...hue(c) }} />)}
              <div className="bp-gain" style={{ top: `${burst.at * 100}%` }}>
                {burst.wiped && <b>Sạch bàn!</b>}
                {burst.combo > 1 && <b>Liên kích ×{burst.combo}</b>}
                <span>+{burst.gain}</span>
              </div>
            </div>
          )}
        </div>

        <div className="bp-tray">
          {[0, 1, 2].map((slot) => {
            const p = game?.tray[slot] || null;
            const stuck = !!p && !!game && !B.fitsAnywhere(game.board, p.s);
            return (
              <div key={slot} className={`bp-slot${drag === slot ? ' held' : ''}${stuck ? ' stuck' : ''}`} aria-label={p ? `Khối ${slot + 1}${stuck ? ', không còn chỗ đặt' : ''}` : 'Ô trống'}
                onPointerDown={lift(slot)} onPointerMove={move} onPointerUp={(e) => drop(e)} onPointerCancel={(e) => drop(e, true)} onContextMenu={(e) => e.preventDefault()}>
                {p && <PieceView p={p} />}
              </div>
            );
          })}
        </div>
      </section>

      {held && <div ref={float} className="bp-float" aria-hidden="true"><PieceView p={held} /></div>}

      {over && game && (
        <div className="mm-end" role="dialog" aria-modal="true" aria-label="Kết quả">
          <div className="mm-endbox">
            <h2>Hết chỗ đặt!</h2>
            <p className="bp-final">{game.score}</p>
            <p>Đã phá <b>{game.lines}</b> hàng và cột</p>
            {record ? <p className="mm-new">Kỷ lục mới!</p> : <p>Kỷ lục: <b>{best}</b></p>}
            <div className="mm-btns"><button type="button" className="mg-btn hot" onClick={restart}>Chơi lại</button><Link href="/tro-choi" className="mg-btn bp-out">Giải Trí</Link></div>
            <Link href="/" className="mg-link">Về game</Link>
          </div>
        </div>
      )}
    </main>
  );
}
