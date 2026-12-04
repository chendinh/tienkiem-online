'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import * as C from '@/lib/content';
import { GameBg } from './GameBg';
import { HELP } from '../Help';
import { InfoTip } from '../ds/InfoTip';
import { PayLine, usePay } from './pay';

// Lật Thẻ Linh Thú: every creature is on two cards; look at them for a moment, then find the pairs from memory. Plain DOM (a few dozen cards need no canvas) and nothing is sent anywhere:
// the best result of each level is kept in this browser only.
type Level = { id: 'de' | 'vua' | 'kho'; name: string; pairs: number; cols: number; peek: number };
const LEVELS: Level[] = [
  { id: 'de', name: 'Dễ', pairs: 8, cols: 4, peek: 1400 },
  { id: 'vua', name: 'Vừa', pairs: 10, cols: 4, peek: 1800 },
  { id: 'kho', name: 'Khó', pairs: 12, cols: 4, peek: 2300 },
];
interface Card { uid: number; sp: string }
type Best = { moves: number; sec: number };
const KEY = 'tutien-mm-best2';   // 2: the levels got two more pairs each, so the old records (fewer pairs) no longer compare
const readBest = (): Record<string, Best> => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// 3 stars: (nearly) no wrong guess; 2 stars: some; 1 star: finished
const starsOf = (moves: number, pairs: number) => (moves <= pairs + Math.ceil(pairs / 3) ? 3 : moves <= pairs * 2 ? 2 : 1);

function deal(pairs: number): Card[] {
  const ids = C.SPECIES.map((s) => s.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const cards = ids.slice(0, pairs).flatMap((sp) => [sp, sp]);
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  return cards.map((sp, uid) => ({ uid, sp }));
}
const preload = (cards: Card[]) => Promise.race([Promise.all([...new Set(cards.map((c) => c.sp))].map((sp) => new Promise<void>((ok) => { const im = new Image(); im.onload = im.onerror = () => ok(); im.src = C.monsterArt(sp, false, true); }))), sleep(3000)]);

export function MemoryMatch() {
  const [level, setLevel] = useState<Level | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [phase, setPhase] = useState<'pick' | 'load' | 'peek' | 'play' | 'done'>('pick');
  const [up, setUp] = useState<number[]>([]);          // cards face up and not matched yet (at most 2)
  const [done, setDone] = useState<Set<number>>(new Set());
  const [moves, setMoves] = useState(0), [sec, setSec] = useState(0);
  const [best, setBest] = useState<Record<string, Best>>({}), [fresh, setFresh] = useState(false);
  const [begun, setBegun] = useState(false);   // the first card is turned: the clock runs
  const { note, pay, clear } = usePay();
  const lock = useRef(false), run = useRef(0), secRef = useRef(0);
  useEffect(() => { setBest(readBest()); }, []);
  useEffect(() => () => { run.current++; }, []);
  // the clock runs from the first flip until the last pair
  useEffect(() => {
    if (phase !== 'play' || !begun) return;
    const t = setInterval(() => { secRef.current++; setSec(secRef.current); }, 1000);
    return () => clearInterval(t);
  }, [phase, begun]);

  const start = useCallback(async (lv: Level) => {
    const me = ++run.current, deck = deal(lv.pairs);
    clear();
    // at once: the result window goes, the new cards stand face down, and nothing is turned over until the pictures are ready (so a new deal is never seen before it can be played)
    setPhase('load'); setLevel(lv); setCards(deck); setUp([]); setDone(new Set()); setMoves(0); setSec(0); secRef.current = 0; setFresh(false); setBegun(false); lock.current = true;
    await preload(deck); if (run.current !== me) return;
    setPhase('peek'); await sleep(lv.peek); if (run.current !== me) return;
    setPhase('play'); lock.current = false;
  }, [clear]);

  const flip = (c: Card) => {
    if (phase !== 'play' || lock.current || up.includes(c.uid) || done.has(c.uid) || !level) return;
    setBegun(true);
    const next = [...up, c.uid];
    setUp(next);
    if (next.length < 2) return;
    lock.current = true;
    const m = moves + 1; setMoves(m);
    const [a, b] = next.map((u) => cards.find((x) => x.uid === u)!);
    const me = run.current;
    if (a.sp === b.sp) {
      sleep(450).then(() => {
        if (run.current !== me) return;
        const d = new Set(done); d.add(a.uid); d.add(b.uid); setDone(d); setUp([]); lock.current = false;
        if (d.size === cards.length) finish(m);
      });
    } else sleep(850).then(() => { if (run.current !== me) return; setUp([]); lock.current = false; });
  };
  const finish = (m: number) => {
    setPhase('done');
    const s = secRef.current, key = level!.id, old = readBest()[key];
    pay('memory', { level: key, sec: s });
    if (!old || m < old.moves || (m === old.moves && s < old.sec)) { const all = { ...readBest(), [key]: { moves: m, sec: s } }; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {} setBest(all); setFresh(true); }
  };

  const back = () => { run.current++; lock.current = false; setPhase('pick'); setLevel(null); };
  const stars = level ? starsOf(moves, level.pairs) : 0;
  return (
    <main className="mg mm">
      <GameBg id="latthe" />
      <header className="mg-top">
        {phase === 'pick' ? <Link href="/tro-choi" className="mg-back">‹ Giải Trí</Link> : <button type="button" className="mg-back" onClick={back}>‹ Chọn lại</button>}
        <h1>Lật Thẻ Linh Thú</h1><InfoTip {...HELP.memory()} />
      </header>

      {phase === 'pick' && (
        <section className="mm-pick">
          <p className="mg-lead">Các linh thú hiện ra thoáng chốc rồi úp xuống. Lật tìm đủ từng cặp giống nhau.</p>
          {LEVELS.map((lv) => (
            <button key={lv.id} type="button" className="mg-card" onClick={() => start(lv)}>
              <b>{lv.name}</b><span>{lv.pairs} cặp · xem trước {Math.round(lv.peek / 100) / 10} giây</span>
              <small>{best[lv.id] ? `Tốt nhất: ${best[lv.id].moves} lượt · ${fmt(best[lv.id].sec)}` : 'Chưa chơi'}</small>
            </button>
          ))}
        </section>
      )}

      {phase !== 'pick' && level && (
        <section className="mm-play">
          <div className="mm-bar" aria-live="polite">
            <span>{phase === 'load' ? 'Đang chia thẻ…' : phase === 'peek' ? 'Nhìn kỹ…' : phase === 'play' ? 'Tìm cặp giống nhau' : 'Xong rồi!'}</span>
            <span>Lượt <b>{moves}</b></span><span>Thời gian <b>{fmt(sec)}</b></span>
          </div>
          <div className="mm-grid" style={{ '--cols': level.cols, '--rows': Math.ceil(cards.length / level.cols) } as CSSProperties}>
            {cards.map((c) => {
              const open = phase === 'peek' || phase === 'done' || up.includes(c.uid) || done.has(c.uid);
              const sp = C.SPECIES.find((s) => s.id === c.sp)!;
              return (
                <button key={c.uid} type="button" className={`mm-card${open ? ' open' : ''}${done.has(c.uid) ? ' match' : ''}`} onClick={() => flip(c)} disabled={phase !== 'play' || done.has(c.uid)}
                  aria-label={open ? sp.name : 'Thẻ úp'} style={{ '--el': C.EL[sp.el[0]]?.color || '#c9a24a' } as CSSProperties}>
                  <span className="mm-in">
                    <span className="mm-back"><i /></span>
                    <span className="mm-face"><img src={C.monsterArt(c.sp, false, true)} alt="" draggable={false} onError={(e) => { const im = e.currentTarget; if (!im.dataset.retry) { im.dataset.retry = '1'; im.src = `${C.monsterArt(c.sp, false, true)}?nt=1`; } }} /><small>{sp.name}</small></span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {phase === 'done' && level && (
        <div className="mm-end" role="dialog" aria-modal="true" aria-label="Kết quả">
          <div className="mm-endbox">
            <h2>Hoàn thành!</h2>
            <div className="mm-stars" aria-label={`${stars} sao`}>{[1, 2, 3].map((n) => <i key={n} className={n <= stars ? 'on' : ''}>★</i>)}</div>
            <p><b>{moves}</b> lượt · <b>{fmt(sec)}</b></p>
            <PayLine note={note} />
            {fresh && <p className="mm-new">Kỷ lục mới của mức {level.name}!</p>}
            <div className="mm-btns"><button type="button" className="mg-btn hot" onClick={() => start(level)}>Chơi lại</button><button type="button" className="mg-btn" onClick={back}>Đổi mức</button></div>
            <Link href="/" className="mg-link">Về game</Link>
          </div>
        </div>
      )}
    </main>
  );
}
