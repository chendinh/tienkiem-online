'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import * as C from '@/lib/content';
import * as TD from '@/lib/today';
import * as D from '@/lib/daily';
import * as PB from '@/lib/pets';
import { SP, elemMult, levelOf, pstats, towerParty, type Beast } from '@/lib/game';
import { stackInfo } from '@/lib/goods';
import { fxOf, fxColor } from '@/lib/skillfx';
import type { GS } from '@/lib/client/types';
import { Icon } from './ds/Icon';
import { InfoTip } from './ds/InfoTip';
import { ModalClose } from './ds/ModalClose';
import { ElIcon } from './Icons';
import { HELP } from './Help';
import { parseLog } from './Battle';
import { Img, fmt } from './ui';
import { PetPic } from './Pets';
import { useFx } from './fx/FxProvider';
import { playSkill, warmFx } from './fx/SkillFx';
import type { Act } from './Panels';

// Tháp Thử Luyện (lib/today.ts): one window, three faces in turn.
//   face to face  the two sides, how their numbers compare, who comes along
//   the clash     about 1,3 seconds: your hardest blow, theirs, the verdict (the result is already decided by the server)
//   the result    what it came to at a glance; the rounds are a short table that opens line by line (one scroll, never a box that scrolls inside the box)
interface Result { floor: number; outcome: 'win' | 'lose' | 'draw'; log: string[]; foe: string; got: string[] }
type Line = { r: number; w: 'p' | 'b' | 'm' | 'q' | 'u'; sp?: string; mu?: number; f?: string; a?: number; ts?: 'p' | 'm'; n: string; k?: string; e?: string; d: number; c: number; x: number; h?: number; hm?: number };
interface Fought { res: Result; foe: TD.TowerFoe }

const onFoe = (a: Line) => (a.ts ? a.ts === 'm' : a.w !== 'm' && a.w !== 'q');

// the fight read from its log: Sinh Lực at the end, who dealt what, each round
function digest(log: string[]) {
  const parsed = parseLog(log);
  const open = parsed.find((l) => l.kind === 'open') as { kind: 'open'; o: { fh: number; ph: number; pm: number } } | undefined;
  const acts = parsed.flatMap((l) => (l.kind === 'act' ? [l.a as Line] : []));
  let you = open?.o.ph ?? 1, foe = open?.o.fh ?? 1, healed = 0, taken = 0;
  const by = new Map<string, number>(), rounds: { r: number; dealt: number; taken: number; crit: boolean; you: number; foe: number; acts: Line[] }[] = [];
  for (const a of acts) {
    let row = rounds[rounds.length - 1];
    if (!row || row.r !== a.r) rounds.push((row = { r: a.r, dealt: 0, taken: 0, crit: false, you, foe, acts: [] }));
    row.acts.push(a);
    if (a.h !== undefined) { if (onFoe(a)) foe = a.h; else you = a.h; }
    if (a.f === 'heal' && a.w !== 'm') healed += a.a || 0;
    if (a.w === 'm') { if (!a.f) { row.taken += a.d; taken += a.d; } }
    else if (a.w !== 'q' && !a.f) { row.dealt += a.d; by.set(a.n, (by.get(a.n) || 0) + a.d); if (a.c) row.crit = true; }
    row.you = you; row.foe = foe;
  }
  const hardest = (mine: boolean) => acts.filter((a) => !a.f && a.d > 0 && (mine ? a.w === 'p' || a.w === 'b' : a.w === 'm')).sort((x, y) => y.d - x.d)[0];
  // two creatures of one name share a row: say how many they are (the most times that name acted in one round)
  const many = (n: string) => Math.max(1, ...rounds.map((row) => row.acts.filter((a) => a.w === 'b' && a.n === n).length));
  return { youMax: open?.o.pm ?? 1, youStart: open?.o.ph ?? 1, foeMax: open?.o.fh ?? 1, you: Math.max(0, you), foe: Math.max(0, foe), healed, taken, by: [...by.entries()].sort((a, b) => b[1] - a[1]).map(([n, v]) => [many(n) > 1 ? `${n} ×${many(n)}` : n, v] as const), rounds, best: hardest(true), worst: hardest(false) };
}

const pct = (a: number, b: number) => Math.max(0, Math.min(100, (a / Math.max(1, b)) * 100));

// ---------- the clash: the journey's stage, cut down to the two blows that mattered
function Clash({ fought, waiting, hero, heroEl, onDone }: { fought: Fought | null; waiting: TD.TowerFoe; hero: string; heroEl: string; onDone: () => void }) {
  const fx = useFx();
  const stage = useRef<HTMLDivElement>(null), you = useRef<HTMLDivElement>(null), foeRef = useRef<HTMLDivElement>(null), layer = useRef<HTMLDivElement>(null);
  const info = useMemo(() => (fought ? digest(fought.res.log) : null), [fought]);
  const [bar, setBar] = useState({ you: 100, foe: 100 });
  const [skill, setSkill] = useState<{ t: string; foe: boolean } | null>(null);
  const [pal, setPal] = useState<Line | null>(null);
  const [verdict, setVerdict] = useState('');
  const done = useRef(onDone); done.current = onDone;
  useEffect(() => {
    if (!fought || !info) return;
    if (fx.level === 'off') { done.current(); return; }
    let dead = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, fn: () => void) => timers.push(setTimeout(() => { if (!dead) fn(); }, ms));
    const low = fx.level === 'low';
    const blow = (a: Line | undefined, fromFoe: boolean) => {
      const from = fromFoe ? foeRef.current : you.current, to = fromFoe ? you.current : foeRef.current, lay = layer.current;
      setBar((b) => (fromFoe ? { ...b, you: pct(info.you, info.youMax) } : { ...b, foe: pct(info.foe, info.foeMax) }));
      if (!a || !from || !to || !lay) return;
      setSkill({ t: `${a.w === 'b' ? `${a.n} · ` : ''}«${a.k || 'Đòn đánh'}»`, foe: fromFoe });
      if (!fromFoe) setPal(a.w === 'b' ? a : null);
      const lr = lay.getBoundingClientRect(), at = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2 - lr.left, y: r.top + r.height / 2 - lr.top }; };
      const color = fxColor(a.e, a.f);
      playSkill({ layer: lay, fx: fxOf(a.k, a.f, a.e), color, from: at(from), to: at(to), k: 0.5, level: low ? 'low' : fx.level === 'high' ? 'high' : 'mid', crit: !!a.c });
      from.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${fromFoe ? -34 : 34}px) scale(1.08)`, offset: 0.35 }, { transform: 'translateX(0)' }], { duration: 380, easing: 'ease-out' });
      after(190, () => {
        to.animate([{ transform: 'translateX(0)', filter: 'brightness(2.4)' }, { transform: `translateX(${fromFoe ? -14 : 14}px)`, offset: 0.35 }, { transform: 'translateX(0)', filter: 'brightness(1)' }], { duration: 340, easing: 'ease-out' });
        if (!low) stage.current?.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-5px,2px)' }, { transform: 'translate(4px,-2px)' }, { transform: 'translate(0,0)' }], { duration: 240 });
        const el = document.createElement('span'), p = at(to);
        el.className = `stNum ${fromFoe ? 'you' : 'foe'}${a.c ? ' crit' : ''}`;
        el.style.setProperty('--el', color); el.style.left = `${p.x}px`; el.style.top = `${p.y - 20}px`;
        el.textContent = `−${a.d.toLocaleString('vi-VN')}`;
        lay.appendChild(el);
        el.animate([{ opacity: 0, transform: 'translate(-50%, 8px) scale(0.6)' }, { opacity: 1, transform: 'translate(-50%, -14px) scale(1.2)', offset: 0.2 }, { opacity: 1, transform: 'translate(-50%, -30px)', offset: 0.75 }, { opacity: 0, transform: 'translate(-50%, -40px)' }], { duration: 800, easing: 'ease-out' }).onfinish = () => el.remove();
      });
    };
    const need = [info.best, info.worst].filter((a): a is Line => !!a).map((a) => warmFx(fxOf(a.k, a.f, a.e), fxColor(a.e, a.f)));
    Promise.race([Promise.all(need), new Promise((r) => setTimeout(r, 350))]).then(() => {
      if (dead) return;
      blow(info.best, false);
      after(420, () => blow(info.worst, true));
      after(880, () => { setSkill(null); setBar({ you: pct(info.you, info.youMax), foe: pct(info.foe, info.foeMax) }); setVerdict(fought.res.outcome); });
      after(1550, () => done.current());
    });
    return () => { dead = true; timers.forEach(clearTimeout); };
  }, [fought]);   // eslint-disable-line react-hooks/exhaustive-deps
  const foe = fought?.foe || waiting;
  return (
    <div className="stage twStage" ref={stage} role="img" aria-label="Đang giao chiến">
      <div className="stSky" style={{ backgroundImage: `linear-gradient(180deg, rgb(4 10 16 / 0.05), rgb(4 10 16 / 0.55)), url(${C.arenaArt(C.ARENAS[foe.floor % C.ARENAS.length].id)})` }} /><div className="stGround" />
      {skill && <div className={`stSkill ${skill.foe ? 'foe' : ''}`}><Icon name="atk" size={14} /><span>{skill.t}</span></div>}
      <div className="stSide you">
        <div className="stBar you"><i className="lag" style={{ width: `${bar.you}%` }} /><i className="cur" style={{ width: `${bar.you}%` }} /></div>
        <div ref={you} className={`stFig ${verdict && verdict !== 'win' ? 'down' : ''}`} style={{ '--el': C.EL[heroEl]?.color } as CSSProperties}>
          {pal ? <Img src={C.monsterArt(pal.sp!, !!pal.mu, true)} fb={<ElIcon el={SP(pal.sp!).el[0]} size={40} />} /> : <Img src={hero} fb={<ElIcon el={heroEl} size={40} />} />}
        </div>
        <small>{pal ? pal.n : 'Ngươi'}</small>
      </div>
      <div className="stSide foe">
        <div className="stBar foe"><i className="lag" style={{ width: `${bar.foe}%` }} /><i className="cur" style={{ width: `${bar.foe}%` }} /></div>
        <div ref={foeRef} className={`stFig foe ${verdict === 'win' ? 'down' : ''}`} style={{ '--el': C.EL[foe.el[0]]?.color } as CSSProperties}>
          <Img src={C.monsterArt(foe.sp, foe.boss, true)} fb={<ElIcon el={foe.el[0]} size={40} />} />
        </div>
        <small>{foe.name}</small>
      </div>
      <div ref={layer} className="stFxLayer" aria-hidden="true" />
      {!fought && <div className="twWait">Khiêu chiến…</div>}
      {verdict && <div className={`stVerdict ${verdict === 'win' ? 'win' : 'lose'}`}>{verdict === 'win' ? 'Đại thắng' : verdict === 'lose' ? 'Thua trận' : 'Hết hiệp'}</div>}
    </div>
  );
}

// ---------- the result at a glance
function Outcome({ fought }: { fought: Fought }) {
  const { res } = fought, d = useMemo(() => digest(res.log), [res]);
  const [all, setAll] = useState(false), [open, setOpen] = useState(0);
  const win = res.outcome === 'win';
  const life = (label: string, now: number, max: number, cls: 'you' | 'foe') => (
    <div className="twLife"><span>{label}</span><div className={`twBar ${cls}`}><i style={{ width: `${pct(now, max)}%` }} /></div><b>{Math.round(pct(now, max))}%</b></div>
  );
  return (
    <div className="twOut" role="status">
      <div className={`twBanner ${win ? 'win' : 'lose'}`}>
        <strong>{win ? 'Đại thắng' : res.outcome === 'lose' ? 'Thua trận' : 'Hết hiệp'}</strong>
        <span>Tầng {res.floor} · {d.rounds.length} hiệp</span>
        {res.got.length > 0 && <div className="twGot">{res.got.map((g) => <em key={g}>{g}</em>)}</div>}
      </div>
      <div className="twBlock">
        {life('Ngươi', d.you, d.youMax, 'you')}
        {life(res.foe, d.foe, d.foeMax, 'foe')}
      </div>
      <div className="twBlock">
        <h3>Sát thương gây ra</h3>
        {d.by.map(([n, v]) => <div key={n} className="twShare"><span>{n}</span><div className="twBar you"><i style={{ width: `${pct(v, d.by[0][1])}%` }} /></div><b>{fmt(v)}</b></div>)}
        <div className="twFacts">
          {d.best && <span><small>Đòn mạnh nhất</small><b className="up">{fmt(d.best.d)}</b><em>{d.best.n} «{d.best.k || 'Đòn đánh'}»</em></span>}
          <span><small>Nhận vào</small><b className="down">{fmt(d.taken)}</b><em>{d.worst ? `nặng nhất ${fmt(d.worst.d)}` : 'không trúng đòn nào'}</em></span>
          {d.healed > 0 && <span><small>Hồi lại</small><b>{fmt(d.healed)}</b><em>Sinh Lực</em></span>}
        </div>
      </div>
      <button type="button" className="twMore" aria-expanded={all} onClick={() => setAll((o) => !o)}>{all ? 'Ẩn từng hiệp' : 'Xem từng hiệp'}<Icon name={all ? 'close' : 'down'} size={14} /></button>
      {all && (
        <ol className="twRounds">
          <li className="head"><span>Hiệp</span><span>Gây</span><span>Nhận</span><span>Địch còn</span></li>
          {d.rounds.map((r) => (
            <li key={r.r}>
              <button type="button" aria-expanded={open === r.r} onClick={() => setOpen(open === r.r ? 0 : r.r)}>
                <span>{r.r}</span>
                <span className="up">{r.dealt ? fmt(r.dealt) : '–'}{r.crit && <i title="Có bạo kích">✦</i>}</span>
                <span className="down">{r.taken ? fmt(r.taken) : '–'}</span>
                <span className="twBar foe"><i style={{ width: `${pct(r.foe, d.foeMax)}%` }} /></span>
              </button>
              {open === r.r && (
                <ul>
                  {r.acts.map((a, i) => (
                    <li key={i} className={a.w === 'm' ? 'foe' : ''}>
                      <span><b>{a.n}</b> {a.f === 'skip' ? 'mất lượt' : `«${a.k || 'Đòn đánh'}»`}</span>
                      {a.x > 1 && <em className="up">khắc</em>}{a.x < 1 && <em className="down">bị chế</em>}{!!a.c && <em className="crit">bạo</em>}
                      <strong>{a.f ? (a.f === 'heal' ? `+${fmt(a.a || 0)}` : 'trợ chiêu') : `−${fmt(a.d)}`}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ---------- face to face
function Duel({ icon, label, you, them }: { icon: 'hp' | 'atk' | 'def' | 'spd'; label: string; you: number; them: number }) {
  const share = pct(you, you + them);
  return (
    <div className="twDuel" aria-label={`${label}: ngươi ${you}, địch ${them}`}>
      <b className={you >= them ? 'lead' : ''}>{fmt(you)}</b>
      <div className="twTug">
        <span><Icon name={icon} size={12} />{label}</span>
        <div><i className="you" style={{ width: `${share}%` }} /><i className="foe" style={{ width: `${100 - share}%` }} /></div>
      </div>
      <b className={them > you ? 'lead foe' : ''}>{fmt(them)}</b>
    </div>
  );
}

// Picking who goes up: the whole pen, strongest first, each marked when its element beats the foe's or is beaten by it.
function TeamPick({ st, act, foe, chosen, onClose }: { st: GS; act: Act; foe: TD.TowerFoe; chosen: Beast[]; onClose: () => void }) {
  const [ids, setIds] = useState<number[]>(() => chosen.map((b) => b.id));
  const [err, setErr] = useState('');
  const max = st.caps.party;
  const list = useMemo(() => (st.beasts as Beast[]).slice().sort((a, b) => b.power - a.power), [st.beasts]);
  const toggle = (id: number) => setIds((v) => (v.includes(id) ? v.filter((x) => x !== id) : v.length < max ? [...v, id] : [...v.slice(1), id]));
  const save = async (next: number[]) => { const r = await act('towerTeam', { ids: next }); if (r.ok) onClose(); else setErr(r.msg); };
  return (
    <div className="twPick" role="group" aria-label="Chọn Linh Thú ra trận">
      <header>
        <b>Chọn {max} Linh Thú <small>{ids.length}/{max}</small></b>
        <span>Địch hệ {foe.el.map((e) => <ElIcon key={e} el={e} size={15} />)}</span>
      </header>
      <div className="twPickList">
        {list.map((b) => {
          const el = SP(b.sp).el[0], x = elemMult(el, foe.el), on = ids.includes(b.id);
          return (
            <button key={b.id} type="button" className={`twAlly${b.mut ? ' mut' : ''}${on ? ' on' : ''}`} aria-pressed={on} style={{ '--el': C.EL[el]?.color } as CSSProperties} onClick={() => toggle(b.id)}>
              <span className="twArt"><Img src={C.monsterArt(b.sp, b.mut, true)} fb={<ElIcon el={el} size={30} />} /></span>
              <b>{b.name}</b>
              <small><ElIcon el={el} size={11} /> {fmt(b.power)}</small>
              {x > 1 && <em className="good">Khắc</em>}{x < 1 && <em className="bad">Bị chế</em>}
              {on && <i><Icon name="check" size={13} /></i>}
            </button>
          );
        })}
        {!list.length && <p>Chuồng chưa có Linh Thú.</p>}
      </div>
      {err && <div className="eqMsg err" role="alert">{err}</div>}
      <footer className="twFoot">
        <button type="button" className="btn sm ghost" onClick={() => void save([])}>Mạnh nhất</button>
        <button type="button" className="btn hot" onClick={() => void save(ids)}>Xong</button>
      </footer>
    </div>
  );
}

export function TowerModal({ st, act, onClose, onGear }: { st: GS; act: Act; onClose: () => void; onGear: (w: 'arts' | 'pen') => void }) {
  const day = D.dayKey(st.now), t = TD.towerOn(st.tower, day, levelOf(st.player)), rule = TD.ruleOfDay(day), top = t.best >= TD.TOWER.floors;
  const floor = Math.min(t.best + 1, TD.TOWER.floors), foe = TD.towerFoe(floor), rw = TD.towerReward(floor);
  const [face, setFace] = useState<'ready' | 'clash' | 'result'>('ready');
  const [fought, setFought] = useState<Fought | null>(null);
  const [err, setErr] = useState('');
  const [facing, setFacing] = useState<TD.TowerFoe | null>(null);
  const body = useRef<HTMLDivElement>(null);

  const p = st.player, S = pstats(st), hero = p.avatar?.url ? `${p.avatar.url}` : C.introArt(p.look.g), heroEl = (st.eq.Weapon && st.eq.Weapon.el) || p.linh[0];
  const alone = rule.id === 'solo';
  const party: Beast[] = alone ? [] : towerParty(st as never);
  const [picking, setPicking] = useState(false);
  useEffect(() => { body.current?.scrollTo({ top: 0 }); }, [face, picking]);
  const pet = !alone && rule.id !== 'noheal' ? st.pets?.list.find((x) => x.id === st.pets?.on) : undefined;
  const fight = async () => {
    const before = foe;   // the state moves to the next floor the moment the server answers
    setErr(''); setFought(null); setFacing(before); setFace('clash');
    const r = await act('tower');
    if (!r.ok) { setErr(r.msg); setFace('ready'); return; }
    setFought({ res: r.data as Result, foe: before });
  };
  const can = TD.towerOpen(t);
  return (
    <div className="modal towerModal" onClick={onClose} role="dialog" aria-modal="true" aria-label="Tháp Thử Luyện">
      <ModalClose onClose={onClose} label="Đóng Tháp" />
      <div className="modalBody towerWin" ref={body} onClick={(e) => e.stopPropagation()}>
        {picking ? <TeamPick st={st} act={act} foe={foe} chosen={party} onClose={() => setPicking(false)} /> : (<>
        <header className="twTop">
          <div>
            <h2>Thử Luyện Tháp</h2>
            <small>Cao nhất tầng {t.best} · hôm nay {t.climbed}/{TD.TOWER.perDay}</small>
          </div>
          <InfoTip {...HELP.tower()} />
        </header>
        <div className="twRule"><b>{rule.name}</b><span>{rule.text}</span></div>

        {face === 'clash' && facing && <Clash fought={fought} waiting={facing} hero={`${hero}${p.avatar?.url ? '?s=face' : ''}`} heroEl={heroEl} onDone={() => setFace('result')} />}
        {face === 'result' && fought && <Outcome fought={fought} />}
        {face === 'ready' && (top ? <div className="empty">Đã đứng trên đỉnh tháp.</div> : (
          <>
            <div className={`twVs${foe.boss ? ' boss' : ''}`}>
              <figure style={{ '--el': C.EL[heroEl]?.color } as CSSProperties}>
                <Img src={hero} className="fill" fb={<ElIcon el={heroEl} size={44} />} />
                <figcaption><b>{p.name}</b><small>Lv{levelOf(p)}</small><span>{p.linh.map((e) => <ElIcon key={e} el={e} size={15} />)}</span></figcaption>
              </figure>
              <div className="twMid"><small>Tầng</small><strong>{floor}</strong>{foe.boss && <em>Trấn Tháp</em>}</div>
              <figure style={{ '--el': C.EL[foe.el[0]]?.color } as CSSProperties}>
                <Img src={C.monsterArt(foe.sp, foe.boss)} className="fill" fb={<ElIcon el={foe.el[0]} size={44} />} />
                <figcaption><b>{foe.name}</b><small>Lv{foe.level}</small><span>{foe.el.map((e) => <ElIcon key={e} el={e} size={15} />)}</span></figcaption>
              </figure>
            </div>
            <div className="twDuels">
              <Duel icon="hp" label="Sinh lực" you={S.maxHp} them={foe.stats[0]} />
              <Duel icon="atk" label="Công" you={S.atk} them={foe.stats[2]} />
              <Duel icon="def" label="Thủ" you={S.def} them={foe.stats[3]} />
              <Duel icon="spd" label="Tốc" you={S.spd} them={foe.stats[4]} />
            </div>
            <div className="twTeam">
              {alone ? <p>Hôm nay chỉ một mình ngươi lên đài.</p> : (
                <>
                  {party.map((b) => (
                    <button key={b.id} type="button" className={`twAlly${b.mut ? ' mut' : ''}`} style={{ '--el': C.EL[SP(b.sp).el[0]]?.color } as CSSProperties} onClick={() => setPicking(true)} aria-label={`Đổi Linh Thú, đang chọn ${b.name}`}>
                      <span className="twArt"><Img src={C.monsterArt(b.sp, b.mut, true)} fb={<ElIcon el={SP(b.sp).el[0]} size={30} />} /></span>
                      <b>{b.name}</b>
                      <small><ElIcon el={SP(b.sp).el[0]} size={11} /> {fmt(b.power)}</small>
                    </button>
                  ))}
                  {Array.from({ length: Math.max(0, st.caps.party - party.length) }, (_, i) => <button key={`e${i}`} type="button" className="twAlly none" onClick={() => setPicking(true)}><Icon name="paw" size={22} /><small>Trống</small></button>)}
                  {pet && <div className="twAlly pet" style={{ '--el': PB.PSP(pet.sp).hue } as CSSProperties}><span className="twArt"><PetPic sp={pet.sp} stage={PB.stageOf(pet.lv)} /></span><b>{PB.PSP(pet.sp).name}</b><small>Linh Sủng</small></div>}
                </>
              )}
            </div>
            {!alone && st.beasts.length > st.caps.party && <button type="button" className="twSwap" onClick={() => setPicking(true)}><Icon name="paw" size={15} /> Đổi Linh Thú ra trận</button>}
            <div className="twPrize">
              <small>Thưởng</small>
              <span><Icon name="stone" size={14} /> {fmt(rw.stones)}</span>
              {rw.goods.map((g) => <span key={g.key}>{stackInfo(g.key)?.name} ×{g.qty}</span>)}
              {rw.item !== undefined && <span style={{ color: C.RCOLOR[rw.item] }}>Pháp khí hạng {C.RARITY[rw.item]}</span>}
            </div>
          </>
        ))}

        {err && <div className="eqMsg err" role="alert">{err}</div>}
        {face !== 'clash' && (
          <footer className="twFoot">
            <div className="twGear">
              <button type="button" className="btn sm" onClick={() => onGear('arts')}><Icon name="bolt" size={15} /> Thần Thông</button>
              <div className="twLives" aria-label={`Còn ${t.lives} lượt thua`}>{Array.from({ length: TD.TOWER.lives }, (_, i) => <i key={i} className={i < t.lives ? 'on' : ''} />)}</div>
              <button type="button" className="btn sm" disabled={alone || !st.beasts.length} onClick={() => { setFace('ready'); setPicking(true); }}><Icon name="paw" size={15} /> Chọn thú</button>
            </div>
            {face === 'result'
              ? <button type="button" className="btn big" onClick={() => setFace('ready')}>{!can ? 'Hết lượt hôm nay' : fought?.res.outcome === 'win' ? `Lên tầng ${floor}` : 'Chuẩn bị đánh lại'}</button>
              : <button type="button" className="btn big" disabled={!can} onClick={() => void fight()}>{can ? `Khiêu chiến tầng ${floor}` : 'Mai leo tiếp'}</button>}
          </footer>
        )}
        </>)}
      </div>
    </div>
  );
}
