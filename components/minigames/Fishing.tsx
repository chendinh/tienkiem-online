'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import * as C from '@/lib/content';
import { HELP } from '../Help';
import { InfoTip } from '../ds/InfoTip';
import { PayLine, usePay } from './pay';
import type { FishScene, Fish, Phase } from './fishgl/scene';
import { GameBg } from './GameBg';

// Câu Cá Linh Thú: the sea, the float, the fish and the tug of war are one PixiJS canvas (fishgl/scene.ts, loaded only here). This file keeps what is better as words:
// the hint line, the result card and the book (Ngư Phổ). Best lengths are kept in this browser only.
const FISH = C.SPECIES.filter((s) => s.el.includes('Thủy'));
const BY = new Map(FISH.map((s) => [s.id, s]));
const KEY = 'tutien-fish';
type Rec = Record<string, { n: number; best: number }>;
const load = (): Rec => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const HINT: Record<Phase, string> = { idle: 'Giữ để ném cần, thả khi thanh đầy', charge: 'Thả ra!', cast: '', wait: 'Chờ cá cắn… đừng giật vội', bite: 'GIẬT NGAY!', reel: 'Giữ để kéo: đặt chấm vào vùng sáng', won: '', lost: '' };

export function Fishing() {
  const host = useRef<HTMLDivElement>(null), eng = useRef<FishScene | null>(null), recRef = useRef<Rec>({});
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle'), [msg, setMsg] = useState('');
  const [rec, setRec] = useState<Rec>({}), [book, setBook] = useState(false);
  const [got, setGot] = useState<(Fish & { first: boolean; best: boolean }) | null>(null);
  const { note, pay, clear } = usePay();
  const bookRef = useRef(false); bookRef.current = book;
  const [gen, setGen] = useState(0);   // bumped to build the sea again after the GPU dropped it

  useEffect(() => {
    let dead = false, ro: ResizeObserver | null = null, off: (() => void) | null = null;
    const r0 = load(); recRef.current = r0; setRec(r0);
    (async () => {
      try {
        const { FishScene } = await import('./fishgl/scene');
        const el = host.current; if (!el || dead) return;
        const s = await FishScene.create(el, {
          phase: (p) => setPhase(p), msg: (t) => setMsg(t),
          won: (f) => {
            const key = f.sp + (f.mut ? '_m' : ''), all = { ...recRef.current }, old = all[key];
            all[key] = { n: (old?.n || 0) + 1, best: Math.max(old?.best || 0, f.cm) };
            try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode */ }
            recRef.current = all; setRec(all); setGot({ ...f, first: !old, best: !!old && f.cm > old.best });
            pay('fish', { sp: f.sp, cm: f.cm, mut: f.mut });
          },
        }, { species: FISH.map((x) => ({ id: x.id, cm: x.cm, el: x.el[0] })), art: (id, mut) => C.monsterArt(id, mut, true), sea: '/art/zones/week_thuy.jpg', reduced: matchMedia('(prefers-reduced-motion: reduce)').matches });
        if (dead) { s.destroy(); return; }
        eng.current = s; setReady(true);
        if (process.env.NODE_ENV !== 'production') (window as unknown as { __fish?: FishScene }).__fish = s;   // for trials only
        ro = new ResizeObserver(() => s.resize(el.clientWidth, el.clientHeight)); ro.observe(el);
        // back from another app or tab: iPhone may have taken the GPU canvas away, which left a black sea for good. Build it again then.
        let gone = false;
        const rebuild = () => { if (dead) return; dead = true; setReady(false); setGot(null); setMsg(''); setPhase('idle'); setGen((g) => g + 1); };
        const lostEv = (e: Event) => { e.preventDefault(); gone = true; if (!document.hidden) rebuild(); };
        const back = () => { if (!document.hidden && (gone || s.lost())) rebuild(); };
        const cvs = el.querySelector('canvas');
        cvs?.addEventListener('webglcontextlost', lostEv); document.addEventListener('visibilitychange', back); window.addEventListener('pageshow', back);
        off = () => { cvs?.removeEventListener('webglcontextlost', lostEv); document.removeEventListener('visibilitychange', back); window.removeEventListener('pageshow', back); };
      } catch { if (!dead) setFailed(true); }
    })();
    return () => { dead = true; ro?.disconnect(); off?.(); eng.current?.destroy(); eng.current = null; };
  }, [gen]);

  useEffect(() => {
    const k = (e: KeyboardEvent, down: boolean) => { if (e.code !== 'Space' || e.repeat || bookRef.current) return; e.preventDefault(); down ? eng.current?.pointerDown() : eng.current?.pointerUp(); };
    const kd = (e: KeyboardEvent) => k(e, true), ku = (e: KeyboardEvent) => k(e, false);
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);

  const again = () => { (document.activeElement as HTMLElement | null)?.blur?.(); setGot(null); clear(); setMsg(''); eng.current?.reset(); };   // blur: a focused button would answer the Space key too
  const caught = FISH.reduce((n, s) => n + (rec[s.id] ? 1 : 0) + (rec[s.id + '_m'] ? 1 : 0), 0);
  const sp = got ? BY.get(got.sp) : null;
  const hint = ready ? ((phase === 'wait' || phase === 'reel') && msg) || HINT[phase] : '';

  return (
    <main className="mg fs">
      <GameBg id="cauca" />
      <header className="mg-top"><Link href="/tro-choi" className="mg-back">‹ Giải Trí</Link><h1>Câu Cá Linh Thú <InfoTip {...HELP.fishing()} /></h1><button type="button" className="mg-back fs-bookbtn" onClick={() => setBook(true)}>Ngư Phổ {caught}/{FISH.length * 2}</button></header>

      <div className={`fs-stage ph-${phase}`} ref={host}
        onMouseDown={(e) => e.preventDefault()} onDoubleClick={(e) => e.preventDefault()} onContextMenu={(e) => e.preventDefault()} onDragStart={(e) => e.preventDefault()}
        onPointerDown={(e) => { if (!ready) return; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); eng.current?.pointerDown(); }}
        onPointerUp={() => eng.current?.pointerUp()} onPointerCancel={() => eng.current?.pointerUp()}>
        {!ready && <div className="fs-load">{failed ? 'Máy này chưa chạy được đồ họa WebGL. Hãy thử trình duyệt khác.' : 'Đang chuẩn bị mặt hồ…'}</div>}
        {hint && <div className={`fs-hint${phase === 'bite' ? ' hot' : ''}`} aria-live="polite">{hint}</div>}
        {phase === 'lost' && <div className="fs-result lost" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}><p>{msg}</p><button type="button" className="mg-btn hot" onClick={again}>Ném lại</button></div>}
        {got && sp && (
          <div className="fs-result won" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} style={{ '--el': C.EL[sp.el[0]]?.color || '#5ab4ff' } as CSSProperties}>
            <div className={`fs-card${got.mut ? ' mut' : ''}`}>
              <img src={C.monsterArt(sp.id, got.mut, false)} alt={sp.name} draggable={false} />
              <h2>{got.mut && <em>✦ Dị Biến </em>}{sp.name}</h2>
              <p className="fs-len">{C.lenText(sp.id, got.cm)}<small> / thường {C.lenText(sp.id, sp.cm)}</small></p>
              <p className="fs-note">{got.first ? 'Lần đầu câu được loài này!' : got.best ? 'Kỷ lục mới của loài này!' : got.cm >= sp.cm * 1.15 ? 'Con này to hơn hẳn bình thường!' : got.cm < sp.cm * 0.8 ? 'Con nhỏ, thả về cho lớn thêm.' : ' '}</p>
              <PayLine note={note} />
              <div className="fs-btns"><button type="button" className="mg-btn hot" onClick={again}>Câu tiếp</button><button type="button" className="mg-btn" onClick={() => setBook(true)}>Ngư Phổ</button></div>
            </div>
          </div>
        )}
      </div>

      {book && (
        <div className="mm-end" role="dialog" aria-modal="true" aria-label="Ngư Phổ" onClick={() => setBook(false)}>
          <div className="mm-endbox fs-book" onClick={(e) => e.stopPropagation()}>
            <h2>Ngư Phổ <small>{caught}/{FISH.length * 2}</small></h2>
            <div className="fs-grid">{FISH.flatMap((s) => [false, true].map((mut) => {
              const r = rec[s.id + (mut ? '_m' : '')];
              return <div key={s.id + mut} className={`fs-entry${r ? '' : ' no'}${mut ? ' mut' : ''}`}><img src={C.monsterArt(s.id, mut, true)} alt="" draggable={false} loading="lazy" /><b>{r ? s.name : '???'}</b><small>{r ? `${C.lenText(s.id, r.best)} · ${r.n} lần` : mut ? 'Dị Biến' : 'Chưa câu'}</small></div>;
            }))}</div>
            <div className="mm-btns" style={{ gridTemplateColumns: '1fr' }}><button type="button" className="mg-btn hot" onClick={() => setBook(false)}>Đóng</button></div>
          </div>
        </div>
      )}
    </main>
  );
}
