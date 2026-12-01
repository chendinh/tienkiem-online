'use client';
import { HELP } from './Help';
import { InfoTip } from './ds/InfoTip';
// Linh Sủng (lib/pets.ts) on the equipment screen: the slot that was the "Cơ duyên" placeholder, the "Linh Sủng" tab of the bag (next to "Vật phẩm"),
// and the popup of one Linh Sủng. Choosing or resting one is an instant action (lib/intents.ts): it changes at once and nothing is said when it works.
// A Linh Sủng is an ink wash painting (it lives in its master's mind): paper behind every picture. Like the bag, it has nothing to do with Công việc.
import { useEffect, useState, type CSSProperties, type KeyboardEvent as RKey } from 'react';
import * as PB from '@/lib/pets';
import { smArt } from '@/lib/content';
import { levelOf } from '@/lib/game';
import type { GS } from '@/lib/client/types';
import type { Eqx } from './Equip';
import { ModalClose } from './ds/ModalClose';
import { Toast } from './ds/Dialog';
import { Icon } from './ds/Icon';
import { useZoom } from './ui';

const keyAct = (fn: () => void) => (e: RKey) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };

// The painting of a Linh Sủng in one form, or of the egg. Until `npm run pregen -- --only pets` has painted the set, plain paper with an ink mark stands in.
export function PetPic({ sp, stage, egg, size, big }: { sp?: string; stage?: number; egg?: boolean; size?: number; big?: boolean }) {
  const full = egg ? PB.EGG_ART : PB.petArt(sp || 'tho', stage || 0);
  const [noSm, setNoSm] = useState('');   // the original whose small copy is missing
  const src = big || noSm === full ? full : smArt(full);
  const [badSrc, setBadSrc] = useState('');   // the picture that failed (another Linh Sủng or form tries its own)
  const box: CSSProperties = size ? { width: size, height: size } : {};
  if (badSrc === src) return <span className={`petPic none ${egg ? 'egg' : ''}`} style={box}>{egg ? <i className="eggShape" /> : <Icon name="paw" size={size ? Math.round(size * 0.42) : 30} />}</span>;
  return <span className="petPic" data-sp={egg ? undefined : sp} style={box}><img src={src} alt="" draggable={false} onError={() => (src !== full ? setNoSm(full) : setBadSrc(src))} /></span>;
}

// "1 giờ 20 phút", "12 phút", "sắp nở": game time left before the egg in the nest opens
export function hatchLeft(st: GS, e: PB.Egg): string {
  const sec = Math.max(0, e.hatch - st.tick) * st.config.tickSec, m = Math.ceil(sec / 60);
  if (m <= 1) return 'sắp nở';
  return m >= 60 ? `${Math.floor(m / 60)} giờ${m % 60 ? ` ${m % 60} phút` : ''}` : `${m} phút`;
}

// Its two stats, as small labelled numbers.
function PetStats({ p, big }: { p: PB.Pet; big?: boolean }) {
  const { luc, man } = PB.petStats(p);
  return (
    <span className={`petStats ${big ? 'big' : ''}`}>
      <span title="Linh Lực: kỹ năng mạnh cỡ nào"><small>Linh Lực</small><b>{luc}</b></span>
      <span title="Linh Mẫn: cơ hội kỹ năng ra tay sau mỗi trận thắng"><small>Linh Mẫn</small><b>{man}%</b></span>
    </span>
  );
}

// The slot: the one that follows; the egg in the nest while none follows; or an empty mould in the shape of an egg.
// Pressing it opens the one that follows, or the "Linh Sủng" tab of the bag when none does.
export function PetSlot({ st, eqx }: { st: GS; eqx: Eqx }) {
  const box = st.pets, p = PB.following(box), egg = box && box.eggs.length ? box.eggs[0] : null;
  const s = p ? PB.PSP(p.sp) : null;
  const open = () => { if (p) eqx.setPetSel(p.id); else eqx.setBagTab('pets'); };
  const label = p ? `${s!.name}, ${PB.STAGES[PB.stageOf(p.lv)].name}, Lv${p.lv}` : egg ? `Linh Noãn đang ấp, ${hatchLeft(st, egg)}` : 'trống';
  return (
    <div className={`slotTile petSlot ${p ? 'filled' : 'empty'} ${!p && egg ? 'hatching' : ''}`} role="button" tabIndex={0}
      style={p ? ({ '--rc': s!.hue } as CSSProperties) : undefined}
      aria-label={`Linh Sủng: ${label}`} title={`Linh Sủng: ${label}`} onClick={open} onKeyDown={keyAct(open)}>
      {p ? <PetPic sp={p.sp} stage={PB.stageOf(p.lv)} size={56} />
        : egg ? <span className="petEggSlot"><PetPic egg size={56} /><em>{hatchLeft(st, egg)}</em></span>
        : <div className="mold"><i className="eggShape ghost" /></div>}
      <span className="sname">Linh Sủng<small>{p ? `Lv${p.lv}` : egg ? 'đang ấp' : 'Sủng'}</small></span>
    </div>
  );
}

// The "Linh Sủng" tab of the bag: the egg in the nest (one at a time), then every Linh Sủng, the one that follows first.
export function PetTab({ st, eqx }: { st: GS; eqx: Eqx }) {
  const box = st.pets || PB.newBox(), egg = box.eggs[0] || null;
  const list = [...box.list].sort((a, b) => (a.id === box.on ? -1 : b.id === box.on ? 1 : b.lv - a.lv || a.id - b.id));
  return (
    <div className="petTab">
      <div className={`petNest ${egg ? 'on' : ''}`}>
        {egg ? <PetPic egg size={52} /> : <span className="petPic none egg" style={{ width: 52, height: 52 }}><i className="eggShape ghost" /></span>}
        <div>
          <b>{egg ? 'Linh Noãn đang ấp' : 'Ổ ấp trống'} <InfoTip {...HELP.petNest()} /></b>
          {egg && <small>Còn {hatchLeft(st, egg)}</small>}
        </div>
      </div>
      <HatchHistory box={box} />
      <PetLore />
      {list.length === 0 ? <div className="hint">Chưa có Linh Sủng nào.</div> : (
        <div className="petCards">
          {list.map((p) => {
            const s = PB.PSP(p.sp), on = p.id === box.on;
            return (
              <button key={p.id} type="button" className={`petCard ${on ? 'on' : ''}`} style={{ '--pc': s.hue } as CSSProperties} onClick={() => eqx.setPetSel(p.id)}
                aria-label={`${s.name}, ${PB.STAGES[PB.stageOf(p.lv)].name}, Lv${p.lv}${on ? ', đang đi theo' : ''}`}>
                <PetPic sp={p.sp} stage={PB.stageOf(p.lv)} />
                {on && <span className="petOnTag">Đang đi theo</span>}
                <span className="petCardInfo">
                  <b>{s.name}</b>
                  <small>Lv{p.lv} · {PB.STAGES[PB.stageOf(p.lv)].name}</small>
                  <small className="petSkillName">{s.skill}</small>
                  <PetStats p={p} />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// The popup of one Linh Sủng: its painting, its own stats and what its skill does, how far to the next form; follow or rest.
export function PetPopup({ st, eqx }: { st: GS; eqx: Eqx }) {
  const box = st.pets, p = eqx.petSel !== null && box ? box.list.find((x) => x.id === eqx.petSel) || null : null;
  if (!p) return null;
  const close = () => eqx.setPetSel(null);
  const s = PB.PSP(p.sp), stage = PB.stageOf(p.lv), need = PB.xpNeed(p.lv), capped = p.lv >= levelOf(st.player), on = box!.on === p.id;
  const next = stage < 2 ? PB.STAGES[stage + 1] : null;
  return (
    <div className="modal zoom" onClick={close} role="dialog" aria-modal="true" aria-label={s.name}>
      <ModalClose onClose={close} />
      <div className="modalBody zoomBody petBody" onClick={(e) => e.stopPropagation()} style={{ '--rc': s.hue } as CSSProperties}>
        <div className="zoomPic petZoom"><PetPic sp={p.sp} stage={stage} big /></div>
        <div className="zoomInfo">
          <h2 style={{ color: s.hue }}>{s.name}</h2>
          <p className="petLoreLine">Nhập tâm như {s.enter}. {s.lore}</p>
          <div className="chips">
            <span className="chip" style={{ color: s.hue, borderColor: s.hue + '88' }}>{PB.STAGES[stage].name}</span>
            <span className="chip">Lv{p.lv}</span>
            {on && <span className="chip gold">Đang đi theo</span>}
          </div>
          <PetStats p={p} big />
          <p className="petTalent"><b>{PB.GUARD}:</b> {PB.guardText(p.lv)}</p>
          <p className="petTalent"><b>{s.skill}:</b> {PB.skillText(p)}</p>
          <div className="petXp" aria-label={`Kinh nghiệm ${p.xp}/${need}`}>
            <i style={{ width: `${Math.min(100, (p.xp / need) * 100)}%` }} />
            <span>{capped ? 'Đã ngang cấp chủ: ngươi đột phá thì nó lớn tiếp' : `${p.xp.toLocaleString('vi-VN')} / ${need.toLocaleString('vi-VN')}`}</span>
          </div>
          {next && <p className="petNote">Cấp {next.from} hóa {next.name}</p>}
          <Toast msg={eqx.msg} />
        </div>
        <div className="eqAct">
          {on ? <button className="btn" onClick={() => eqx.petOff()}>Cho nghỉ</button> : <button className="btn hot" onClick={() => eqx.petOn(p.id)}>Cho đi theo</button>}
          <button className="btn ghost" onClick={close}>Đóng</button>
        </div>
      </div>
    </div>
  );
}

// The story in a few lines, folded under one sentence (the bag's Linh Sủng tab), or open (the Sưu Tập).
export function PetLore({ open }: { open?: boolean }) {
  const body = PB.PET_STORY.text.map((t, i) => <p key={i}>{t}</p>);
  if (open) return <div className="petLore open"><h3>{PB.PET_STORY.title}</h3>{body}</div>;
  return (
    <details className="petLore">
      <summary><span>{PB.PET_STORY.short}</span><em>Đọc {PB.PET_STORY.title}</em></summary>
      {body}
    </details>
  );
}

// The "Linh Sủng" tab of the Sưu Tập: the story, then one page per species. One already in the heart shows its painting at its form and its legend;
// one not met yet is blank paper with an empty circle (the heart it has not entered).
export function PetAlbum({ st }: { st: GS }) {
  const box = st.pets || PB.newBox(), zoom = useZoom();
  return (
    <div className="petAlbum">
      <PetLore open />
      <h3 className="petAlbumHead">Tâm Họa Lục <small>đã gặp {PB.PET_SPECIES.filter((s) => box.list.some((p) => p.sp === s.id)).length}/{PB.PET_SPECIES.length}</small></h3>
      <div className="petPages">
        {PB.PET_SPECIES.map((s) => {
          const p = box.list.find((x) => x.sp === s.id), stage = p ? PB.stageOf(p.lv) : 0;
          return (
            <div key={s.id} className={`petPage ${p ? '' : 'unmet'}`} style={{ '--pc': s.hue } as CSSProperties}>
              {p ? <PetPic sp={s.id} stage={stage} /> : <span className="petPic blank"><i className="enso" /></span>}
              <div className="petPageText">
                <b>{s.name}</b>
                <small>{p ? `${PB.STAGES[stage].name} · Lv${p.lv} · ${s.skill}` : 'Chưa gặp'}</small>
                <p><i>Nhập tâm như {s.enter}.</i> {s.lore}</p>
              </div>
              <ol className="petForms" aria-label={`Các bậc tiến hóa của ${s.name}`}>
                {PB.STAGES.map((f, i) => {
                  const now = !!p && i === stage, got = !!p && i <= stage, when = i === 0 ? 'Khi nở' : `Đạt Lv${f.from}`;
                  return (
                    <li key={f.name} className={now ? 'now' : got ? 'got' : 'later'}>
                      <button type="button" aria-label={`Xem tranh ${s.name}, ${f.name}`} onClick={() => zoom({ kind: 'prop', src: PB.petArt(s.id, i), name: `${s.name} · ${f.name}`, text: `${when}. ${PB.GUARD}: hồi ${String(PB.PET.guardPct[i]).replace('.', ',')}% Sinh Lực mỗi hiệp.` })}>
                        <PetPic sp={s.id} stage={i} />
                      </button>
                      <b>{f.name}</b>
                      <small>{now ? 'Đang ở bậc này' : got ? 'Đã qua' : when}</small>
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// The hatching scene of a new Linh Sủng, once (PetBox.news, kept by the server so it plays on one device only):
// the egg shakes and cracks, what was inside (a light, a breath of qi, a scent) rises into an ink circle, the heart, and the painting blooms there.
// A tap skips to the end. With reduced motion it opens at the end.
const BEATS = [0, 900, 1800, 3100, 4500];
export function PetHatch({ st, eqx }: { st: GS; eqx: Eqx }) {
  const box = st.pets, id = box?.news?.[0] ?? null, p = id !== null && box ? box.list.find((x) => x.id === id) || null : null;
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (id === null) return;
    if (!p) { eqx.petMet(id); return; }   // gone since (should not happen): nothing to show
    const still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setBeat(still ? 4 : 0);
    if (still) return;
    const t = BEATS.slice(1).map((ms, i) => window.setTimeout(() => setBeat(i + 1), ms));
    return () => t.forEach((x) => window.clearTimeout(x));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (id === null || !p) return null;
  const s = PB.PSP(p.sp), lines = PB.hatchLines(p.sp);
  const done = () => eqx.petMet(id);
  return (
    <div className="modal petHatch" role="dialog" aria-modal="true" aria-label={`Linh Noãn nở: ${s.name}`} onClick={() => (beat < 4 ? setBeat(4) : undefined)}>
      <div className={`phPaper b${beat}`} style={{ '--pc': s.hue } as CSSProperties}>
        <div className="phScene">
          <span className="phEnso" />
          <span className="phPaint"><PetPic sp={p.sp} stage={0} /></span>
          <span className={`phWisp ${s.how}`}><i /><i /><i /></span>
          <span className="phEgg"><PetPic egg size={76} /><svg className="phCrack" viewBox="0 0 24 44" aria-hidden="true"><path d="M13 0 L8 11 L15 19 L9 29 L14 36 L11 44" pathLength={1} /></svg></span>
        </div>
        <div className="phText" aria-live="polite">
          {lines.slice(0, Math.min(lines.length, beat + 1)).map((l, i) => <p key={i} className={i === 3 ? 'last' : ''}>{l}</p>)}
        </div>
        {beat >= 4 && <button type="button" className="btn hot phDone" onClick={(e) => { e.stopPropagation(); done(); }}>Lưu bức tranh</button>}
      </div>
    </div>
  );
}

// The nest's history: what every recent egg opened into, so a player who missed the moment can still see it (newest first).
function HatchHistory({ box }: { box: PB.PetBox }) {
  const log = box.log || [];
  if (!log.length) return null;
  const when = (t: number) => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  return (
    <details className="hatchLog">
      <summary>Lịch sử ấp ({log.length})</summary>
      <ol>{log.map((h, i) => {
        const s = PB.PSP(h.sp);
        return (
          <li key={i} style={{ '--pc': s.hue } as CSSProperties}>
            <PetPic sp={h.sp} stage={0} size={34} />
            <span><b>{s.name}</b><small>{h.into
              ? `Trùng loài, hòa vào ${PB.PSP(h.into).name}: +${PB.PET.dupXp.toLocaleString('vi-VN')} kinh nghiệm${h.better ? `, ${h.better}` : ''}`
              : 'Linh Sủng mới, thành Ấu Thể'}</small></span>
            <time>{when(h.at)}</time>
          </li>
        );
      })}</ol>
    </details>
  );
}
