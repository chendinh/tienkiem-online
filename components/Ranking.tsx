'use client';
import { ModalClose } from './ds/ModalClose';
import { useEffect, useState, type CSSProperties } from 'react';
import * as C from '@/lib/content';
import type { Beast, Item, ShowView } from '@/lib/game';
import { rankingGet } from '@/lib/client/api';
import { errText } from '@/lib/strings';
import { BeastArt, ElChip, ItemIcon, Img, fmt, useZoom } from './ui';
import { ElIcon, SlotIcon } from './Icons';
import { Icon } from './ds/Icon';
import { Seg } from './ds/Seg';
import { Logo } from './Logo';
import { LOOK_COLOR, lookOf, variantName } from '@/lib/zoo';
import { LotusLoad } from './LoadingNote';
import { ShowFrame } from './Showcase';
import { PetPic } from './Pets';
import * as PB from '@/lib/pets';

type Board = 'cult' | 'power' | 'quest' | 'mut' | 'tien';
interface Row { rank: number; pid: string; name: string; dao: string; g: 'f' | 'm'; realm: number; sub: number; level: number; power: number; el: string[]; me: boolean; t: number; qd?: number; mu?: number; av?: string }
interface TienRow { rank: number; pid: string; owner: string; dao: string; me: boolean; worn: boolean; it: Item }
interface Profile {
  pid: string; name: string; dao: string; title?: string; g: 'f' | 'm'; avatar?: string; realm: number; sub: number; level: number; linh: string[]; purity: number; pers: number; origin: number;
  stats: Record<string, number>; power: number; equipment: Record<string, Item | null>; party: Beast[]; mutants: Beast[]; beasts: number; species: number; tamedSpecies: number; kills: number; quests?: number;
  rank: { cult: number; power: number }; active: number;
  showcase?: ShowView;
  pet?: { sp: string; lv: number; luc: number; man: number } | null;   // the Linh Sủng that follows, with its own stats at its Level
}
const ago = (t: number) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 2 ? 'đang chơi' : m < 60 ? `${m} phút trước` : m < 1440 ? `${Math.round(m / 60)} giờ trước` : `${Math.round(m / 1440)} ngày trước`; };
const STATS: [string, string, string][] = [['maxHp', 'Sinh Lực', 'hp'], ['atk', 'Công Kích', 'atk'], ['def', 'Phòng Ngự', 'def'], ['spd', 'Thân Pháp', 'spd'], ['crit', 'Bạo Kích %', 'crit'], ['critdmg', 'Bạo Thương %', 'crit'], ['luck', 'May Mắn', 'luck'], ['cult', 'Tu Luyện %', 'cult']];
// The Linh Sủng that follows, as one more cell after the worn items: its painting, name, form and Level, its two stats. Pressing it shows the painting large with its skill.
function RkPet({ pet }: { pet?: Profile['pet'] }) {
  const zoom = useZoom();
  if (!pet) return <div className="rkSlot rkPet"><div className="mold"><i className="eggShape ghost" /></div><span className="rkSlotName">Linh Sủng</span></div>;
  const s = PB.PSP(pet.sp), stage = PB.stageOf(pet.lv), form = PB.STAGES[stage].name;
  const open = () => zoom({ kind: 'prop', src: PB.petArt(pet.sp, stage), name: s.name, text: `${form} · Lv${pet.lv} · Linh Lực ${pet.luc} · Linh Mẫn ${pet.man}%. ${PB.GUARD}: ${PB.guardText(pet.lv)} ${s.skill}: ${PB.skillLine(pet.sp, pet.luc, pet.man)}` });
  return (
    <button type="button" className="rkSlot rkPet zoomable" style={{ '--rc': s.hue } as CSSProperties} onClick={open} title="Bấm để xem ảnh lớn">
      <PetPic sp={pet.sp} stage={stage} size={54} />
      <span className="rkSlotName">{s.name}</span>
      <small style={{ color: s.hue }}>{form} · Lv{pet.lv}</small>
      <small className="rkPetStats">Lực {pet.luc} · Mẫn {pet.man}%</small>
    </button>
  );
}
const elColor = (r: Row) => C.EL[r.el[0]]?.color || 'var(--gold-300)';
// The tag of honour for finishing the daily quest, with how many times it was done.
const QuestTag = ({ n, big }: { n?: number; big?: boolean }) => (n && n > 0 ? <span className={`questTag${big ? ' big' : ''}`} title={`Đã hoàn thành nhiệm vụ ngày ${n} lần`}><Icon name="scroll" size={big ? 15 : 12} /><span className="qtl">Nhiệm vụ ngày </span>×{n}</span> : null);
// The last answer of each board, kept while the window lives: a tab opens at once and is refreshed behind the scenes.
const CACHE: Partial<Record<Board, any>> = {};
const MEDAL = ['', 'Thiên Bảng', 'Địa Bảng', 'Nhân Bảng'];

// Bảng Phong Thần: a stele of the strongest cultivators. The first three stand on a podium, the rest follow in a list,
// and the right-hand page shows the chosen one (stats, worn items, Linh Thú in battle). On a narrow screen the page replaces the list.
export function RankingModal({ onClose }: { onClose: () => void }) {
  const [board, setBoard] = useState<Board>('cult');
  const [data, setData] = useState<{ rows: Row[]; total: number; me: Row | null } | null>(null);
  const [tienData, setTienData] = useState<{ rows: TienRow[]; total: number; owners: number } | null>(null);
  const [pid, setPid] = useState<string | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let alive = true; setErr('');
    const put = (j: any) => { if (board === 'tien') { setTienData(j); setData(null); } else { setData(j); setTienData(null); } };
    const hit = CACHE[board];
    if (hit) put(hit); else { setData(null); setTienData(null); }   // nothing cached: the lotus shows in the list until the server answers
    rankingGet(`board=${board}`).then((j) => {
      if (!alive) return;
      if (!j.ok) { if (!hit) setErr(errText(j.code)); return; }
      CACHE[board] = j; put(j);
      // with room for two panes, open the first page at once
      if (window.matchMedia('(min-width: 900px)').matches) setPid((cur) => cur ?? j.me?.pid ?? j.rows[0]?.pid ?? null);
    }).catch(() => alive && !hit && setErr(errText('E_SERVER')));
    return () => { alive = false; };
  }, [board]);
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);

  // On a narrow screen the profile page replaces the list: choosing another board must bring the list back (two panes keep the page, the first row opens again when the new list arrives).
  const pickBoard = (b: Board) => { setBoard(b); if (!window.matchMedia('(min-width: 900px)').matches) setPid(null); };

  const rows = data?.rows || [];
  const top = rows.slice(0, 3), rest = rows.slice(3);
  const maxPow = Math.max(1, ...rows.map((r) => r.power)), maxLv = Math.max(1, ...rows.map((r) => r.level));
  const maxQd = Math.max(1, ...rows.map((r) => r.qd || 0)), maxMu = Math.max(1, ...rows.map((r) => r.mu || 0));
  const metric = (r: Row) => board === 'power' ? <><Icon name="atk" size={14} /> {fmt(r.power)}</> : board === 'quest' ? <><Icon name="scroll" size={14} /> ×{fmt(r.qd || 0)}</> : board === 'mut' ? <><Icon name="paw" size={14} /> ×{fmt(r.mu || 0)}</> : <><Icon name="rise" size={14} /> Lv{r.level}</>;
  const pct = (r: Row) => Math.max(4, Math.round((board === 'power' ? r.power / maxPow : board === 'quest' ? (r.qd || 0) / maxQd : board === 'mut' ? (r.mu || 0) / maxMu : r.level / maxLv) * 100));
  const who = (r: Row) => r.dao || (r.g === 'f' ? 'Nữ tu' : 'Nam tu');

  const pod = (r: Row | undefined, i: number) => {
    if (!r) return <div key={`e${i}`} className="pod empty" aria-hidden="true" />;
    const k = r.rank <= 3 ? r.rank : 3;
    return (
      <button key={r.pid} type="button" className={`pod r${k} ${r.me ? 'me' : ''} ${pid === r.pid ? 'sel' : ''}`} style={{ '--el': elColor(r) } as CSSProperties} onClick={() => setPid(r.pid)} aria-label={`Hạng ${r.rank}, ${r.name}`}>
        {k === 1 && <span className="podCrown"><Icon name="crown" size={26} /></span>}
        <span className={`podSeal ${r.av ? 'face' : ''}`}>{r.av ? <Img src={`${r.av}?s=face`} className="faceImg" fb={<ElIcon el={r.el[0] || 'Kim'} size={k === 1 ? 32 : 26} />} /> : <ElIcon el={r.el[0] || 'Kim'} size={k === 1 ? 32 : 26} />}</span>
        <b className="podName">{r.name}</b>
        <small className="podDao">{who(r)}{r.me ? ' · ngươi' : ''}</small>
        <span className="podRealm">{C.REALMS[r.realm]} · {C.SUBS[r.sub]}</span>
        <span className="podRow">{board !== 'quest' && <QuestTag n={r.qd} />}<span className="podMetric">{metric(r)}</span></span>
        <span className="podStand"><i>{r.rank}</i><em>{MEDAL[k]}</em></span>
      </button>
    );
  };

  const rowEl = (r: Row) => (
    <button key={r.pid} type="button" className={`rkRow ${r.me ? 'me' : ''} ${pid === r.pid ? 'sel' : ''}`} style={{ '--el': elColor(r), '--pct': `${pct(r)}%` } as CSSProperties} onClick={() => setPid(r.pid)} aria-label={`Hạng ${r.rank}, ${r.name}`}>
      <span className="rkNum">{r.rank}</span>
      <span className={`rkEl ${r.av ? 'face' : ''}`}>{r.av ? <Img src={`${r.av}?s=face`} className="faceImg" fb={<ElIcon el={r.el[0] || 'Kim'} size={18} />} /> : <ElIcon el={r.el[0] || 'Kim'} size={18} />}</span>
      <span className="rkWho"><b>{r.name}</b><small>{who(r)}{r.me ? ' · ngươi' : ''}</small>{board !== 'quest' && <QuestTag n={r.qd} />}</span>
      <span className="rkRealm">{C.REALMS[r.realm]} · {C.SUBS[r.sub]}<small>Lv{r.level}</small></span>
      <span className="rkMetric">{metric(r)}</span>
      <i className="rkBar" aria-hidden="true" />
    </button>
  );

  const tienRow = (r: TienRow) => (
    <button key={`${r.pid}-${r.it.id}`} type="button" className={`rkRow tpRow ${r.me ? 'me' : ''} ${pid === r.pid ? 'sel' : ''}`} style={{ '--rc': C.RCOLOR[r.it.tier] } as CSSProperties} onClick={() => setPid(r.pid)} aria-label={`Hạng ${r.rank}, ${r.it.name}, của ${r.owner}`}>
      <span className="rkNum">{r.rank}</span>
      <span className="tpIcon"><ItemIcon it={r.it} size={44} zoom /></span>
      <span className="rkWho"><b style={{ color: C.RCOLOR[r.it.tier] }}>{r.it.name}</b><small>{C.RARITY[r.it.tier]} · Lv{r.it.level} · {C.SLOT_VI[r.it.slot]}</small><small className="tpOwner"><Icon name="crown" size={11} /> {r.owner}{r.dao ? ` · ${r.dao}` : ''}{r.me ? ' · ngươi' : ''}{r.worn ? ' · đang mặc' : ''}</small></span>
      <span className="rkMetric"><Icon name="atk" size={14} /> {fmt(r.it.power)}</span>
    </button>
  );
  const tRows = tienData?.rows || [];

  return (
    <div className="modal rkModal" onClick={onClose} role="dialog" aria-modal="true" aria-label="Bảng Phong Thần">
      <ModalClose onClose={onClose} />
      <div className={`modalBody rkShell ${pid ? 'viewing' : ''}`} onClick={(e) => e.stopPropagation()}>
        <header className="rkBanner">
          <div className="rkTitle">
            <span className="rkSeal"><Icon name="crown" size={22} /></span>
            <div><h2>Bảng Phong Thần</h2><small>{board === 'tien' ? (tienData ? `${tienData.total} món Tiên Phẩm · ${tienData.owners} chủ nhân` : 'Thiên Đạo đang kiểm kê…') : data ? (board === 'quest' ? `${data.total} tu sĩ đã hoàn thành nhiệm vụ ngày` : board === 'mut' ? `${data.total} tu sĩ nuôi Linh Thú Dị Biến` : `${data.total} tu sĩ đã ghi danh`) : 'Thiên Đạo đang xếp hạng…'}</small></div>
          </div>
          <Seg<Board> label="Bảng" value={board} onChange={pickBoard} options={[
            { v: 'cult' as const, label: <><Icon name="lotus" size={15} /><span>Tu Vi</span></>, title: 'Xếp theo cảnh giới' },
            { v: 'power' as const, label: <><Icon name="atk" size={15} /><span>Chiến Lực</span></>, title: 'Xếp theo sức mạnh chiến đấu' },
            { v: 'quest' as const, label: <><Icon name="scroll" size={15} /><span>Chiến Công</span></>, title: 'Xếp theo số lần hoàn thành nhiệm vụ ngày' },
            { v: 'mut' as const, label: <><Icon name="paw" size={15} /><span>Dị Thú</span></>, title: 'Xếp theo số Linh Thú Dị Biến đang nuôi' },
            { v: 'tien' as const, label: <><Icon name="sparkle" size={15} /><span>Tiên Phẩm</span></>, title: 'Pháp khí hạng Tiên và chủ nhân' },
          ]} />
        </header>

        <div className="rkBody">
          <section className="rkBoard" aria-label="Danh sách">
            {err && <div className="eqMsg err" role="alert">{err}</div>}
            {!(board === 'tien' ? tienData : data) && !err && <LotusLoad label="Thiên Đạo đang xếp hạng…" />}
            {board === 'tien' && tienData && (tRows.length === 0 ? <div className="empty">Chưa có Tiên Phẩm nào xuất thế.</div> : <div className="rkList tpList">{tRows.map(tienRow)}</div>)}
            {board !== 'tien' && data && rows.length === 0 && <div className="empty">{board === 'quest' ? 'Chưa ai hoàn thành nhiệm vụ ngày.' : board === 'mut' ? 'Chưa ai nuôi Linh Thú Dị Biến.' : 'Chưa có ai trên bảng.'}</div>}
            {board !== 'tien' && data && rows.length > 0 && (
              <>
                <div className="rkPodium">{[1, 0, 2].map((i) => pod(top[i], i))}</div>
                {rest.length > 0 && <div className="rkList">{rest.map(rowEl)}</div>}
              </>
            )}
            {board !== 'tien' && data && (
              <div className="rkMe">
                {data.me ? <><span className="rkMeLbl">Hạng của ngươi <b>{data.me.rank}</b> / {data.total}</span>{rowEl(data.me)}</> : <span className="rkMeLbl">{board === 'quest' ? 'Ngươi chưa hoàn thành nhiệm vụ ngày nào, hoặc đang ẩn khỏi bảng.' : board === 'mut' ? 'Ngươi chưa có Linh Thú Dị Biến nào, hoặc đang ẩn khỏi bảng.' : 'Ngươi đang ẩn khỏi bảng. Bật lại trong Cài đặt.'}</span>}
              </div>
            )}
          </section>

          <aside className="rkDetail" aria-label="Chi tiết">
            {pid ? <ProfileView key={pid} pid={pid} focusMut={board === 'mut'} onBack={() => setPid(null)} /> : <div className="rkHintBox"><Icon name="scroll" size={34} /><p>Bấm vào một tu sĩ để xem chỉ số, trang bị và Linh Thú xuất chiến.</p></div>}
          </aside>
        </div>
      </div>
    </div>
  );
}

function ProfileView({ pid, onBack, focusMut = false }: { pid: string; onBack: () => void; focusMut?: boolean }) {
  const zoom = useZoom();
  const [p, setP] = useState<Profile | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let alive = true; setP(null); setErr('');
    rankingGet(`pid=${pid}`).then((j) => { if (!alive) return; if (j.ok) setP(j.profile); else setErr(errText(j.code)); }).catch(() => alive && setErr(errText('E_SERVER')));
    return () => { alive = false; };
  }, [pid]);
  const back = <button type="button" className="btn sm ghost rkBack" onClick={onBack}><Icon name="back" size={15} /> Về bảng</button>;
  if (err) return <>{back}<div className="eqMsg err" role="alert">{err}</div></>;
  if (!p) return <>{back}<div className="empty">Đang xem…</div></>;
  // every Dị Biến beast of this player; on the Dị Thú board it comes first, since that is what was asked for
  const mut = p.mutants || [];
  const mutants = (
    <>
      <h3>Linh Thú Dị Biến ({mut.length})</h3>
      {mut.length === 0 ? <div className="empty">Chưa có Linh Thú Dị Biến.</div> : (
        <div className="rkParty rkMutants">
          {mut.map((b) => (
            <div key={b.id} className="rkBeast mutc">
              <BeastArt b={b} box={96} />
              <b>✦ {b.elite ? 'Tinh Anh ' : ''}{b.name}</b>
              {lookOf(b) && <em className="lookTag" style={{ '--hue': LOOK_COLOR[lookOf(b)!] } as CSSProperties}>{variantName(lookOf(b)!)}</em>}
              <small>Lv{b.level} · {C.PERS[b.pers].n} · <Icon name="atk" size={12} /> {b.power}</small>
              <small>{b.cm} cm · {C.SIZE_CLASS[b.cls]}</small>
            </div>
          ))}
        </div>
      )}
      {mut.length > 0 && (
        <div className="rkVisit">
          <button type="button" className="btn sm" onClick={() => window.location.assign(`/linh-thu-vien?ghe=${p.pid}`)}><Icon name="zoo" size={15} /> Ghé Linh Thú Viên</button>
        </div>
      )}
    </>
  );
  return (
    <div className="rankProfile">
      {back}
      <div className="rkHead">
        <div className="rkPic">{p.avatar ? <Img src={p.avatar} className="fill" fb={<Logo size={48} />} /> : <Logo size={48} />}</div>
        <div className="rkWhoBig">
          <h2>{p.name}</h2>
          {p.dao && <div className="dao">{p.dao}</div>}
          {p.title && <div className="titleChip static">{p.title}</div>}
          <QuestTag n={p.quests} big />
          <div className="realm">{C.REALMS[p.realm]} · {C.SUBS[p.sub]} <small>(Lv{p.level})</small></div>
          <div className="chips">
            {p.linh.map((e) => <ElChip key={e} el={e} />)}<span className="chip">Độ thuần {p.purity}</span><span className="chip">{C.PERS[p.pers].n}</span><span className="chip">{C.ORIGINS[p.origin].n}</span>
          </div>
        </div>
      </div>
      <div className="rkRanks">
        <div><small>Hạng Tu Vi</small><b>{p.rank.cult || '–'}</b></div>
        <div><small>Hạng Chiến Lực</small><b>{p.rank.power || '–'}</b></div>
        <div><small>Chiến Lực</small><b><Icon name="atk" size={15} /> {fmt(p.power)}</b></div>
      </div>

      {p.showcase && <><h3>Trưng Bày</h3><ShowFrame show={p.showcase} /></>}

      {focusMut && mutants}

      <h3>Chỉ số</h3>
      <div className="rkStats">{STATS.map(([k, label, icon]) => <div key={k} className="rkStat"><Icon name={icon} size={16} /><span>{label}</span><b>{fmt(p.stats[k])}</b></div>)}</div>

      <h3>Trang bị đang mặc</h3>
      <div className="rkSlots">
        {C.SLOTS.map((s) => {
          const it = p.equipment[s];
          return (
            <div key={s} className="rkSlot" style={it ? { '--rc': C.RCOLOR[it.tier] } as CSSProperties : undefined}>
              {it ? <ItemIcon it={it} size={54} zoom /> : <div className="mold"><b><SlotIcon slot={s} size={24} /></b></div>}
              <span className="rkSlotName">{it ? it.name : C.SLOT_VI[s]}</span>
              {it && <small style={{ color: C.RCOLOR[it.tier] }}>{C.RARITY[it.tier]} · Lv{it.level}</small>}
            </div>
          );
        })}
        <RkPet pet={p.pet} />
      </div>

      <h3>Linh Thú xuất chiến</h3>
      {p.party.length === 0 ? <div className="empty">Chưa có Linh Thú.</div> : (
        <div className="rkParty">
          {p.party.map((b) => (
            <div key={b.id} className={`rkBeast ${b.mut ? 'mutc' : ''}`}>
              <BeastArt b={b} box={96} />
              <b>{b.mut ? '✦ ' : ''}{b.elite ? 'Tinh Anh ' : ''}{b.name}</b>
              <small>Lv{b.level} · {C.PERS[b.pers].n} · <Icon name="atk" size={12} /> {b.power}</small>
              <small>{b.cm} cm · {C.SIZE_CLASS[b.cls]}</small>
            </div>
          ))}
        </div>
      )}
      {!focusMut && mut.length > 0 && mutants}
      <div className="hint">Đã thu phục {fmt(p.beasts)} Linh Thú ({p.tamedSpecies} loài), từng gặp {p.species}/{C.SPECIES.length} loài, hạ {fmt(p.kills)} đối thủ. Hoạt động: {ago(p.active)}.</div>
    </div>
  );
}
