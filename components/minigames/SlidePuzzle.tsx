'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as PE } from 'react';
import * as C from '@/lib/content';
import * as S from '@/lib/slide';
import { HELP } from '../Help';
import { InfoTip } from '../ds/InfoTip';
import { PayLine, usePay } from './pay';

// Ghép Tranh Linh Thú: the picture of a creature is cut into pieces; push them through the hole until it is whole again. Plain DOM, only transforms move.
// The album (which pictures are done, the best times) and the unfinished picture are kept in this browser only.
type LvId = S.SlideLevel['id'];
type Best = { sec: number; moves: number };
type Album = Record<string, Partial<Record<LvId, Best>>>;
type Saved = { sp: string; lv: LvId; cells: number[]; moves: number; sec: number };
type Run = { sp: C.Species; lv: S.SlideLevel };
const K_ALBUM = 'tutien-gt-album', K_GAME = 'tutien-gt-game', K_SET = 'tutien-gt-set';
const load = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const store = (k: string, v: unknown) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const levelOf = (id: unknown) => S.SLIDE_LEVELS.find((l) => l.id === id);
const readSaved = (): Saved | null => {
  const g = load<Saved>(K_GAME), lv = levelOf(g?.lv);
  return g && lv && C.SPECIES.some((s) => s.id === g.sp) && S.validCells(g.cells, lv.n) && Number.isInteger(g.moves) && Number.isInteger(g.sec) && g.sec >= 0 ? g : null;
};
const colorOf = (sp: C.Species) => C.EL[sp.el[0]]?.color || '#e4bf55';
const picture = (src: string) => Promise.race([new Promise<void>((ok) => { const im = new Image(); im.onload = im.onerror = () => ok(); im.src = src; }), sleep(5000)]);

export function SlidePuzzle() {
  const [album, setAlbum] = useState<Album>({});
  const [saved, setSaved] = useState<Saved | null>(null);
  const [lv, setLv] = useState<LvId>('de');
  const [run, setRun] = useState<Run | null>(null);
  const [cells, setCells] = useState<number[]>([]);
  const [phase, setPhase] = useState<'load' | 'deal' | 'play' | 'done'>('load');
  const [moves, setMoves] = useState(0);
  const [nums, setNums] = useState(true), [peek, setPeek] = useState(false), [fresh, setFresh] = useState(false);
  const { note, pay, clear } = usePay();
  const token = useRef(0), shelf = useRef(0), sec = useRef(0), clock = useRef<HTMLElement>(null), board = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; cell: number; x: number; y: number; size: number; dx: number; dy: number; els: HTMLElement[]; off: number; t: number } | null>(null);

  useEffect(() => {
    setAlbum(load<Album>(K_ALBUM) || {}); setSaved(readSaved());
    const o = load<{ lv?: LvId; nums?: boolean }>(K_SET);
    if (levelOf(o?.lv)) setLv(o!.lv!);
    if (o?.nums === false) setNums(false);
    return () => { token.current++; };
  }, []);
  const pickLevel = (id: LvId) => { setLv(id); store(K_SET, { lv: id, nums }); };
  const flipNums = () => { setNums(!nums); store(K_SET, { lv, nums: !nums }); };

  // The clock writes its own text, so a second passing redraws nothing else. It stands still while the page is hidden.
  const showClock = () => { if (clock.current) clock.current.textContent = fmt(sec.current); };
  useEffect(() => {
    if (phase !== 'play' || !run) return;
    const t = setInterval(() => { if (!document.hidden) { sec.current++; showClock(); } }, 1000);
    return () => clearInterval(t);
  }, [phase, run]);
  // Nothing is written before the first push: only looking at another picture does not lose the unfinished one.
  const keep = useCallback(() => { if (run && phase === 'play' && moves > 0) store(K_GAME, { sp: run.sp.id, lv: run.lv.id, cells, moves, sec: sec.current } satisfies Saved); }, [run, phase, moves, cells]);
  useEffect(() => { keep(); addEventListener('pagehide', keep); return () => removeEventListener('pagehide', keep); }, [keep]);

  const begin = async (sp: C.Species, id: LvId, from?: Saved) => {
    const me = ++token.current, level = levelOf(id)!;
    if (!run) shelf.current = window.scrollY;   // where the album was, for the way back
    clear(); drag.current = null;
    sec.current = from?.sec || 0;
    setRun({ sp, lv: level }); setMoves(from?.moves || 0); setPeek(false); setFresh(false);
    setCells(from ? from.cells : S.solvedCells(level.n)); setPhase('load');
    window.scrollTo(0, 0); showClock();
    await picture(C.monsterArt(sp.id)); if (token.current !== me) return;
    if (from) { setPhase('play'); return; }
    // the whole picture for a moment, then it breaks and the pieces glide to their places
    await sleep(900); if (token.current !== me) return;
    setPhase('deal'); await sleep(260); if (token.current !== me) return;
    setCells(S.mix(level.n)); await sleep(620); if (token.current !== me) return;
    setPhase('play');
  };
  const leave = () => { keep(); token.current++; drag.current = null; setRun(null); setSaved(readSaved()); requestAnimationFrame(() => window.scrollTo(0, shelf.current)); };
  const another = (id: LvId) => {
    const rest = C.SPECIES.filter((s) => s.id !== run?.sp.id), open = rest.filter((s) => !album[s.id]?.[id]), from = open.length ? open : rest;
    begin(from[Math.floor(Math.random() * from.length)], id);
  };

  const finish = (m: number) => {
    if (!run) return;
    const id = run.lv.id, s = sec.current, all = load<Album>(K_ALBUM) || {}, old = all[run.sp.id]?.[id];
    store(K_GAME, null); setPhase('done'); setPeek(false); setFresh(!!old && s < old.sec);
    if (!old || s < old.sec) { all[run.sp.id] = { ...all[run.sp.id], [id]: { sec: s, moves: m } }; store(K_ALBUM, all); }
    setAlbum(all);
    pay('slide', { level: id, sec: s });
  };
  const pushCell = (cell: number) => {
    if (phase !== 'play' || !run) return;
    const next = S.push(cells, run.lv.n, cell);
    if (!next) return;
    setCells(next); setMoves(moves + 1);
    if (S.isSolved(next)) finish(moves + 1);
  };

  // A piece follows the finger along the one way it can go; past a third of a cell, a quick flick or a plain tap pushes it in.
  const down = (e: PE<HTMLDivElement>) => {
    if (phase !== 'play' || !run || peek || drag.current || e.button !== 0) return;
    const n = run.lv.n, r = e.currentTarget.getBoundingClientRect(), size = r.width / n;
    const at = (v: number) => Math.max(0, Math.min(n - 1, Math.floor(v / size)));
    const cell = at(e.clientX - r.left) + at(e.clientY - r.top) * n, m = S.lineTo(cells, n, cell);
    if (!m) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const els = m.line.map((c) => board.current!.querySelector<HTMLElement>(`[data-p="${cells[c]}"]`)!);
    drag.current = { id: e.pointerId, cell, x: e.clientX, y: e.clientY, size, dx: m.dx, dy: m.dy, els, off: 0, t: e.timeStamp };
  };
  const move = (e: PE) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return;
    d.off = Math.max(0, Math.min(d.size, (e.clientX - d.x) * d.dx + (e.clientY - d.y) * d.dy));
    for (const el of d.els) { el.style.transition = 'none'; el.style.setProperty('--dx', `${d.off * d.dx}px`); el.style.setProperty('--dy', `${d.off * d.dy}px`); }
  };
  const up = (e: PE) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    for (const el of d.els) { el.style.transition = ''; el.style.removeProperty('--dx'); el.style.removeProperty('--dy'); }
    const far = Math.hypot(e.clientX - d.x, e.clientY - d.y), tap = far < 8, flick = d.off > 10 && e.timeStamp - d.t < 220;
    if (e.type === 'pointerup' && (tap || flick || d.off > d.size / 3)) pushCell(d.cell);
  };
  useEffect(() => {
    if (!run || phase !== 'play') return;
    const n = run.lv.n;
    const key = (e: KeyboardEvent) => {
      const v = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (!v || drag.current || peek || document.querySelector('.infoModal')) return;
      e.preventDefault();
      const h = cells.indexOf(n * n - 1), x = (h % n) + v[0], y = Math.floor(h / n) + v[1];
      if (x >= 0 && x < n && y >= 0 && y < n) pushCell(x + y * n);
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  });

  const count = useMemo(() => C.SPECIES.filter((s) => album[s.id] && Object.keys(album[s.id]).length).length, [album]);

  if (!run) {
    const was = saved && C.SPECIES.find((s) => s.id === saved.sp)!;
    return (
      <main className="mg gt">
        <header className="mg-top"><Link href="/tro-choi" className="mg-back">‹ Giải Trí</Link><h1>Ghép Tranh Linh Thú</h1><InfoTip {...HELP.slide()} className="gt-info" /></header>
        <div className="gt-pick">
          <div className="gt-levels" role="group" aria-label="Mức khó">
            {S.SLIDE_LEVELS.map((l) => <button key={l.id} type="button" aria-pressed={lv === l.id} onClick={() => pickLevel(l.id)}><b>{l.name}</b><small>{l.n} × {l.n}</small></button>)}
          </div>
          {was && saved && (
            <button type="button" className="gt-resume" style={{ '--el': colorOf(was) } as CSSProperties} onClick={() => begin(was, saved.lv, saved)}>
              <img src={C.monsterArt(was.id, false, true)} alt="" /><span><b>Ghép tiếp: {was.name}</b><small>{levelOf(saved.lv)!.name} · {saved.moves} lượt · {fmt(saved.sec)}</small></span><i aria-hidden="true">›</i>
            </button>
          )}
          <div className="gt-count"><span>Họa quyển <b>{count}/{C.SPECIES.length}</b></span><button type="button" className="mg-btn" onClick={() => another(lv)}>Chọn ngẫu nhiên</button></div>
          <div className="gt-album">
            {C.SPECIES.map((s) => {
              const got = album[s.id] || {}, k = S.SLIDE_LEVELS.filter((l) => got[l.id]).length;
              return (
                <button key={s.id} type="button" className={`gt-pic${k ? ' got' : ''}${k === 3 ? ' full' : ''}`} style={{ '--el': colorOf(s) } as CSSProperties} onClick={() => begin(s, lv)}
                  aria-label={`${s.name}, đã ghép ${k}/3 mức`}>
                  <img src={C.monsterArt(s.id, false, true)} alt="" loading="lazy" decoding="async" draggable={false} />
                  <span className="gt-marks">{S.SLIDE_LEVELS.map((l) => <i key={l.id} className={got[l.id] ? 'on' : ''} />)}</span>
                  <small>{s.name}</small>
                </button>
              );
            })}
          </div>
        </div>
      </main>
    );
  }

  const { sp, lv: level } = run, n = level.n, hole = n * n - 1;
  const big = C.monsterArt(sp.id), small = C.monsterArt(sp.id, false, true), best = album[sp.id]?.[level.id], over = phase === 'done';
  const where: number[] = []; cells.forEach((p, c) => { where[p] = c; });
  return (
    <main className={`mg gt gt-on ${phase}`} style={{ '--el': colorOf(sp) } as CSSProperties}>
      <div className="gt-bg" aria-hidden="true" style={{ backgroundImage: `linear-gradient(180deg, rgba(6,13,20,.9), rgba(6,13,20,.66) 45%, rgba(6,13,20,.86)), url(${small})` }} />
      <header className="mg-top"><button type="button" className="mg-back" onClick={leave}>‹ Họa quyển</button><h1>{sp.name}</h1><InfoTip {...HELP.slide()} className="gt-info" /></header>
      <section className="gt-play">
        <div className="mm-bar gt-bar"><span>{level.name} · {n} × {n}</span><span>Lượt <b>{moves}</b></span><span>Thời gian <b ref={clock}>{fmt(sec.current)}</b></span></div>
        <div className="gt-frame">
          <div ref={board} className={`gt-board${nums ? ' nums' : ''}`} style={{ '--n': n } as CSSProperties} role="group" aria-label={`Tranh ${sp.name}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            {S.solvedCells(n).map((p) => p !== hole && (
              <button key={p} type="button" data-p={p} className="gt-tile" aria-label={`Mảnh ${p + 1}, hàng ${Math.floor(where[p] / n) + 1} cột ${(where[p] % n) + 1}`} onClick={(e) => { if (e.detail === 0) pushCell(where[p]); }}
                style={{ '--x': where[p] % n, '--y': Math.floor(where[p] / n) } as CSSProperties}>
                <i style={{ backgroundImage: `url(${big}), url(${small})`, backgroundPosition: `${((p % n) / (n - 1)) * 100}% ${(Math.floor(p / n) / (n - 1)) * 100}%` }}><b>{p + 1}</b></i>
              </button>
            ))}
            <img className={`gt-whole${phase === 'load' || over || peek ? ' on' : ''}`} src={big} alt="" draggable={false} onClick={() => setPeek(false)} />
            {over && <span className="gt-shine" aria-hidden="true" />}
          </div>
        </div>
        {over ? (
          <div className="gt-foot gt-result" role="status">
            <h2>Tranh đã liền</h2>
            <p><b>{moves}</b> lượt · <b>{fmt(sec.current)}</b>{fresh ? <em> · Kỷ lục mới</em> : best && best.sec < sec.current ? <small> · nhanh nhất {fmt(best.sec)}</small> : null}</p>
            <PayLine note={note} />
            <div className="mm-btns"><button type="button" className="mg-btn hot" onClick={() => another(level.id)}>Bức khác</button><button type="button" className="mg-btn" onClick={() => begin(sp, level.id)}>Ghép lại</button></div>
          </div>
        ) : (
          <div className="gt-foot gt-tools">
            <button type="button" className="gt-thumb" aria-pressed={peek} aria-label="Xem tranh mẫu" disabled={phase !== 'play'} onClick={() => setPeek(!peek)}><img src={small} alt="" draggable={false} /><small>{peek ? 'Ghép tiếp' : 'Xem mẫu'}</small></button>
            <div>
              <button type="button" className="mg-btn" aria-pressed={nums} onClick={flipNums}>{nums ? 'Ẩn số' : 'Hiện số'}</button>
              <button type="button" className="mg-btn" disabled={phase !== 'play'} onClick={() => begin(sp, level.id)}>Xáo lại</button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
