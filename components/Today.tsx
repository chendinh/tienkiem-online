'use client';
import { useState, type CSSProperties } from 'react';
import * as C from '@/lib/content';
import * as TD from '@/lib/today';
import * as D from '@/lib/daily';
import * as R from '@/lib/raid';
import * as W from '@/lib/weekly';
import { bestParty, levelOf, pstats } from '@/lib/game';
import type { GS } from '@/lib/client/types';
import { Icon } from './ds/Icon';
import { HELP } from './Help';
import { BattleLog } from './Battle';
import { ElChip, Img, fmt } from './ui';
import { Window, type Act } from './Panels';

// "Hôm Nay" (lib/today.ts, docs/hom-nay.md): the strip on the main screen that says what is waiting today, and its three windows
// (Tháp Thử Luyện, Kỳ Ngộ, Rương Tuần). Every number here is read from the same pure rules the server uses.
export type TodayOpen = 'daily' | 'tower' | 'fates' | 'week' | 'raid' | 'tames';

const today = (st: GS) => D.dayKey(st.now);
const towerNow = (st: GS) => TD.towerOn(st.tower, today(st), levelOf(st.player));
const fatesNow = (st: GS) => st.fates?.list || [];
const weekNow = (st: GS) => TD.weekOn(st.weekGoal, W.weekIndex(st.now));

export function TodayStrip({ st, onOpen }: { st: GS; onOpen: (w: TodayOpen) => void }) {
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
      {tames.length > 0 && tile('tames', 'paw', 'Chờ thu phục', `${tames.length} con${tames.some((x) => x.beast.mut) ? ' · Dị Biến!' : ''}`, true)}
      {tile('fates', 'sparkle', 'Kỳ ngộ', fates.length ? `${fates.length} đang chờ` : 'Hết rồi', fates.length > 0, !fates.length)}
      {tile('tower', 'rise', `Tháp tầng ${Math.min(t.best + 1, TD.TOWER.floors)}`, TD.towerOpen(t) ? `${TD.ruleOfDay(day).name} · ${t.lives} lượt` : 'Mai leo tiếp', TD.towerOpen(t) && t.climbed === 0 && t.tries === 0, !TD.towerOpen(t))}
      {tile('raid', 'atk', 'Phó Bản', fought ? 'Xem trận' : stance ? TD.stanceName(stance) : 'Chọn thế trận', !fought && !stance, !fought && !!stance)}
      {tile('daily', 'scroll', 'Nhiệm vụ', qAll ? `${qDone}/${qAll}` : 'Chưa có', false, qAll > 0 && qDone === qAll)}
      {tile('week', 'chest', 'Rương tuần', chests ? 'Mở được!' : g.got ? 'Đã mở' : `${g.days.length}/${TD.WEEK_NEED} ngày`, chests > 0, g.got && !chests)}
    </section>
  );
}

export function TowerModal({ st, act, onClose, onGear }: { st: GS; act: Act; onClose: () => void; onGear: (w: 'arts' | 'pen') => void }) {
  const day = today(st), t = towerNow(st), rule = TD.ruleOfDay(day), top = t.best >= TD.TOWER.floors;
  const floor = Math.min(t.best + 1, TD.TOWER.floors), foe = TD.towerFoe(floor), rw = TD.towerReward(floor);
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [res, setRes] = useState<{ floor: number; outcome: string; log: string[]; foe: string; got: string[] } | null>(null);
  const [logOn, setLogOn] = useState(false);
  const S = pstats(st), party = rule.id === 'solo' ? [] : bestParty(st as never);
  const fight = async () => {
    setBusy(true); setErr(''); setLogOn(false);
    const r = await act('tower');
    setBusy(false);
    if (r.ok) setRes(r.data as never); else setErr(r.msg);
  };
  const line = (label: string, you: number, them: number) => (
    <div className="twLine"><b className={you >= them ? 'up' : ''}>{fmt(you)}</b><small>{label}</small><b className={them > you ? 'down' : ''}>{fmt(them)}</b></div>
  );
  return (
    <Window title="Thử Luyện" icon="rise" sub={`Cao nhất: tầng ${t.best} · hôm nay ${t.climbed}/${TD.TOWER.perDay}`} info={HELP.tower()} onClose={onClose}>
      <div className="twRule"><small>Luật hôm nay</small><b>{rule.name}</b><span>{rule.text}</span></div>
      {res && (
        <div className={`twResult ${res.outcome === 'win' ? 'win' : 'lose'}`} role="status">
          <b>{res.outcome === 'win' ? `Vượt tầng ${res.floor}` : res.outcome === 'lose' ? `Bại trước ${res.foe}` : `Hết hiệp, ${res.foe} còn đứng`}</b>
          {res.got.length > 0 && <div className="chips">{res.got.map((g) => <span key={g} className="chip">{g}</span>)}</div>}
          <button type="button" className="btn ghost sm" aria-expanded={logOn} onClick={() => setLogOn((o) => !o)}>{logOn ? 'Ẩn diễn biến' : 'Xem diễn biến'}</button>
          {logOn && <BattleLog log={res.log} foe={res.foe} />}
        </div>
      )}
      {top ? <div className="empty">Đã đứng trên đỉnh tháp.</div> : (
        <div className={`twFoe${foe.boss ? ' boss' : ''}`} style={{ '--el': C.EL[foe.el[0]]?.color } as CSSProperties}>
          <div className="twPic"><Img src={C.monsterArt(foe.sp, foe.boss)} className="fill" fb={<span>✦</span>} /></div>
          <div className="twHead"><small>Tầng {floor}{foe.boss ? ' · Trấn Tháp' : ''}</small><b>{foe.name}</b><span>Lv{foe.level}</span><div className="chips">{foe.el.map((e) => <ElChip key={e} el={e} />)}</div></div>
          <div className="twStats" aria-label="So chỉ số: ngươi bên trái, địch bên phải">
            <div className="twLine head"><small>Ngươi</small><small /><small>Địch</small></div>
            {line('Sinh lực', S.maxHp, foe.stats[0])}
            {line('Công', S.atk, foe.stats[2])}
            {line('Thủ', S.def, foe.stats[3])}
            {line('Tốc', S.spd, foe.stats[4])}
          </div>
          <div className="twParty">Cùng ra trận: {party.length ? party.map((b) => b.name).join(', ') : rule.id === 'solo' ? 'chỉ một mình ngươi' : 'chưa có Linh Thú'}</div>
          <div className="twReward">Thưởng: {fmt(rw.stones)} Linh Thạch{rw.goods.length ? ' · Khế Ước Phù, đan' : ''}{rw.item !== undefined ? ` · pháp khí hạng ${C.RARITY[rw.item]}` : ''}</div>
        </div>
      )}
      {err && <div className="eqMsg err" role="alert">{err}</div>}
      <div className="twBtns">
        <button type="button" className="btn big" disabled={busy || !TD.towerOpen(t)} onClick={() => void fight()}>
          {busy ? 'Đang giao chiến…' : !TD.towerOpen(t) ? 'Mai leo tiếp' : `Khiêu chiến tầng ${floor}`}
        </button>
        <div className="twLives" aria-label={`Còn ${t.lives} lượt thua`}>{Array.from({ length: TD.TOWER.lives }, (_, i) => <i key={i} className={i < t.lives ? 'on' : ''} />)}</div>
        <div className="row"><button type="button" className="btn sm" onClick={() => onGear('arts')}><Icon name="bolt" size={15} /> Đổi Thần Thông</button><button type="button" className="btn sm" onClick={() => onGear('pen')}><Icon name="paw" size={15} /> Linh Thú</button></div>
      </div>
    </Window>
  );
}

export function FatesModal({ st, act, onClose }: { st: GS; act: Act; onClose: () => void }) {
  const list = fatesNow(st), done = st.fates && st.fates.day === today(st) ? st.fates.done : [];
  const [busy, setBusy] = useState(0), [err, setErr] = useState('');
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
        <div className={`twResult ${last.win ? 'win' : 'lose'}`} role="status">
          <small>{last.title}</small><b>{last.text}</b>
          {last.got.length > 0 && <div className="chips">{last.got.map((g) => <span key={g} className="chip">{g}</span>)}</div>}
        </div>
      )}
      {err && <div className="eqMsg err" role="alert">{err}</div>}
      {list.map((o) => {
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
      {got && <div className="twResult win" role="status"><b>Đã mở rương</b><div className="chips">{got.map((x) => <span key={x} className="chip">{x}</span>)}</div></div>}
      {err && <div className="eqMsg err" role="alert">{err}</div>}
      <div className="twBtns">
        <button type="button" className="btn big" disabled={busy || !chests} onClick={() => void open()}>{chests > 1 ? `Mở rương (${chests})` : chests ? 'Mở rương' : g.got ? 'Tuần này đã mở' : `Còn ${TD.WEEK_NEED - g.days.length} ngày`}</button>
      </div>
    </Window>
  );
}
