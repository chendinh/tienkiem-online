'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// "Tiên Linh dẫn đường": the spotlight tour that runs once right after the story intro (and again from Cài đặt or the Cẩm nang).
// It dims the whole screen, cuts a soft hole around one real element of the game and puts a short card from the guide spirit beside it,
// the way Genshin, AFK Arena or Melvor show a new player where things are. No library: the hole is one div with a giant box-shadow,
// placed from getBoundingClientRect and re-measured on resize / scroll, so it costs nothing once closed.
// A step whose element is not on screen (another layout, a feature hidden for this account) is skipped quietly.
// `phone`: what to light instead on a phone, where the tour stays on the Nhân vật tab the whole time (switching tabs redraws a whole panel and stutters)
export interface CoachStep { sel: string; phone?: string; title: string; text: string; view?: 'hero' | 'journey'; pad?: number }

export const COACH_STEPS: CoachStep[] = [
  { sel: '.heroPanel', view: 'hero', title: 'Đây là ngươi',
    text: 'Diện mạo do AI vẽ riêng cho ngươi. Dưới tranh là cảnh giới, linh căn và chỉ số. Tranh đổi khi ngươi bấm “Vẽ lại” lúc mặc đồ mới.' },
  { sel: '.heroPanel .bar.cp, .heroPanel .heroActions', view: 'hero', title: 'Tu Vi và Đột Phá',
    text: 'Thanh này đầy dần khi ngươi đánh thắng hoặc ngồi tu. Đầy thì nút Đột Phá sáng lên: vượt qua là lên cảnh giới mới, mạnh hơn hẳn.' },
  { sel: '.modeHero, .topMid', view: 'hero', title: 'Lịch Luyện hay Bế Quan',
    text: 'Lịch Luyện: ra ngoài săn thú, nhặt pháp khí. Bế Quan: ngồi thiền, tu vi gấp đôi nhưng không gặp gì. Người mới nên Lịch Luyện.' },
  { sel: '.feedPanel', phone: '.mobView', view: 'journey', title: 'Hành trình',
    text: 'Mọi trận đánh, món đồ nhặt được và cơ duyên hiện ở tab Hành trình. Nhân vật tự đi, ngươi chỉ cần xem và quyết khi game dừng lại hỏi.' },
  { sel: '.starter', title: 'Nhập Môn', pad: 4,
    text: 'Việc tiếp theo nên làm và phần thưởng. Bấm vào để xem cách làm. Xong hết sẽ nhận Lễ Nhập Môn.' },
  { sel: '.topNav .nav.kho', title: 'Kho báu',
    text: 'Túi đồ và trang bị. Kéo pháp khí vào ô để mặc, bấm vào món để xem, khóa món quý để không bị tự bán.' },
  { sel: '.topNav', title: 'Các chức năng', pad: 4,
    text: 'Phó Bản, Linh Thú Viên, Phong Thần, Nhiệm vụ… Mỗi chức năng mở dần khi ngươi mạnh lên. Không cần vội, cứ tu trước.' },
  { sel: '.hintBulb, .orbs', title: 'Khi cần trợ giúp',
    text: 'Đèn gợi ý và Menu mở Cẩm nang hướng dẫn. Cài đặt có nút xem lại phần dẫn đường này bất cứ lúc nào.' },
];

const visible = (sel: string): HTMLElement | null => {
  for (const s of sel.split(',')) {
    const el = document.querySelector<HTMLElement>(s.trim());
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== 'hidden') return el;
  }
  return null;
};

// What slides during the tour: the parts of the page that scroll (the sticky header, the sky behind and anything pinned to the screen stay put,
// exactly as with a real scroll)
const slid = () => [...(document.querySelector('.app')?.children ?? [])].filter((e): e is HTMLElement => {
  if (!(e instanceof HTMLElement) || e.classList.contains('top')) return false;
  const p = getComputedStyle(e).position;
  return p === 'static' || p === 'relative';
});
const slide = (parts: HTMLElement[], y: number) => { for (const e of parts) { e.style.willChange = 'transform'; e.style.transform = `translate3d(0, ${-y}px, 0)`; } };

export function Coach({ steps = COACH_STEPS, onView, onDone }: { steps?: CoachStep[]; onView?: (v: 'hero' | 'journey') => void; onDone: () => void }) {
  const [i, setI] = useState(0);
  const elRef = useRef<HTMLElement | null>(null), dir = useRef(1);
  const holeRef = useRef<HTMLCanvasElement>(null), cardRef = useRef<HTMLDivElement>(null);
  // where the hole and the card are now and where they are heading: moved by hand every frame (no React render, no CSS transition
  // chasing a moving target), each frame a fixed share of the way, so a step change glides and a scroll is followed without a jolt
  const cur = useRef<{ x: number; y: number; w: number; h: number; cx: number; cy: number } | null>(null);
  // The page itself never scrolls during the tour: it is pinned, and the game (.app) is slid up and down with a GPU transform from the same
  // frame loop, so the page, the hole and the card all move together in one smooth motion and nothing reflows.
  const off = useRef(0), offT = useRef(0);
  const phone = !!onView;
  useLayoutEffect(() => {
    if (onView) onView('hero');
    return () => { if (onView) onView('journey'); };
  }, [onView]);
  useLayoutEffect(() => {
    const y0 = window.scrollY, b = document.body, prev = { position: b.style.position, top: b.style.top, width: b.style.width, overflow: b.style.overflow };
    off.current = offT.current = y0;
    b.style.position = 'fixed'; b.style.top = '0'; b.style.width = '100%'; b.style.overflow = 'hidden';
    const parts = slid(); slide(parts, y0);
    return () => {
      for (const e of parts) { e.style.transform = ''; e.style.willChange = ''; }
      // a window's scroll lock that was still on when the tour began is not put back: the page is always free again after the tour
      if (prev.position === 'fixed') { b.style.position = ''; b.style.top = ''; b.style.width = ''; b.style.overflow = ''; } else Object.assign(b.style, prev);
      window.scrollTo({ top: off.current, behavior: 'instant' as ScrollBehavior });
    };
  }, []);
  const step = steps[i];

  // find the element of this step: switch the phone view first, wait a frame for it to draw, skip the step if it is not there
  useLayoutEffect(() => {
    if (!step) return;
    let gone = false;
    const t = setTimeout(() => {
      if (gone) return;
      const el = visible(phone && step.phone ? step.phone : step.sel);
      if (!el) { setI((n) => Math.max(0, Math.min(steps.length, n + dir.current))); return; }
      elRef.current = el;
      // a tall element is brought to the top of the screen (its head is what the step talks about), a small one to the middle: only the target is set here,
      // the frame loop slides the game there
      const r = el.getBoundingClientRect(), vh = window.innerHeight, app = document.querySelector<HTMLElement>('.app');
      const top = r.top + off.current, max = Math.max(0, (app?.scrollHeight ?? vh) - vh);
      const head = (document.querySelector('.app > .top')?.getBoundingClientRect().bottom ?? 60) + 12;
      if (el.closest('.top')) { offT.current = off.current; return; }   // the header never scrolls: nothing to slide
      offT.current = Math.max(0, Math.min(max, r.height > (vh - head) * 0.6 ? top - head : top - head - (vh - head - r.height) / 2 + 40));
    }, i === 0 && phone ? 160 : 20);
    return () => { gone = true; clearTimeout(t); };
  }, [i, step, steps.length, phone]);

  useEffect(() => {
    let id = 0, last = performance.now();
    const parts = slid();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = (now: number) => {
      id = requestAnimationFrame(loop);
      const el = elRef.current, hole = holeRef.current, card = cardRef.current;
      const d = offT.current - off.current;
      if (Math.abs(d) > 0.3) { off.current += reduce ? d : d * (1 - Math.pow(0.0009, Math.min(64, now - last) / 1000)); slide(parts, off.current); }
      if (!el || !el.isConnected || !hole || !card) return;
      const vw = window.innerWidth, vh = window.innerHeight, pad = (step?.pad ?? 8);
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) return;   // the old element was just hidden (the phone view switched): stay put until the new one is found
      // only the part of the element that is on screen is lit, so a tall panel never pushes the hole (or the card) off the screen
      const head = el.closest('.top') ? 4 : (document.querySelector('.app > .top')?.getBoundingClientRect().bottom ?? 0) + 6;   // a button IN the header is lit where it is   // the sticky header covers the top of the page: never light what is under it
      const top = Math.max(r.top - pad, head), bottom = Math.min(r.bottom + pad, top + vh * 0.55, vh - 8);
      const tx = r.left - pad, ty = top, tw = r.width + pad * 2, th = Math.max(40, bottom - top);
      const ch = card.offsetHeight || 190, cw = card.offsetWidth || 340;
      const below = ty + th + ch + 24 < vh || ty < vh - ty - th;
      const tcx = Math.max(12, Math.min(vw - cw - 12, tx + tw / 2 - cw / 2));
      const tcy = below ? Math.min(vh - ch - 12, ty + th + 14) : Math.max(12, ty - ch - 14);
      const c = cur.current;
      if (!c || reduce) cur.current = { x: tx, y: ty, w: tw, h: th, cx: tcx, cy: tcy };
      else {
        const k = 1 - Math.pow(0.0009, Math.min(64, now - last) / 1000);   // frame-rate independent ease: ~90% of the way in 0.33s
        c.x += (tx - c.x) * k; c.y += (ty - c.y) * k; c.w += (tw - c.w) * k; c.h += (th - c.h) * k; c.cx += (tcx - c.cx) * k; c.cy += (tcy - c.cy) * k;
      }
      last = now;
      const b = cur.current!;
      // the veil is one canvas: clear it, fill it dark, cut the rounded hole, draw the gold ring. No layout and no giant shadow to repaint.
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (hole.width !== Math.round(vw * dpr) || hole.height !== Math.round(vh * dpr)) { hole.width = Math.round(vw * dpr); hole.height = Math.round(vh * dpr); hole.style.width = `${vw}px`; hole.style.height = `${vh}px`; }   // sized in px from innerWidth/innerHeight: on iOS 100vh is taller than the visible screen, which stretched the drawing and moved every hole
      const g = hole.getContext('2d');
      if (g) {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, vw, vh);
        g.fillStyle = 'rgba(4,6,12,0.74)'; g.fillRect(0, 0, vw, vh);
        const rr = Math.min(16, b.w / 2, b.h / 2);
        g.globalCompositeOperation = 'destination-out';
        g.beginPath(); if (g.roundRect) g.roundRect(b.x, b.y, b.w, b.h, rr); else g.rect(b.x, b.y, b.w, b.h); g.fill();
        g.globalCompositeOperation = 'source-over';
        const pulse = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(now / 420);
        g.shadowColor = 'rgba(236,200,120,0.55)'; g.shadowBlur = 14 + 10 * pulse;
        g.strokeStyle = `rgba(240,212,150,${0.75 + 0.25 * pulse})`; g.lineWidth = 2;
        g.beginPath(); if (g.roundRect) g.roundRect(b.x, b.y, b.w, b.h, rr); else g.rect(b.x, b.y, b.w, b.h); g.stroke();
        g.shadowBlur = 0;
      }
      hole.style.opacity = '1';
      card.style.transform = `translate3d(${b.cx}px, ${b.cy}px, 0)`; card.style.opacity = '1';
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [step]);

  useEffect(() => { if (i >= steps.length) onDone(); }, [i, steps.length, onDone]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onDone(); if (e.key === 'ArrowRight' || e.key === 'Enter') go(1); if (e.key === 'ArrowLeft') go(-1); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  const go = (d: number) => { dir.current = d; setI((n) => Math.max(0, n + d)); };   // the old element stays lit until the new one is found, then everything glides over
  if (!step) return null;
  const cardW = typeof window !== 'undefined' ? Math.min(360, window.innerWidth - 24) : 340;

  return (
    <div className="coach" role="dialog" aria-modal="true" aria-label="Tiên Linh dẫn đường">
      <div className="coachVeil" onClick={(e) => e.stopPropagation()} />
      <canvas className="coachHole" ref={holeRef} aria-hidden="true" />
      <div className="coachCard" ref={cardRef} style={{ width: cardW }}>
        <div className="coachSpirit" aria-hidden="true"><img src="/art/ui/tienlinh.jpg" onError={(e) => { const t = e.currentTarget; if (!t.src.endsWith('emblem.webp')) t.src = '/brand/emblem.webp'; }} alt="" width={46} height={46} draggable={false} /></div>
        <div className="coachTop"><small>Tiên Linh dẫn đường · {i + 1}/{steps.length}</small><button type="button" className="coachSkip" onClick={onDone}>Bỏ qua</button></div>
        <div className="coachText" key={i}><b className="coachTitle">{step.title}</b><p>{step.text}</p></div>
        <div className="coachDots" aria-hidden="true">{steps.map((_, k) => <i key={k} className={k < i ? 'done' : k === i ? 'on' : ''} />)}</div>
        <div className="coachBtns">
          {i > 0 && <button type="button" className="btn sm ghost" onClick={() => go(-1)}>Trước</button>}
          <button type="button" className="btn sm hot" onClick={() => go(1)} autoFocus>{i === steps.length - 1 ? 'Bắt đầu tu luyện' : 'Tiếp'}</button>
        </div>
      </div>
    </div>
  );
}
