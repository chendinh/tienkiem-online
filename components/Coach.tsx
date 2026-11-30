'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

// "Tiên Linh dẫn đường": the spotlight tour that runs once right after the story intro (and again from Cài đặt or the Cẩm nang).
// It dims the whole screen, cuts a soft hole around one real element of the game and puts a short card from the guide spirit beside it,
// the way Genshin, AFK Arena or Melvor show a new player where things are. No library: the hole is one div with a giant box-shadow,
// placed from getBoundingClientRect and re-measured on resize / scroll, so it costs nothing once closed.
// A step whose element is not on screen (another layout, a feature hidden for this account) is skipped quietly.
export interface CoachStep { sel: string; title: string; text: string; view?: 'hero' | 'journey'; pad?: number }

export const COACH_STEPS: CoachStep[] = [
  { sel: '.heroPanel', view: 'hero', title: 'Đây là ngươi',
    text: 'Diện mạo do AI vẽ riêng cho ngươi. Dưới tranh là cảnh giới, linh căn và chỉ số. Tranh đổi khi ngươi bấm “Vẽ lại” lúc mặc đồ mới.' },
  { sel: '.heroPanel .bar.cp, .heroPanel .heroActions', view: 'hero', title: 'Tu Vi và Đột Phá',
    text: 'Thanh này đầy dần khi ngươi đánh thắng hoặc ngồi tu. Đầy thì nút Đột Phá sáng lên: vượt qua là lên cảnh giới mới, mạnh hơn hẳn.' },
  { sel: '.modeHero, .topMid', view: 'hero', title: 'Lịch Luyện hay Bế Quan',
    text: 'Lịch Luyện: ra ngoài săn thú, nhặt pháp khí. Bế Quan: ngồi thiền, tu vi gấp đôi nhưng không gặp gì. Người mới nên Lịch Luyện.' },
  { sel: '.feedPanel', view: 'journey', title: 'Hành trình',
    text: 'Mọi trận đánh, món đồ nhặt được và cơ duyên hiện ở đây. Nhân vật tự đi, ngươi chỉ cần xem và quyết khi game dừng lại hỏi.' },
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

export function Coach({ steps = COACH_STEPS, onView, onDone }: { steps?: CoachStep[]; onView?: (v: 'hero' | 'journey') => void; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const elRef = useRef<HTMLElement | null>(null), dir = useRef(1);
  const step = steps[i];

  const measure = useCallback(() => {
    const el = elRef.current;
    if (!el || !el.isConnected) return;
    const r = el.getBoundingClientRect(), pad = step?.pad ?? 8, vh = window.innerHeight;
    // only the part of the element that is on screen is lit, so a tall panel never pushes the hole (or the card) off the screen
    const top = Math.max(r.top - pad, 8), bottom = Math.min(r.bottom + pad, top + vh * 0.55, vh - 8);
    const nb = { x: r.left - pad, y: top, w: r.width + pad * 2, h: Math.max(40, bottom - top) };
    setBox((b) => (b && Math.abs(b.x - nb.x) < 1 && Math.abs(b.y - nb.y) < 1 && Math.abs(b.w - nb.w) < 1 && Math.abs(b.h - nb.h) < 1 ? b : nb));
  }, [step]);

  // find the element of this step: switch the phone view first, wait a frame for it to draw, skip the step if it is not there
  useLayoutEffect(() => {
    if (!step) return;
    if (step.view) onView?.(step.view);
    let gone = false;
    const t = setTimeout(() => {
      if (gone) return;
      const el = visible(step.sel);
      if (!el) { setI((n) => Math.max(0, Math.min(steps.length, n + dir.current))); return; }
      elRef.current = el;
      // a tall element is brought to the top of the screen (its head is what the step talks about), a small one to the middle
      const r = el.getBoundingClientRect(), vh = window.innerHeight;
      const y = r.height > vh * 0.5 ? window.scrollY + r.top - 72 : window.scrollY + r.top - (vh - r.height) / 2 + 60;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }, step.view ? 120 : 20);
    return () => { gone = true; clearTimeout(t); };
  }, [i, step, steps.length, onView]);

  // follow the element every frame while the tour is open (smooth scroll, a panel that grows, the keyboard on a phone): cheap, one rect per frame
  useEffect(() => {
    let id = 0;
    const loop = () => { measure(); id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [measure]);

  useEffect(() => { if (i >= steps.length) onDone(); }, [i, steps.length, onDone]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onDone(); if (e.key === 'ArrowRight' || e.key === 'Enter') go(1); if (e.key === 'ArrowLeft') go(-1); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  const go = (d: number) => { dir.current = d; elRef.current = null; setI((n) => Math.max(0, n + d)); };
  if (!step) return null;

  // the card goes under the hole when there is room, else above it; on a phone it is always full width
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800, vw = typeof window !== 'undefined' ? window.innerWidth : 400;
  const below = box ? box.y + box.h + 210 < vh || box.y < vh - box.y - box.h : true;
  const cardW = Math.min(360, vw - 24);
  const cardStyle: CSSProperties = box
    ? { width: cardW, left: Math.max(12, Math.min(vw - cardW - 12, box.x + box.w / 2 - cardW / 2)), ...(below ? { top: Math.min(vh - 210, box.y + box.h + 14) } : { bottom: Math.max(12, vh - box.y + 14) }) }
    : { width: cardW, left: (vw - cardW) / 2, top: vh / 2 - 90 };

  return (
    <div className="coach" role="dialog" aria-modal="true" aria-label="Tiên Linh dẫn đường">
      <div className="coachVeil" onClick={(e) => e.stopPropagation()} />
      {box && <div className="coachHole" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} aria-hidden="true"><i /></div>}
      <div className={'coachCard' + (below ? ' below' : ' above')} style={cardStyle} key={i}>
        <div className="coachSpirit" aria-hidden="true"><img src="/art/ui/tienlinh.jpg" onError={(e) => { const t = e.currentTarget; if (!t.src.endsWith('emblem.webp')) t.src = '/brand/emblem.webp'; }} alt="" width={46} height={46} draggable={false} /></div>
        <div className="coachTop"><small>Tiên Linh dẫn đường · {i + 1}/{steps.length}</small><button type="button" className="coachSkip" onClick={onDone}>Bỏ qua</button></div>
        <b className="coachTitle">{step.title}</b>
        <p>{step.text}</p>
        <div className="coachDots" aria-hidden="true">{steps.map((_, k) => <i key={k} className={k < i ? 'done' : k === i ? 'on' : ''} />)}</div>
        <div className="coachBtns">
          {i > 0 && <button type="button" className="btn sm ghost" onClick={() => go(-1)}>Trước</button>}
          <button type="button" className="btn sm hot" onClick={() => go(1)} autoFocus>{i === steps.length - 1 ? 'Bắt đầu tu luyện' : 'Tiếp'}</button>
        </div>
      </div>
    </div>
  );
}
