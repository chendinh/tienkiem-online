'use client';
import Link from 'next/link';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import * as L from '@/lib/link';
import * as C from '@/lib/content';
import { getAudio, sfx } from '@/lib/audio';
import { useFx } from '../fx/FxProvider';
import { HELP } from '../Help';
import { InfoTip } from '../ds/InfoTip';
import { PayLine, usePay } from './pay';

// Nối Linh Thú: the classic "connect two that are alike". Plain DOM: a tile is a button moved by its transform only, the line is one small SVG, and nothing runs while nobody plays except the
// slow bits of air of the scene (a dozen spans, none at the low effects level). The rules are in lib/link.ts. The game, the stars and Thú Phổ are kept in this browser only.
// `stRef` is the board; every change goes through it at once, so quick taps are never lost to an animation. What is seen flying is a copy on top (Hit).
const KEY = 'tutien-link', KEY_P = 'tutien-link-p';
const COMBO_MS = 6000, HELP_AT = 5;
interface Progress { stars: Record<string, number>; best: Record<string, number>; seen: Record<string, number>; calm: boolean }
const NONE: Progress = { stars: {}, best: {}, seen: {}, calm: false };
const load = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const store = (k: string, v: unknown) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const readProgress = (): Progress => { const p = load(KEY_P) as Partial<Progress> | null; return { stars: p?.stars || {}, best: p?.best || {}, seen: p?.seen || {}, calm: !!p?.calm }; };
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
const SP = new Map(C.SPECIES.map((s) => [s.id, s]));
const colorOf = (sp: string) => C.EL[SP.get(sp)?.el[0] || '']?.color || '#e9d27a';
const picPos = (sp: string) => { const [x, y] = L.sheetAt(sp); return `${(x / (L.SHEET.cols - 1)) * 100}% ${(y / (L.SHEET.rows - 1)) * 100}%`; };
const Beast = ({ sp, className = '' }: { sp: string; className?: string }) => <i className={`lk-pic ${className}`} style={{ backgroundPosition: picPos(sp) }} />;
const sceneVars = (s: L.Scene) => ({ '--f1': s.face[0], '--f2': s.face[1], '--edge': s.edge, '--halo': s.halo }) as CSSProperties;
const fetchPic = (src: string) => new Promise<void>((ok) => { const im = new Image(); im.onload = im.onerror = () => ok(); im.src = src; });
const Stars = ({ n }: { n: number }) => <span className="lk-stars" aria-label={`${n} sao`}>{[1, 2, 3].map((k) => <i key={k} className={k <= n ? 'on' : ''}>★</i>)}</span>;

const AIR_N = 14;
const Air = memo(function Air({ kind }: { kind: L.Air }) {
  return <div className={`lk-air ${kind}`} aria-hidden="true">{Array.from({ length: AIR_N }, (_, i) => { const r = (k: number) => ((i * 7919 + k * 104729) % 997) / 997; return <i key={i} style={{ left: `${r(1) * 100}%`, '--y': `${r(5) * 90}%`, '--s': 0.6 + r(2) * 0.9, '--t': `${9 + r(3) * 11}s`, '--dl': `${-r(4) * 20}s`, '--dx': `${(r(6) - 0.5) * 30}vw` } as CSSProperties} />; })}</div>;
});

interface TileP { t: L.Tile; x: number; y: number; on: boolean; hint: boolean; aim: boolean; onTap: (id: number) => void }
const TileView = memo(function TileView({ t, x, y, on, hint, aim, onTap }: TileP) {
  return (
    <button type="button" data-id={t.id} className={`lk-tile${on ? ' on' : ''}${t.gold ? ' gold' : ''}${t.ice ? ' ice' : ''}${hint ? ' hint' : ''}${aim ? ' aim' : ''}`} style={{ '--x': x, '--y': y, '--el': colorOf(t.sp) } as CSSProperties}
      aria-label={`${SP.get(t.sp)?.name}${t.ice ? ', đóng băng' : ''}`} aria-pressed={on} onPointerDown={(e) => { if (e.button === 0) onTap(t.id); }} onClick={(e) => { if (e.detail === 0) onTap(t.id); }}>
      <span className="lk-in" style={{ animationDelay: `${(x + y) * 26}ms` }}><span className="lk-face"><Beast sp={t.sp} />{t.ice && <span className="lk-ice" />}</span></span>
    </button>
  );
});

interface Hit { key: number; path: L.Pt[]; sp: string; cut: boolean; w: number; h: number; n: number }
interface Help { key: number; sp: string }
type Phase = 'map' | 'load' | 'play' | 'won' | 'lost';

export function LinkGame() {
  const fx = useFx();
  const { note, pay, clear } = usePay();
  const [prog, setProg] = useState<Progress>(NONE), progRef = useRef(NONE);
  const [saved, setSaved] = useState<L.Saved | null>(null);
  const [phase, setPhase] = useState<Phase>('map'), [round, setRound] = useState(1), [album, setAlbum] = useState(false);
  const [st, setSt] = useState<L.State | null>(null), [game, setGame] = useState(0);   // game: a new number for every deal, so the tiles fly in again
  const [sel, setSel] = useState<number | null>(null), [hint, setHint] = useState<number[]>([]), [cut, setCut] = useState(false);
  const [hits, setHits] = useState<Hit[]>([]), [shout, setShout] = useState<{ key: number; text: string; big?: boolean } | null>(null), [help, setHelp] = useState<Help | null>(null);
  const [combo, setCombo] = useState({ n: 0, key: 0 }), [result, setResult] = useState({ sec: 0, stars: 0, fresh: false });
  const [size, setSize] = useState({ cw: 40, ch: 44 });
  const stRef = useRef<L.State | null>(null), selRef = useRef<number | null>(null), cutRef = useRef(false), phaseRef = useRef<Phase>('map'), calmRef = useRef(false);
  const sec = useRef(0), last = useRef(0), chain = useRef(0), seq = useRef(0), run = useRef(0), timers = useRef<number[]>([]);
  const arena = useRef<HTMLDivElement>(null), board = useRef<HTMLDivElement>(null), bar = useRef<HTMLElement>(null), clock = useRef<HTMLElement>(null), lowRef = useRef(false);
  const [low, setLow] = useState(false);

  const go = (p: Phase) => { phaseRef.current = p; setPhase(p); };
  const later = (ms: number, f: () => void) => { const me = run.current; timers.current.push(window.setTimeout(() => { if (run.current === me) f(); }, ms)); };
  const hush = () => { run.current++; timers.current.forEach(clearTimeout); timers.current = []; };
  const pick = (id: number | null) => { selRef.current = id; setSel(id); };
  const aim = (on: boolean) => { cutRef.current = on; setCut(on); };
  const keep = (p: Progress) => { progRef.current = p; setProg(p); store(KEY_P, p); };
  const save = useCallback(() => { const s = stRef.current; if (phaseRef.current === 'play' && s && L.left(s)) store(KEY, { st: s, sec: Math.round(sec.current * 10) / 10, calm: calmRef.current }); }, []);

  useEffect(() => {
    getAudio();   // follows the sound settings of the game
    const p = readProgress(); progRef.current = p; setProg(p); setSaved(L.readSaved(load(KEY)));
    setRound(L.roundOf(Math.min(L.LV_MAX, top(p))));
    const vis = () => { if (document.hidden) save(); };
    document.addEventListener('visibilitychange', vis); window.addEventListener('pagehide', save);
    return () => { save(); hush(); document.removeEventListener('visibilitychange', vis); window.removeEventListener('pagehide', save); };
  }, [save]);

  // ---------- the clock: written straight into the bar. It waits while the page is hidden or the guide is open
  const limit = st ? L.secondsOf(st.lv) : 1;
  const tick = useCallback(() => {
    const s = stRef.current; if (!s) return;
    const all = L.secondsOf(s.lv), rest = Math.max(0, all - sec.current), calm = calmRef.current;
    if (bar.current) bar.current.style.transform = `scaleX(${calm ? 1 - L.left(s) / (s.w * s.h) : rest / all})`;
    if (clock.current) clock.current.textContent = fmt(calm ? sec.current : Math.ceil(rest));
    const l = !calm && rest < Math.min(20, all * 0.15); if (l !== lowRef.current) { lowRef.current = l; setLow(l); }
    return calm || rest > 0;
  }, []);
  useEffect(() => {
    if (phase !== 'play') return;
    tick(); let at = performance.now();
    const t = setInterval(() => {
      const now = performance.now(), dt = Math.min(1, (now - at) / 1000); at = now;
      if (document.hidden || document.querySelector('.infoModal') || !L.left(stRef.current!)) return;   // (the last pair is gone: the time stands)
      sec.current += dt;
      if (!tick() && phaseRef.current === 'play') { hush(); store(KEY, null); setSaved(null); pick(null); aim(false); setHint([]); go('lost'); sfx('fail'); }
    }, 200);
    return () => clearInterval(t);
  }, [phase, game, tick]);

  // ---------- the size of a tile: the whole board, with the lane around it, always fits
  useLayoutEffect(() => {
    const el = arena.current; if (!el || !st) return;
    const fit = () => {
      const W = el.clientWidth, H = el.clientHeight, cw = Math.min(W / (st.w + 0.8), H / (st.h + 0.8), 84), ch = Math.min(cw * 1.16, H / (st.h + 0.8));
      if (W && H) setSize({ cw: Math.floor(cw * 10) / 10, ch: Math.floor(ch * 10) / 10 });
    };
    fit(); const o = new ResizeObserver(fit); o.observe(el); return () => o.disconnect();
  }, [st?.w, st?.h, phase === 'map']);   // eslint-disable-line react-hooks/exhaustive-deps

  const begin = async (next: L.State, at: number, calm: boolean) => {
    hush(); clear(); const me = run.current;
    stRef.current = next; sec.current = at; calmRef.current = calm; last.current = 0; chain.current = 0; lowRef.current = false;
    pick(null); aim(false); setHint([]); setHits([]); setShout(null); setHelp(null); setCombo({ n: 0, key: 0 }); setLow(false); setSt(next); go('load');
    const s = L.sceneOf(next.lv);
    await Promise.race([Promise.all([fetchPic(L.SHEET.src), fetchPic(s.pic)]), new Promise((r) => setTimeout(r, 5000))]);
    if (run.current !== me) return;
    setGame((g) => g + 1); go('play'); sfx('open');
    say(`${L.FLOWS[s.flow].icon} ${L.FLOWS[s.flow].say}`);
    if (at === 0) save();
  };
  const start = (lv: number) => begin(L.deal(lv), 0, progRef.current.calm);
  const resume = () => { if (saved) begin(saved.st, saved.sec, saved.calm); };
  const toMap = () => { save(); hush(); clear(); setSaved(L.readSaved(load(KEY))); setRound(L.roundOf(stRef.current?.lv || 1)); go('map'); };

  const say = (text: string, big = false) => { const key = ++seq.current; setShout({ key, text, big }); later(1500, () => setShout((s) => (s?.key === key ? null : s))); };
  const spot = (x: number, y: number) => { const r = board.current?.getBoundingClientRect(); return r ? { x: r.left + (x + 0.5) * size.cw, y: r.top + (y + 0.5) * size.ch } : {}; };
  const shake = (ids: number[]) => { for (const id of ids) { const el = board.current?.querySelector<HTMLElement>(`[data-id="${id}"]`); if (el) { el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); } } };

  const settle = () => {   // after a pair is gone: the end, or a board with no way left
    const s = stRef.current!;
    if (!L.left(s)) { later(650, win); store(KEY, null); setSaved(null); return; }
    if (!L.findMove(s)) later(620, () => { const r = L.rescue(stRef.current!, Math.random, true); if (!r.changed) return; stRef.current = r.state; setSt(r.state); pick(null); setHint([]); say('Hết đường nối, đảo trận'); sfx('whoosh'); save(); });
    save();
  };
  const resolve = (m: L.Move, by: 'tap' | 'cut' | 'help') => {
    const s = stRef.current!, key = ++seq.current, color = colorOf(m.sp), [a, b] = [m.path[0], m.path[m.path.length - 1]];
    const now = performance.now(), n = by !== 'tap' ? 0 : now - last.current < COMBO_MS ? chain.current + 1 : 1;
    stRef.current = m.state; setSt(m.state); pick(null); setHint([]); aim(false);
    setHits((h) => [...h.slice(-5), { key, path: m.path, sp: m.sp, cut: by === 'cut' && m.path.length === 2, w: s.w, h: s.h, n: by === 'tap' ? n : 0 }]); later(900, () => setHits((h) => h.filter((x) => x.key !== key)));
    const p = progRef.current; keep({ ...p, seen: { ...p.seen, [m.sp]: (p.seen[m.sp] || 0) + 1 } });
    later(190, () => { for (const [x, y] of [a, b]) { fx.burst({ ...spot(x, y), kind: 'spark', color, count: 9 }); fx.burst({ ...spot(x, y), kind: m.gold ? 'gold' : 'qi', color, count: 7 }); } });
    if (m.melted.length) sfx('equip');
    let assist = m.gold;
    if (by === 'tap') {
      last.current = now; chain.current = n;
      setCombo({ n, key }); later(COMBO_MS, () => setCombo((c) => (c.key === key ? { n: 0, key: 0 } : c)));
      if (n % HELP_AT === 0) assist = true;
      if (m.gold) say('Dị Biến hiện linh!', true); else if (assist) say(`Liên hoàn ×${n}`, true);
      sfx(m.gold ? 'rare' : n >= 3 ? 'tame' : 'chime');
      if (n >= 3) { fx.ring({ ...spot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), color, size: 70 + Math.min(n, 10) * 14 }); }
    } else sfx(by === 'cut' ? 'whoosh' : 'chime');
    if (assist && L.left(m.state)) { later(360, () => setHelp({ key, sp: m.sp })); later(820, () => { const o = stRef.current!, q = L.findMove(o), mv = q && L.play(o, q[0], q[1]); if (mv) resolve(mv, 'help'); }); later(1400, () => setHelp((h) => (h?.key === key ? null : h))); }
    settle();
  };

  const tap = (id: number) => {
    const s = stRef.current; if (!s || phaseRef.current !== 'play') return;
    const i = s.cells.findIndex((t) => t?.id === id); if (i < 0) return;
    const t = s.cells[i]!;
    if (cutRef.current) {   // the sword: the tapped creature and one like it, wherever that is
      const j = s.cells.findIndex((o, k) => k !== i && o?.sp === t.sp), m = j < 0 ? null : L.play(s, i, j, true);
      if (m) { const o = { ...m.state, tools: { ...m.state.tools, cut: m.state.tools.cut - 1 } }; resolve({ ...m, state: o }, 'cut'); }
      return;
    }
    if (t.ice) { shake([id]); sfx('tick'); return; }
    const was = selRef.current === null ? -1 : s.cells.findIndex((o) => o?.id === selRef.current);
    if (was === i) { pick(null); return; }
    if (was >= 0 && s.cells[was]!.sp === t.sp) {
      const m = L.play(s, was, i);
      if (m) resolve(m, 'tap'); else { shake([s.cells[was]!.id, id]); pick(null); sfx('tick'); }
      return;
    }
    pick(id); sfx('tick');
  };
  const tapRef = useRef(tap); tapRef.current = tap;
  const onTap = useCallback((id: number) => tapRef.current(id), []);

  const use = (k: keyof L.Tools) => {
    const s = stRef.current; if (!s || phase !== 'play' || s.tools[k] < 1) return;
    if (k === 'cut') { pick(null); aim(!cutRef.current); return; }
    const tools = { ...s.tools, [k]: s.tools[k] - 1 }; aim(false);
    if (k === 'hint') { const m = L.findMove(s); if (!m) return; stRef.current = { ...s, tools }; setHint(m.map((i) => s.cells[i]!.id)); pick(null); sfx('chime'); }
    else { stRef.current = { ...L.rescue(s).state, tools }; setHint([]); pick(null); sfx('whoosh'); }
    setSt(stRef.current); save();
  };

  const win = () => {
    const s = stRef.current!, t = Math.round(sec.current), stars = L.starsOf(s.lv, t), p = progRef.current, old = p.best[s.lv];
    const fresh = !!old && t < old;
    keep({ ...p, stars: { ...p.stars, [s.lv]: Math.max(stars, p.stars[s.lv] || 0) }, best: { ...p.best, [s.lv]: old ? Math.min(old, t) : t } });
    setResult({ sec: t, stars, fresh }); pick(null); go('won'); pay('link', { level: s.lv, sec: t });
    sfx('gong'); later(180, () => sfx('rare'));
    const W = window.innerWidth, H = window.innerHeight, halo = L.sceneOf(s.lv).halo;
    fx.ring({ x: W / 2, y: H * 0.4, color: halo, size: 360 });
    for (let k = 0; k < 4; k++) later(k * 260, () => fx.burst({ x: W * (0.2 + ((k * 37) % 60) / 100), y: H * (0.25 + (k % 2) * 0.16), kind: k % 2 ? 'petals' : 'gold', count: 16 }));
  };

  const lv = st?.lv || 1, open = top(prog), view = phase === 'map' ? L.sceneOf(Math.min(open, L.LV_MAX)) : L.sceneOf(lv), flow = L.FLOWS[view.flow];
  const tiles = useMemo(() => (st?.cells || []).flatMap((t, i) => (t ? [{ t, x: i % st!.w, y: Math.floor(i / st!.w) }] : [])).sort((a, b) => a.t.id - b.t.id), [st]);
  const gone = st ? 1 - tiles.length / (st.w * st.h) : 0;
  const px = ([x, y]: L.Pt, h: Hit) => `${((x < 0 ? -0.72 : x >= h.w ? h.w - 0.28 : x) + 0.5) * size.cw},${((y < 0 ? -0.72 : y >= h.h ? h.h - 0.28 : y) + 0.5) * size.ch}`;

  return (
    <main className={`mg lk${view.dark ? ' dark' : ''}${phase === 'map' ? ' at-map' : ''}`} style={sceneVars(view)}>
      {/* the scene comes out of the dark as the board empties, and stands in full light when it is done */}
      <div key={view.pic} className={`lk-sky${phase === 'won' ? ' won' : ''}`} aria-hidden="true"><img src={view.pic} alt="" /><span style={{ opacity: phase === 'won' ? 0 : phase === 'map' ? 0.66 : 0.48 - gone * 0.34 }} /></div>
      <Air kind={view.air} />

      <header className="mg-top lk-top">
        {phase === 'map' ? <Link href="/tro-choi" className="mg-back">‹ Giải Trí</Link> : <button type="button" className="mg-back" onClick={toMap}>‹ Bản đồ</button>}
        <h1>{phase === 'map' ? 'Nối Linh Thú' : <><small>Ải {lv}</small>{view.name}</>}</h1>
        <InfoTip {...HELP.link()} className="lk-info" />
      </header>

      {phase === 'map' && (
        <section className="lk-map">
          <div className="lk-modes" role="group" aria-label="Chế độ chơi">
            <button type="button" aria-pressed={!prog.calm} onClick={() => keep({ ...prog, calm: false })}>Tính giờ</button>
            <button type="button" aria-pressed={prog.calm} onClick={() => keep({ ...prog, calm: true })}>Thư thả</button>
            <button type="button" className="lk-book" onClick={() => setAlbum(true)}>Thú Phổ {Object.keys(prog.seen).length}/{C.SPECIES.length}</button>
          </div>
          {saved && <button type="button" className="lk-resume" onClick={resume}><img src={L.sceneOf(saved.st.lv).thumb} alt="" /><span><b>Chơi tiếp ải {saved.st.lv}</b><small>{L.sceneOf(saved.st.lv).name} · còn {L.left(saved.st) / 2} cặp</small></span><i aria-hidden="true">›</i></button>}
          {open > L.LOOP && <div className="lk-rounds"><button type="button" disabled={round < 2} onClick={() => setRound(round - 1)} aria-label="Vòng trước">‹</button><b>Vòng {round}</b><button type="button" disabled={round >= L.roundOf(Math.min(open, L.LV_MAX))} onClick={() => setRound(round + 1)} aria-label="Vòng sau">›</button></div>}
          <div className="lk-grid">
            {L.SCENES.map((s, i) => {
              const n = (round - 1) * L.LOOP + i + 1, ok = n <= open;
              return (
                <button key={n} type="button" className={`lk-stage${ok ? '' : ' no'}${n === open ? ' now' : ''}`} disabled={!ok} style={{ '--halo': s.halo } as CSSProperties} onClick={() => start(n)}>
                  <img src={s.thumb} alt="" draggable={false} /><em>{n}</em>
                  <span><b>{ok ? s.name : 'Chưa mở'}</b>{ok && <Stars n={prog.stars[n] || 0} />}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {phase !== 'map' && st && (
        <section className="lk-play">
          <div className={`lk-bar${low && phase === 'play' ? ' low' : ''}${phase === 'won' ? ' out' : ''}`}>
            <span className="lk-flow" title={flow.say}><i aria-hidden="true">{flow.icon}</i>{flow.name}</span>
            <span className="lk-meter" role="timer" aria-label={prog.calm ? 'Tiến độ' : 'Thời gian còn lại'}><i ref={bar} /><b ref={clock}>{fmt(calmRef.current ? 0 : limit)}</b></span>
            <span className="lk-left">Còn <b>{tiles.length / 2}</b></span>
          </div>
          <div ref={arena} className="lk-arena">
            <div key={game} ref={board} className={`lk-board${phase === 'load' ? ' wait' : ''}${phase === 'lost' ? ' lost' : ''}`} style={{ '--cw': `${size.cw}px`, '--ch': `${size.ch}px`, width: size.cw * st.w, height: size.ch * st.h } as CSSProperties}>
              {phase !== 'load' && tiles.map(({ t, x, y }) => <TileView key={t.id} t={t} x={x} y={y} on={sel === t.id} hint={hint.includes(t.id)} aim={cut} onTap={onTap} />)}
              {hits.map((h) => {
                const pts = h.path.map((p) => px(p, h)).join(' '), ends = [h.path[0], h.path[h.path.length - 1]];
                return (
                  <div key={h.key} className={`lk-hit${h.cut ? ' cut' : ''}`} style={{ '--el': colorOf(h.sp) } as CSSProperties} aria-hidden="true">
                    {ends.map(([x, y], k) => <span key={k} className="lk-ghost" style={{ '--x': x, '--y': y } as CSSProperties}><span className="lk-face" /><Beast sp={h.sp} /></span>)}
                    <svg width={size.cw * h.w} height={size.ch * h.h}>{['a', 'b', 'c'].map((c) => <polyline key={c} className={c} points={pts} pathLength={1} />)}</svg>
                    {h.n > 1 && <b className="lk-x" style={{ left: ((ends[0][0] + ends[1][0]) / 2 + 0.5) * size.cw, top: ((ends[0][1] + ends[1][1]) / 2 + 0.5) * size.ch }}>×{h.n}</b>}
                  </div>
                );
              })}
              {help && <div key={help.key} className="lk-help" style={{ '--el': colorOf(help.sp) } as CSSProperties} aria-hidden="true"><Beast sp={help.sp} /><b>{SP.get(help.sp)?.name} trợ trận</b></div>}
              {shout && <div key={shout.key} className={`lk-shout${shout.big ? ' big' : ''}`} aria-live="polite">{shout.text}</div>}
            </div>
            {phase === 'load' && <p className="lk-wait">Đang bày trận…</p>}
          </div>
          <div className={`lk-dock${phase === 'won' ? ' out' : ''}`}>
            <span key={combo.key} className={`lk-combo${combo.n ? ' on' : ''}`} style={{ '--n': combo.n ? ((combo.n - 1) % HELP_AT) + 1 : 0 } as CSSProperties}>
              <small>{combo.n ? `Liên hoàn ×${combo.n}` : 'Liên hoàn'}</small>
              <span>{Array.from({ length: HELP_AT }, (_, k) => <i key={k} className={combo.n && k <= (combo.n - 1) % HELP_AT ? 'on' : ''} />)}</span>
              <em />
            </span>
            {([['hint', 'Gợi ý'], ['mix', 'Đảo trận'], ['cut', 'Phi Kiếm']] as const).map(([k, name]) => <button key={k} type="button" className={`lk-tool${k === 'cut' && cut ? ' on' : ''}`} disabled={phase !== 'play' || st.tools[k] < 1} aria-pressed={k === 'cut' ? cut : undefined} onClick={() => use(k)}>{k === 'cut' && cut ? 'Chọn thú' : name}<b>{st.tools[k]}</b></button>)}
          </div>
        </section>
      )}

      {phase === 'won' && (
        <div className="lk-won" role="dialog" aria-label="Kết quả">
          <h2>Phá Trận!</h2>
          <div className="lk-wonbox">
            <Stars n={result.stars} />
            <p><b>{fmt(result.sec)}</b>{result.fresh && <em> · Kỷ lục mới</em>}</p>
            <PayLine note={note} />
            <div className="lk-btns">
              {lv < L.LV_MAX && <button type="button" className="mg-btn hot" onClick={() => start(lv + 1)}>Ải {lv + 1}</button>}
              <button type="button" className="mg-btn" onClick={() => start(lv)}>Chơi lại</button>
              <button type="button" className="mg-btn" onClick={toMap}>Bản đồ</button>
            </div>
          </div>
        </div>
      )}
      {phase === 'lost' && (
        <div className="mm-end" role="dialog" aria-modal="true" aria-label="Kết quả">
          <div className="mm-endbox">
            <h2>Hết giờ!</h2>
            <p>Còn <b>{tiles.length / 2}</b> cặp chưa nối</p>
            <div className="mm-btns"><button type="button" className="mg-btn hot" onClick={() => start(lv)}>Chơi lại</button><button type="button" className="mg-btn" onClick={toMap}>Bản đồ</button></div>
            {!prog.calm && <button type="button" className="mg-back lk-calm" onClick={() => { keep({ ...progRef.current, calm: true }); start(lv); }}>Chơi không tính giờ</button>}
          </div>
        </div>
      )}
      {album && <Album seen={prog.seen} onClose={() => setAlbum(false)} />}
    </main>
  );
}
// the board that can be entered: the one after the last that was finished
const top = (p: Progress) => Math.min(L.LV_MAX, Object.keys(p.stars).reduce((m, k) => Math.max(m, Number(k) || 0), 0) + 1);

// Thú Phổ: every creature that was paired, with a frame that grows richer; a tap opens its painting
function Album({ seen, onClose }: { seen: Record<string, number>; onClose: () => void }) {
  const [at, setAt] = useState<string | null>(null), sp = at ? SP.get(at) : null, n = at ? seen[at] || 0 : 0, r = L.rankOf(n);
  return (
    <div className="mm-end lk-album" role="dialog" aria-modal="true" aria-label="Thú Phổ" onClick={onClose}>
      <div className="mm-endbox" onClick={(e) => e.stopPropagation()}>
        <h2>Thú Phổ</h2>
        {sp ? (
          <button type="button" className={`lk-big r${r}`} style={{ '--el': colorOf(sp.id) } as CSSProperties} onClick={() => setAt(null)} aria-label="Về Thú Phổ">
            <img src={C.monsterArt(sp.id)} alt="" /><b>{sp.name}</b><small>{sp.el.join(' · ')} · đã nối {n} cặp{r < 3 ? ` · khung ${['đồng', 'bạc', 'vàng'][r]} ở ${L.RANKS[r as 0 | 1 | 2]} cặp` : ''}</small>
          </button>
        ) : (
          <div className="lk-beasts">{C.SPECIES.map((s) => { const k = seen[s.id] || 0; return <button key={s.id} type="button" className={`r${L.rankOf(k)}${k ? '' : ' no'}`} style={{ '--el': colorOf(s.id) } as CSSProperties} disabled={!k} onClick={() => setAt(s.id)} aria-label={k ? s.name : 'Chưa gặp'}><Beast sp={s.id} />{k > 0 && <small>{k}</small>}</button>; })}</div>
        )}
        <button type="button" className="mg-btn hot" onClick={sp ? () => setAt(null) : onClose}>{sp ? 'Quay lại' : 'Đóng'}</button>
      </div>
    </div>
  );
}
