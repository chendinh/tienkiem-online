'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import * as C from '@/lib/content';
import type { FeedEntry } from '@/lib/game';
import { fxOf, fxColor } from '@/lib/skillfx';
import { Icon } from './ds/Icon';
import { ModalClose } from './ds/ModalClose';
import { ElIcon } from './Icons';
import { Img, useZoom } from './ui';
import { useFx } from './fx/FxProvider';
import { playSkill, warmFx } from './fx/SkillFx';
import { parseLog, FX_LABEL } from './Battle';
import { SP } from '@/lib/game';
import { leadLine } from '@/lib/restlines';
import * as PB from '@/lib/pets';
import { PetPic } from './Pets';

// A short staged replay of the fight that was just written to the journey: both fighters face each other, whoever acts gathers and lunges,
// the technique plays its own effect (lib/skillfx.ts, drawn by components/fx/SkillFx.ts), the target flinches and the number rises from whoever was hit.
// It only reads the log (the result was decided by the server), costs nothing at fx=off, and cannot be skipped.
// The Linh Sủng that followed (FeedEntry.pet) floats beside the hero as a small round ink painting, a thought rather than a fighter: it never strikes.
// After a round it may heal its master (Hộ Chủ, log lines w: q): a short pulse of the painting and the number on the hero, quicker than a blow.
// When its skill acted after the win, it plays once the verdict is up: its name and skill, a ripple in its colour, and what it gave
// (Sinh Lực rising on the hero's bar, Tu Vi as rising qi, Linh Thạch as gold).
const LEAD_MS = 2300;   // the beat before the first blow: the character slows, the foe appears, the line goes into the journey (no more fight starting at once, one after another)
const SLOW = 1.32;   // the whole replay plays this much slower (32%): less to draw per second, easier to follow
const MAX_MS = 16000 * SLOW;   // the longest a replay plays (a new fight replaces it at once)
// Every action gets about the same time slot; a critical hit and the blow that ends the fight get longer, so the rhythm is not flat.
const slotOf = (n: number) => Math.max(360 * SLOW, Math.min(680 * SLOW, MAX_MS / Math.max(1, n)));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// onHp: the hero's Sinh Lực as the replay shows it, so the game's own health bar follows the fight instead of showing the result before the end (null = replay over)
type Props = { e: FeedEntry; hero?: string; heroEl: string; onDone: () => void; onHp?: (hp: number | null) => void; onLead?: (id: number, line: string) => void };
type Act = { w: 'p' | 'b' | 'm' | 'q'; sp?: string; mu?: number; f?: string; a?: number; ts?: 'p' | 'm'; n: string; k?: string; e?: string; d: number; c: number; x: number; pc?: number; h?: number; hm?: number };

// A Tu Sĩ has no portrait of its own: it borrows one of the two pre-drawn cultivators, chosen from its name so the same person always looks the same.
const npcArt = (name: string) => C.introArt([...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % 2 ? 'f' : 'm');

// Who a line lands on: a hit lands on the other side; a heal or a self buff on the one who cast it; a weakening or stun on the other side.
const SELF_FX = new Set(['heal', 'guard', 'atkUp', 'critUp', 'skip']);
const recipientIsFoe = (a: Act) => (a.f ? (SELF_FX.has(a.f) ? a.w === 'm' : a.w !== 'm') : a.w !== 'm');
const colorOf = (a: Act) => fxColor(a.e, a.f);

export function BattleStage({ e, hero, heroEl, onDone, onHp, onLead }: Props) {
  const fx = useFx(), zoom = useZoom();
  const parsed = useMemo(() => parseLog(e.log || [], e.beast?.name), [e.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const open = parsed.find((l) => l.kind === 'open') as { kind: 'open'; o: { f: string; fe: string[]; fh: number; ph: number; pm: number; ar?: string } } | undefined;
  const acts = useMemo(() => parsed.flatMap((l) => (l.kind === 'act' && l.a.w !== 'u' ? [l.a as Act] : [])), [parsed]);
  const verdict = (parsed.find((l) => l.kind === 'text') as { kind: 'text'; text: string } | undefined)?.text;
  const [i, setI] = useState(-1);
  const [lead, setLead] = useState<string | null>(null);
  const pet = e.pet && PB.PET_SPECIES.some((x) => x.id === e.pet!.sp) ? e.pet : null;
  const petAct = pet && pet.k && pet.n && verdict === 'Thắng' ? pet : null;   // its skill acted after this win
  const [petOn, setPetOn] = useState(false), [petFin, setPetFin] = useState(false);
  const petRef = useRef<HTMLDivElement>(null);
  const [arenaOpen, setArenaOpen] = useState(false);
  useEffect(() => {
    if (!arenaOpen) return;
    const h = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setArenaOpen(false); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [arenaOpen]);
  // on a wide screen the fighters are tall portraits that fill the stage from top to bottom (the hero's full-length picture); on a phone they stay small round faces
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 721px)'); setWide(mq.matches);
    const on = (ev: MediaQueryListEvent) => setWide(ev.matches);
    mq.addEventListener('change', on); return () => mq.removeEventListener('change', on);
  }, []);
  const [hp, setHp] = useState({ you: open?.o.ph ?? 1, foe: open?.o.fh ?? 1 });
  const youRef = useRef<HTMLDivElement>(null), foeRef = useRef<HTMLDivElement>(null), stageRef = useRef<HTMLDivElement>(null), layerRef = useRef<HTMLDivElement>(null), done = useRef(false);
  // per action, read while rendering: whether the technique plays its own effect (else the plain icon flies) and the length of the slot
  const beat = useRef({ own: false, slot: 520 });
  const finish = useRef(onDone); finish.current = onDone;
  const end = () => { if (!done.current) { done.current = true; finish.current(); } };

  useEffect(() => {
    if (!open || acts.length === 0 || fx.level === 'off') { end(); return; }
    const timers: ReturnType<typeof setTimeout>[] = [];
    let dead = false;
    const low = fx.level === 'low';
    const line = leadLine(e.id, open.o.f, e.kind === 'npc');
    setLead(line); onLead?.(e.id, line);   // the line goes into the journey as a row of its own (Game.tsx), not onto the stage
    // slot of every action; the whole replay never runs past MAX_MS
    const base = slotOf(acts.length);
    const raw = acts.map((a) => base * (a.f === 'block' ? 2.2 : a.w === 'q' ? 0.55 : a.c ? 1.25 : a.h !== undefined && a.h <= 0 ? 1.4 : a.f ? 0.9 : 1));
    const squeeze = Math.min(1, MAX_MS / raw.reduce((s, x) => s + x, 0));
    const slots = raw.map((x, n) => Math.max((acts[n].f === 'block' ? 1500 : 300) * SLOW, x * squeeze));   // the blocked blow keeps its time: it must be seen

    // the fighter that acts gathers (steps back), then strikes: a melee technique rushes at the target, anything else only leans forward
    const act = (el: HTMLElement | null, dir: 1 | -1, windup: number, reach: number, total: number) => el?.animate([
      { transform: 'translateX(0) scale(1)' },
      { transform: `translateX(${-dir * 8}px) scale(0.96)`, offset: Math.min(0.5, windup / total), easing: 'cubic-bezier(.2,.9,.2,1)' },
      { transform: `translateX(${dir * reach}px) scale(1.07)`, offset: Math.min(0.7, (windup + 90) / total) },
      { transform: 'translateX(0) scale(1)' },
    ], { duration: total, easing: 'ease-out' });
    // the one who is hit freezes for a moment (hit-stop), then is thrown back and settles
    const hit = (el: HTMLElement | null, crit: boolean, dir: 1 | -1) => el?.animate([
      { transform: 'translateX(0)', filter: 'brightness(1)' },
      { transform: 'translateX(0) scale(0.97)', filter: 'brightness(2.4)', offset: 0.16 },
      { transform: `translateX(${dir * (crit ? 20 : 11)}px) rotate(${dir * (crit ? 5 : 2)}deg)`, filter: 'brightness(1.5)', offset: 0.4 },
      { transform: `translateX(${-dir * 3}px)`, filter: 'brightness(1.1)', offset: 0.72 },
      { transform: 'translateX(0)', filter: 'brightness(1)' },
    ], { duration: (crit ? 520 : 380) * SLOW, easing: 'ease-out' });
    const shake = (amp: number) => stageRef.current?.animate([
      { transform: 'translate(0,0)' }, { transform: `translate(${-amp}px, ${amp * 0.5}px)` }, { transform: `translate(${amp}px, ${-amp * 0.4}px)` }, { transform: `translate(${-amp * 0.6}px, ${amp * 0.2}px)` }, { transform: 'translate(0,0)' },
    ], { duration: 280 * SLOW, easing: 'linear' });
    const point = (el: HTMLElement | null, layer: DOMRect) => { const r = el?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2 - layer.left, y: r.top + r.height * 0.5 - layer.top } : { x: layer.width / 2, y: layer.height / 2 }; };

    // The number of a blow lives on its own: it rises in an arc, drifts to alternating sides (so two in a row never overlap) and removes itself.
    let seq = 0;
    const pop = (a: Act, color: string, target: HTMLElement | null, toFoe: boolean) => {
      const layer = layerRef.current; if (!layer || !target) return;
      const p = point(target, layer.getBoundingClientRect()), el = document.createElement('span');
      el.className = `stNum ${toFoe ? 'foe' : 'you'}${a.c ? ' crit' : ''}${a.f ? ' fx' : ''}${a.w === 'q' ? ' pet' : ''}`;
      el.style.setProperty('--el', color); el.style.left = `${p.x}px`; el.style.top = `${p.y - 10}px`;
      el.textContent = a.f ? (FX_LABEL[a.f] || (() => ''))(a.a ?? 0) : `${a.c ? 'Bạo kích!\n' : ''}−${a.d.toLocaleString('vi-VN')}`;   // the number of a critical hit sits under its words
      layer.appendChild(el);
      // the stage cuts what leaves it: keep the whole number inside (it grows to about 1.3x and drifts up to 32px sideways)
      const edge = el.offsetWidth * 0.66 + 32, wide = layer.clientWidth;
      if (wide > edge * 2) el.style.left = `${Math.min(wide - edge, Math.max(edge, p.x))}px`;
      const dx = (seq++ % 2 ? 1 : -1) * (14 + Math.random() * 18), big = a.c ? 1.1 : 1;
      const run = el.animate([
        { opacity: 0, transform: 'translate(-50%, 10px) scale(0.6)' },
        { opacity: 1, transform: `translate(calc(-50% + ${dx * 0.25}px), -14px) scale(${1.2 * big})`, offset: 0.14 },
        { opacity: 1, transform: `translate(calc(-50% + ${dx * 0.7}px), -38px) scale(${big})`, offset: 0.55 },
        { opacity: 0, transform: `translate(calc(-50% + ${dx}px), -22px) scale(${0.95 * big})` },
      ], { duration: (a.c ? 1500 : 1150) * SLOW, easing: 'ease-out' });
      run.onfinish = () => el.remove();
    };

    // The Linh Sủng's turn, after the verdict: it rises and glows, a ripple of its colour spreads, and what it gave floats up.
    const PET_WORD: Record<PB.PetSkill, string> = { heal: 'Sinh Lực', cult: 'Tu Vi', stones: 'Linh Thạch', herb: 'Linh Thảo', shield: '' };
    const playPet = () => {
      const pe = petRef.current, layer = layerRef.current;
      if (dead || !petAct || !pe || !layer) return;
      const s = PB.PSP(petAct.sp), k = petAct.k!, n = petAct.n!;
      setPetOn(true);
      pe.animate([
        { transform: 'translateY(0) scale(1)' },
        { transform: 'translateY(-10px) scale(1.28)', offset: 0.3, easing: 'cubic-bezier(.2,.9,.2,1)' },
        { transform: 'translateY(-6px) scale(1.18)', offset: 0.75 },
        { transform: 'translateY(0) scale(1)' },
      ], { duration: 1500 * SLOW, easing: 'ease-out' });
      const r = pe.getBoundingClientRect();
      fx.ring({ x: r.left + r.width / 2, y: r.top + r.height / 2, color: s.hue, size: low ? 80 : 130 });
      timers.push(setTimeout(() => {
        if (dead) return;
        const target = k === 'heal' ? youRef.current : pe, tr = target?.getBoundingClientRect();
        if (tr && !low) fx.burst({ x: tr.left + tr.width / 2, y: tr.top + tr.height * 0.45, kind: k === 'stones' ? 'gold' : k === 'heal' || k === 'herb' ? 'petals' : 'qi', color: s.hue, count: 12 });
        if (k === 'heal') setHp((h) => ({ ...h, you: Math.min(open!.o.pm, h.you + n) }));
        timers.push(setTimeout(() => { if (!dead) setPetFin(true); }, 1100 * SLOW));   // the game's bar shows the healed Sinh Lực, then the real one (pills come after)
        const lr = layer.getBoundingClientRect(), p = point(target, lr), el = document.createElement('span');
        el.className = 'stNum pet';
        el.style.setProperty('--el', s.hue); el.style.left = `${p.x}px`; el.style.top = `${p.y - 14}px`;
        el.textContent = `+${n.toLocaleString('vi-VN')} ${PET_WORD[k]}`;
        layer.appendChild(el);
        const run = el.animate([
          { opacity: 0, transform: 'translate(-50%, 10px) scale(0.6)' },
          { opacity: 1, transform: 'translate(-50%, -8px) scale(1.15)', offset: 0.16 },
          { opacity: 1, transform: 'translate(-50%, -24px) scale(1)', offset: 0.7 },   // a short rise: it stays clear of the skill's name at the top
          { opacity: 0, transform: 'translate(-50%, -34px) scale(0.95)' },
        ], { duration: 1700 * SLOW, easing: 'ease-out' });
        run.onfinish = () => el.remove();
      }, 380 * SLOW));
    };

    const play = (k: number) => {
      if (dead) return;
      if (k >= acts.length) {
        setI(acts.length);
        // the Linh Sủng waits until the verdict has settled (its animation: 250 ms + 1100 ms), then the verdict steps back for it
        if (petAct) timers.push(setTimeout(playPet, 1400));
        timers.push(setTimeout(end, petAct ? 1400 + 2500 * SLOW : 900 * SLOW));
        return;
      }
      // the Linh Sủng heals its master after a round: its painting pulses, a soft bloom on the hero, the number, the bar refills
      if (acts[k].w === 'q' && acts[k].f === 'block') {
        // Huyền Quy takes the blow: the foe rushes in, the pet leaps in front of the hero, a shield ring flashes and a big "ĐỠ ĐÒN" rises
        const a = acts[k], hue = pet ? PB.PSP(pet.sp).hue : '#8fe08a', slot = slots[k], pe = petRef.current, layer = layerRef.current;
        beat.current = { own: true, slot };
        setI(k);
        act(foeRef.current, -1, 150, 60, 520 * SLOW);
        pe?.animate([
          { transform: 'translate(0,0) scale(1)' },
          { transform: 'translate(-34px,-6px) scale(1.55)', offset: 0.3, easing: 'cubic-bezier(.2,.9,.2,1)' },
          { transform: 'translate(-34px,-6px) scale(1.55)', offset: 0.75 },
          { transform: 'translate(0,0) scale(1)' },
        ], { duration: slot, easing: 'ease-out' });
        timers.push(setTimeout(() => {
          if (dead) return;
          const yr = youRef.current?.getBoundingClientRect();
          if (yr) { fx.ring({ x: yr.left + yr.width / 2, y: yr.top + yr.height / 2, color: hue, size: low ? 120 : 190 }); if (!low) fx.burst({ x: yr.left + yr.width / 2, y: yr.top + yr.height * 0.45, kind: 'spark', color: hue, count: 14 }); }
          youRef.current?.animate([{ filter: 'brightness(1)' }, { filter: `brightness(1.8) drop-shadow(0 0 14px ${hue})`, offset: 0.25 }, { filter: 'brightness(1)' }], { duration: 700 * SLOW });
          if (!low) shake(4);
          if (!layer) return;
          const lr = layer.getBoundingClientRect(), p = point(youRef.current, lr), el = document.createElement('span');
          el.className = 'stNum pet block';
          el.style.setProperty('--el', hue); el.style.left = `${Math.min(lr.width - 100, Math.max(100, p.x))}px`; el.style.top = `${p.y - 30}px`;
          el.textContent = 'ĐỠ ĐÒN!';
          layer.appendChild(el);
          el.animate([
            { opacity: 0, transform: 'translate(-50%, 14px) scale(0.5)' },
            { opacity: 1, transform: 'translate(-50%, -8px) scale(1.35)', offset: 0.18 },
            { opacity: 1, transform: 'translate(-50%, -26px) scale(1.1)', offset: 0.75 },
            { opacity: 0, transform: 'translate(-50%, -40px) scale(1)' },
          ], { duration: 1500 * SLOW, easing: 'ease-out' }).onfinish = () => el.remove();
        }, 260 * SLOW));
        timers.push(setTimeout(() => play(k + 1), slot));
        return;
      }
      if (acts[k].w === 'q') {
        const a = acts[k], hue = pet ? PB.PSP(pet.sp).hue : '#efe5cf', slot = slots[k], pe = petRef.current;
        beat.current = { own: true, slot };
        setI(k);
        pe?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 520 * SLOW, easing: 'ease-out' });
        timers.push(setTimeout(() => {
          if (dead) return;
          pop(a, hue, youRef.current, false);
          setHp((h) => ({ ...h, you: a.h ?? h.you }));
          const r = youRef.current?.getBoundingClientRect();
          if (r && !low) fx.burst({ x: r.left + r.width / 2, y: r.top + r.height * 0.45, kind: 'petals', color: hue, count: 4 });
        }, 180 * SLOW));
        timers.push(setTimeout(() => play(k + 1), slot));
        return;
      }
      const a = acts[k], foeActs = a.w === 'm', toFoe = recipientIsFoe(a), dirC: 1 | -1 = foeActs ? -1 : 1, dirT: 1 | -1 = toFoe ? 1 : -1;
      const caster = foeActs ? foeRef.current : youRef.current, target = toFoe ? foeRef.current : youRef.current, layer = layerRef.current;
      const rec = fxOf(a.k, a.f, a.e), color = colorOf(a), slot = slots[k], kk = Math.max(0.6, Math.min(1, slot / (640 * SLOW))) * SLOW;
      const lost = a.f === 'skip';   // a lost turn: nothing is cast
      const lr = layer?.getBoundingClientRect(), from = lr ? point(caster, lr) : null, to = lr ? point(target, lr) : null;
      const played = layer && from && to && !lost ? playSkill({ layer, fx: rec, color, from, to, k: kk, level: low ? 'low' : fx.level === 'high' ? 'high' : 'mid', crit: !!a.c }) : null;
      const impacts = played ? played.impacts : [Math.round(slot * 0.42)];
      const windup = played ? played.cast : 100;
      beat.current = { own: !!played, slot };
      setI(k);

      const reach = from && to && (rec.m === 'slash' || rec.m === 'burst') ? Math.min(64, Math.abs(to.x - from.x) * 0.45) : 14;
      if (!lost) act(caster, dirC, windup, caster === target ? 6 : reach, windup + 300 * SLOW);

      impacts.forEach((ti, n) => timers.push(setTimeout(() => {
        if (dead) return;
        if (!a.f) { hit(target, !!a.c, dirT); if (!low && rec.shake) shake((rec.shake === 2 ? 5 : 3) + (a.c ? 2 : 0)); else if (!low && a.c) shake(3); }
        if (n > 0) return;
        pop(a, color, target, toFoe);
        // Huyền Quy's mai: every blow that lands on the hero is cut, so a shield of its colour flashes round the hero and says by how much
        if (a.w === 'm' && a.pc && !a.f && layer) {
          const hue = pet ? PB.PSP(pet.sp).hue : '#8fe08a', yr = youRef.current?.getBoundingClientRect();
          if (yr) fx.ring({ x: yr.left + yr.width / 2, y: yr.top + yr.height / 2, color: hue, size: low ? 90 : 140 });
          pet && petRef.current?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 700 * SLOW, easing: 'ease-out' });
          const lr = layer.getBoundingClientRect(), p = point(youRef.current, lr), el = document.createElement('span');
          el.className = 'stNum pet shieldCut';
          el.style.setProperty('--el', hue); el.style.left = `${Math.min(lr.width - 90, Math.max(90, p.x))}px`; el.style.top = `${p.y + 18}px`;
          el.textContent = `Chống chịu +${a.pc}%`;
          layer.appendChild(el);
          el.animate([
            { opacity: 0, transform: 'translate(-50%, 6px) scale(0.7)' },
            { opacity: 1, transform: 'translate(-50%, -4px) scale(1.15)', offset: 0.2 },
            { opacity: 1, transform: 'translate(-50%, -16px) scale(1)', offset: 0.7 },
            { opacity: 0, transform: 'translate(-50%, -26px) scale(1)' },
          ], { duration: 1300 * SLOW, easing: 'ease-out' }).onfinish = () => el.remove();
        }
        const r = target?.getBoundingClientRect();
        // the health bar that moves is the one the log line describes (`ts`); older logs always meant the one that was hit
        const barIsFoe = a.ts ? a.ts === 'm' : toFoe;
        setHp((h) => (barIsFoe ? { ...h, foe: a.h ?? h.foe } : { ...h, you: a.h ?? h.you }));
        if (r && a.h !== undefined && a.h <= 0 && !a.f) { fx.ring({ x: r.left + r.width / 2, y: r.top + r.height / 2, color: '#cfd6e4', size: 90 }); fx.burst({ x: r.left + r.width / 2, y: r.top + r.height * 0.5, kind: 'qi', color: '#cfd6e4', count: 10 }); }
        if (r) fx.burst({ x: r.left + r.width / 2, y: r.top + r.height * 0.45, kind: a.c ? 'gold' : 'spark', color: a.f ? color : a.e && C.EL[a.e] ? C.EL[a.e].color : undefined, count: a.c ? 9 : a.f ? 3 : 4 });
      }, ti)));
      // the next action waits until the last blow has landed and had a moment to be seen
      const last = impacts[impacts.length - 1];
      timers.push(setTimeout(() => play(k + 1), Math.max(slot, last + 200 * kk)));
    };

    // the technique pictures are tinted once, then the replay starts (a picture that is not ready in time falls back to the plain icon)
    acts.forEach((a) => { if (a.w === 'b' && a.sp) { const im = new Image(); im.src = C.monsterArt(a.sp, !!a.mu, true); } });   // the portraits are ready when the swap happens
    const need = acts.filter((a) => a.f !== 'skip' && a.w !== 'q').map((a) => warmFx(fxOf(a.k, a.f, a.e), colorOf(a)));
    Promise.all([Promise.race([Promise.all(need), sleep(2500)]), sleep(LEAD_MS)]).then(() => { if (dead) return; setLead(null); timers.push(setTimeout(() => play(0), 250)); });
    return () => { dead = true; timers.forEach(clearTimeout); };
  }, [e.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  const hpOut = useRef(onHp); hpOut.current = onHp;
  const ended = i >= acts.length && (!petAct || petFin);   // the Linh Sủng heals before the pills of the tick: keep the replay's bar until it has
  useEffect(() => { if (open && acts.length && fx.level !== 'off') hpOut.current?.(ended ? null : hp.you); }, [hp.you, ended, open, acts.length, fx.level]);   // once the verdict is shown the real Sinh Lực is right again
  useEffect(() => () => hpOut.current?.(null), []);
  if (!open || acts.length === 0 || fx.level === 'off') return null;
  const cur = i >= 0 && i < acts.length ? acts[i] : null, foeActs = cur?.w === 'm';
  const col = cur ? colorOf(cur) : 'var(--gold-300)';
  // while a Linh Thú strikes, your side shows that creature instead of the hero (fights written before this was recorded keep the hero)
  const pal = cur && cur.w === 'b' && cur.sp && i < acts.length ? cur : null, palEl = pal ? SP(pal.sp!).el[0] : null;
  const foeEl = open.o.fe[0], won = verdict === 'Thắng', lost = verdict === 'Bại';
  const over = i >= acts.length;   // the fight is finished: the verdict is on screen
  const arena = C.ARENA(open.o.ar);
  const youPct = Math.max(0, Math.min(100, (hp.you / Math.max(1, open.o.pm)) * 100)), foePct = Math.max(0, Math.min(100, (hp.foe / Math.max(1, open.o.fh)) * 100));

  return (
    <div className={`stage ${wide ? 'wide' : ''} ${petOn ? 'petTime' : ''}`} ref={stageRef} role="img" aria-label={`Giao chiến với ${open.o.f}: ${verdict || ''}`}>
      <div className="stSky" style={arena ? { backgroundImage: `linear-gradient(180deg, rgb(4 10 16 / 0.02), rgb(4 10 16 / 0.5)), url(${C.arenaArt(arena.id)})` } : undefined} /><div className="stGround" />
      {arena && <button type="button" className="stArena" aria-haspopup="dialog" aria-label={`Chiến trường ${arena.name}: xem chi tiết`} onClick={() => setArenaOpen(true)}><b>{arena.name}</b><span className="up">{arena.boost.map((el) => <ElIcon key={el} el={el} size={12} />)}</span><span className="down">{arena.weaken.map((el) => <ElIcon key={el} el={el} size={12} />)}</span></button>}
      {arena && arenaOpen && createPortal(<ArenaPopup arena={arena} close={() => setArenaOpen(false)} />, document.body)}
      {cur && <div key={`k${i}`} className={`stSkill ${foeActs ? 'foe' : ''} ${cur.w === 'q' ? 'pet' : ''}`} style={{ '--el': cur.w === 'q' && pet ? PB.PSP(pet.sp).hue : col } as CSSProperties}>{cur.w === 'q' ? <Icon name="paw" size={14} /> : cur.e ? <ElIcon el={cur.e} size={14} /> : <Icon name="atk" size={14} />}<span>{cur.w === 'b' || cur.w === 'q' ? `${cur.n} · ` : ''}«{cur.k || 'Đòn đánh'}»</span></div>}

      <div className="stSide you">
        <div className="stBar you"><i className="lag" style={{ width: `${youPct}%` }} /><i className="cur" style={{ width: `${youPct}%` }} /></div>
        <div ref={youRef} onClick={hero && !pal ? () => zoom({ kind: 'avatar', src: hero, name: 'Ngươi' }) : undefined} className={`stFig ${lead && i < 0 ? 'walk' : ''} ${pal ? 'pal' : ''} ${hp.you <= 0 ? 'down' : ''} ${over && won ? 'win' : ''}`} style={{ '--el': C.EL[palEl || heroEl]?.color } as CSSProperties}>
          {pal ? <Img src={C.monsterArt(pal.sp!, !!pal.mu, !wide)} fb={<ElIcon el={palEl!} size={40} />} /> : hero ? <Img src={wide ? hero : `${hero}?s=face`} fb={<ElIcon el={heroEl} size={40} />} /> : <span className="stSeal"><ElIcon el={heroEl} size={40} /></span>}
        </div>
        <small>{pal ? pal.n : 'Ngươi'}</small>
        {pet && (
          <div ref={petRef} className={`stPet ${petOn ? 'on' : ''}`} style={{ '--pc': PB.PSP(pet.sp).hue } as CSSProperties} title={PB.PSP(pet.sp).name}>
            <PetPic sp={pet.sp} stage={pet.st} />
          </div>
        )}
      </div>

      <div className="stSide foe">
        <div className="stBar foe"><i className="lag" style={{ width: `${foePct}%` }} /><i className="cur" style={{ width: `${foePct}%` }} /></div>
        <div ref={foeRef} onClick={e.beast ? () => zoom({ kind: 'beast', b: e.beast! }) : undefined} className={`stFig foe ${lead && i < 0 ? 'enter' : ''} ${hp.foe <= 0 ? 'down' : ''} ${over && lost ? 'win' : ''} ${e.beast?.mut ? 'mut' : ''}`} style={{ '--el': C.EL[foeEl]?.color } as CSSProperties}>
          {e.beast ? <Img src={C.monsterArt(e.beast.sp, e.beast.mut, !wide)} fb={<ElIcon el={foeEl} size={40} />} />
            : e.kind === 'npc' ? <Img src={npcArt(open.o.f)} className="stFace" fb={<ElIcon el={foeEl} size={40} />} /> : <span className="stSeal"><ElIcon el={foeEl} size={40} /></span>}
        </div>
        <small>{open.o.f}</small>
      </div>

      {/* the effect of the technique is drawn into this layer by components/fx/SkillFx.ts */}
      <div ref={layerRef} className="stFxLayer" aria-hidden="true" />
      {/* a technique whose pictures are not ready keeps the plain flying icon */}
      {cur && !cur.f && !beat.current.own && <span key={`p${i}`} className={`stProj ${foeActs ? 'l' : 'r'}`} style={{ '--el': col, animationDuration: `${beat.current.slot * 0.5}ms` } as CSSProperties}>{cur.e ? <ElIcon el={cur.e} size={22} /> : <Icon name="atk" size={22} />}</span>}
      {petOn && petAct && <div className="stSkill pet" style={{ '--el': PB.PSP(petAct.sp).hue } as CSSProperties}><Icon name="paw" size={14} /><span>{PB.PSP(petAct.sp).name} · «{PB.PSP(petAct.sp).skill}»</span></div>}
      {over && <div className={`stVerdict ${won ? 'win' : lost ? 'lose' : ''}`}>{won ? 'Đại thắng' : lost ? 'Thua trận' : 'Hòa'}</div>}
    </div>
  );
}

// The arena window: its whole picture, with a short line for what it does to each element. It applies to both sides of the fight.
function ArenaPopup({ arena, close }: { arena: NonNullable<ReturnType<typeof C.ARENA>>; close: () => void }) {
  const up = Math.round((C.ARENA_BOOST - 1) * 100), down = Math.round((1 - C.ARENA_WEAKEN) * 100);
  const row = (cls: 'up' | 'down', els: string[], pct: number, text: string) => els.length > 0 && (
    <li className={cls}>
      <b>{cls === 'up' ? '▲' : '▼'} {cls === 'up' ? 'Tăng' : 'Giảm'} {pct}%</b>
      <span className="els">{els.map((el) => <span key={el} className="elTag" style={{ '--el': C.EL[el]?.color } as CSSProperties}><ElIcon el={el} size={14} /> {el}</span>)}</span>
      <small>{text}</small>
    </li>
  );
  return (
    <div className="modal zoom arenaModal" onClick={close} role="dialog" aria-modal="true" aria-label={arena.name}>
      <ModalClose onClose={close} />
      <div className="modalBody arenaBody" onClick={(ev) => ev.stopPropagation()} style={{ backgroundImage: `url(${C.arenaArt(arena.id)})` }}>
        <div className="arenaInfo">
          <h2>{arena.name}</h2>
          <p className="arenaNote">{arena.note}</p>
          <ul className="arenaRows">
            {row('up', arena.boost, up, 'Chiêu hệ này mạnh hơn.')}
            {row('down', arena.weaken, down, 'Chiêu hệ này yếu đi.')}
          </ul>
          <small className="arenaBoth">Áp dụng cho cả hai bên, kể cả linh thú.</small>
        </div>
      </div>
    </div>
  );
}
