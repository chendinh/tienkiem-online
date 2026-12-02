'use client';
import { useState, type CSSProperties } from 'react';
import { TOWER_ON } from '@/lib/features';
import * as C from '@/lib/content';
import * as TD from '@/lib/today';
import * as D from '@/lib/daily';
import * as R from '@/lib/raid';
import * as W from '@/lib/weekly';
import { levelOf } from '@/lib/game';
import type { GS } from '@/lib/client/types';
import { Icon } from './ds/Icon';
import { HELP } from './Help';
import { ElChip } from './ui';
import { Window, type Act } from './Panels';

// "Hôm Nay" (lib/today.ts, docs/hom-nay.md): the strip on the main screen that says what is waiting today, and its windows
// (Kỳ Ngộ, Rương Tuần; Tháp Thử Luyện is components/Tower.tsx). Every number here is read from the same pure rules the server uses.
export type TodayOpen = 'daily' | 'tower' | 'fates' | 'week' | 'raid' | 'tames' | 'jobs' | 'games';

const today = (st: GS) => D.dayKey(st.now);
const towerNow = (st: GS) => TD.towerOn(st.tower, today(st), levelOf(st.player));
const fatesNow = (st: GS) => st.fates?.list || [];
const weekNow = (st: GS) => TD.weekOn(st.weekGoal, W.weekIndex(st.now));

// Six tiles, always (two rows of three on a phone). Creatures waiting to be tamed come and go, so they have a bar of their own under the six.
// `jobs`: how many things of Công việc can be done right now (optional work: a green dot, never the gold edge).
export function TodayStrip({ st, jobs: ready, onOpen }: { st: GS; jobs: number; onOpen: (w: TodayOpen) => void }) {
  const day = today(st), t = towerNow(st), fates = fatesNow(st), g = weekNow(st), chests = TD.chestsReady(g), tames = st.tames || [];
  const q = st.quest && st.quest.day === day ? st.quest : null, jobs = st.tasks && st.tasks.day === day ? st.tasks.list : [];
  const qDone = (q?.done ? 1 : 0) + jobs.filter((x) => x.done).length, qAll = (q ? 1 : 0) + jobs.length;
  const rday = R.raidDay(st.now), fought = st.now >= R.fightAtOf(rday), stance = st.raidPlan?.day === rday ? st.raidPlan.s : null;
  const tile = (key: TodayOpen, icon: string, label: string, value: string, hot: boolean, done = false) => (
    <button key={key} type="button" className={`tdTile${hot ? ' hot' : ''}${done ? ' done' : ''}`} onClick={() => onOpen(key)}>
      <Icon name={done ? 'check' : icon} size={18} />
      <span><small>{label}</small><b>{value}</b></span>
      {hot && <i className="tdDot" aria-label="Đang chờ ngươi" />}
    </button>
  );
  return (
    <section className="todayStrip" aria-label="Hôm nay">
      {tile('fates', 'sparkle', 'Kỳ ngộ', fates.length ? `${fates.length} đang chờ` : 'Hết rồi', fates.length > 0, !fates.length)}
      {TOWER_ON && tile('tower', 'rise', `Tháp tầng ${Math.min(t.best + 1, TD.TOWER.floors)}`, TD.towerOpen(t) ? `${TD.ruleOfDay(day).name} · ${t.lives} lượt` : 'Mai leo tiếp', TD.towerOpen(t) && t.climbed === 0 && t.tries === 0, !TD.towerOpen(t))}
      {tile('raid', 'atk', 'Phó Bản', fought ? 'Xem trận' : stance ? TD.stanceName(stance) : 'Chọn thế trận', !fought && !stance, !fought && !!stance)}
      {tile('daily', 'scroll', 'Nhiệm vụ', qAll ? `${qDone}/${qAll}` : 'Chưa có', false, qAll > 0 && qDone === qAll)}
      {tile('week', 'chest', 'Rương tuần', chests ? 'Mở được!' : g.got ? 'Đã mở' : `${g.days.length}/${TD.WEEK_NEED} ngày`, chests > 0, g.got && !chests)}
      <button type="button" className="tdTile" onClick={() => onOpen('jobs')}>
        <Icon name="job" size={18} />
        <span><small>Công việc</small><b>{ready > 0 ? `${ready} việc chờ` : 'Xem việc'}</b></span>
        {ready > 0 && <i className="tdDot jade" aria-label="Có việc làm được ngay" />}
      </button>
      <button type="button" className="tdTile" onClick={() => onOpen('games')}>
        <Icon name="luck" size={18} />
        <span><small>Giải trí</small><b>Trò chơi nhỏ</b></span>
      </button>
      {tames.length > 0 && (
        <button type="button" className="tdTile hot tdWide" onClick={() => onOpen('tames')}>
          <Icon name="paw" size={18} />
          <span><small>Chờ thu phục</small><b>{tames.length} con{tames.some((x) => x.beast.mut) ? ' · có Dị Biến!' : ''}</b></span>
          <Icon name="chevron" size={16} />
        </button>
      )}
    </section>
  );
}

export function FatesModal({ st, act, onClose }: { st: GS; act: Act; onClose: () => void }) {
  const list = fatesNow(st), done = st.fates && st.fates.day === today(st) ? st.fates.done : [];
  const [busy, setBusy] = useState(0), [err, setErr] = useState(''), [at, setAt] = useState(0);
  const [last, setLast] = useState<{ title: string; text: string; win: boolean; got: string[] } | null>(null);
  const choose = async (id: number, title: string, risk: boolean) => {
    setBusy(id); setErr('');
    const r = await act('fate', { id, risk });
    setBusy(0);
    if (!r.ok) return setErr(r.msg);
    const d = r.data as { win: boolean; got: string[] };
    setLast({ title, text: r.msg || '', win: d.win, got: d.got });
  };
  return (
    <Window title="Kỳ Ngộ" icon="sparkle" sub={list.length ? `${list.length} đang chờ` : undefined} info={HELP.fates()} onClose={onClose}>
      {last && (
        <div className={`tdResult ${last.win ? 'win' : 'lose'}`} role="status">
          <small>{last.title}</small><b>{last.text}</b>
          {last.got.length > 0 && <div className="chips">{last.got.map((g) => <span key={g} className="chip">{g}</span>)}</div>}
        </div>
      )}
      {err && <div className="eqMsg err" role="alert">{err}</div>}
      {list.slice(at % Math.max(1, list.length)).slice(0, 1).map((o) => {   // one card at a time: ten of them in a column was a long scroll
        const f = TD.FATE(o.k);
        if (!f) return null;
        const p = Math.round(TD.fateOdds(f, st.player.linh) * 100), helped = !!f.el && st.player.linh.includes(f.el);
        return (
          <div key={o.id} className="fateCard">
            <div className="fateHead"><b>{f.title}</b>{f.el && <ElChip el={f.el} />}</div>
            <p>{f.text}</p>
            <div className="fateBtns">
              <button type="button" className="btn" disabled={!!busy} onClick={() => void choose(o.id, f.title, false)}><b>{f.safe.label}</b><small>Chắc chắn</small></button>
              <button type="button" className="btn hot" disabled={!!busy} onClick={() => void choose(o.id, f.title, true)}><b>{f.risk.label}</b><small>Liều · {p}%{helped ? ' (hợp Linh Căn)' : ''}</small></button>
            </div>
          </div>
        );
      })}
      {list.length > 1 && <button type="button" className="fateNext" onClick={() => { setAt((n) => n + 1); setLast(null); }}>Xem cái khác <small>còn {list.length - 1}</small></button>}
      {!list.length && <div className="empty">{done.length ? 'Hết kỳ ngộ hôm nay. Mai lại có.' : 'Chưa có kỳ ngộ nào.'}</div>}
    </Window>
  );
}

export function WeekModal({ st, act, onClose }: { st: GS; act: Act; onClose: () => void }) {
  const g = weekNow(st), chests = TD.chestsReady(g);
  const [busy, setBusy] = useState(false), [got, setGot] = useState<string[] | null>(null), [err, setErr] = useState('');
  const start = W.weekStart(W.weekIndex(st.now));
  const open = async () => {
    setBusy(true); setErr('');
    const r = await act('week_chest');
    setBusy(false);
    if (r.ok) setGot((r.data as { got: string[] }).got); else setErr(r.msg);
  };
  return (
    <Window title="Rương Tuần" icon="chest" sub={`${Math.min(g.days.length, TD.WEEK_NEED)}/${TD.WEEK_NEED} ngày`} info={HELP.week()} onClose={onClose}>
      <div className="wkDays">
        {Array.from({ length: 7 }, (_, i) => {
          const day = D.dayKey(start + i * 86400000), on = g.days.includes(day), now = day === today(st);
          return <span key={day} className={`${on ? 'on' : ''}${now ? ' now' : ''}`}><small>{['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'][i]}</small><i>{on ? <Icon name="check" size={16} /> : null}</i></span>;
        })}
      </div>
      <p className="wkPrize">Trong rương: pháp khí hạng {C.RARITY[TD.WEEK_CHEST.item]} · Linh Noãn · Linh Thạch · Khế Ước Phù</p>
      {got && <div className="tdResult win" role="status"><b>Đã mở rương</b><div className="chips">{got.map((x) => <span key={x} className="chip">{x}</span>)}</div></div>}
      {err && <div className="eqMsg err" role="alert">{err}</div>}
      <div className="tdBtns">
        <button type="button" className="btn big" disabled={busy || !chests} onClick={() => void open()}>{chests > 1 ? `Mở rương (${chests})` : chests ? 'Mở rương' : g.got ? 'Tuần này đã mở' : `Còn ${TD.WEEK_NEED - g.days.length} ngày`}</button>
      </div>
    </Window>
  );
}
