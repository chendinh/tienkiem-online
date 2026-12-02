'use client';
import { ModalClose, XSeal } from './ds/ModalClose';
import { HELP } from './Help';
import { InfoTip } from './ds/InfoTip';
import { Toast, toast, askConfirm } from './ds/Dialog';
import { addPasskey, passkeySupported, PASSKEY_UNSUPPORTED } from '@/lib/client/passkey';
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import * as C from '@/lib/content';
import * as D from '@/lib/daily';
import * as A from '@/lib/arts';
import { type FeedEntry, pstats, levelOf, threshold, outfitTier, auraElement, atBottleneck, SP } from '@/lib/game';
import * as PB from '@/lib/pets';
import type { GS } from '@/lib/client/types';
import { authMe, authPost, gameGet, gameAct, fightLogGet, watchNet, type AuthUser } from '@/lib/client/api';
import { errText } from '@/lib/strings';
import { makeLogCache } from '@/lib/feedlogs';
import { BALANCE } from '@/lib/balance';
import { AuthScreen, LinkEmailModal } from './Auth';
import { RankingModal } from './Ranking';
import { NightMarketModal } from './NightMarket';
import { MARKET_ON, TOWER_ON } from '@/lib/features';
import { JobsScreen, jobsInUrl, jobsReady } from './Jobs';
import { RaidScreen, raidInUrl } from './Raid';
import { raidArt, bossOfDay, raidDay, raidLive } from '@/lib/raid';
import { DailyModal } from './Daily';
import { MarketModal, AlchemyModal, Window, DaoModal, TitleModal, PurityModal, SettingsModal, OddsModal, ReportModal, ZoneModal, BreakModal, DecisionBar, PenPanel, type Act, type ActRes } from './Panels';
import { avatarBaseSpec, poseSpec, outfitSpec, equipSig, PLAIN_SIG, ART_V, OWN_BASE_V } from '@/lib/avatarSpec';
import { guestLook } from '@/lib/look';
import { useGenImage } from '@/lib/useGenImage';
import { Welcome, StarterBar, HintCard, GuideModal, Graduate, pickHint, ALL_HINTS } from './Onboarding';
import { Coach } from './Coach';
import { TodayStrip, FatesModal, WeekModal } from './Today';
import { TowerModal } from './Tower';
import { STARTER_IDS } from '@/lib/starter';
import lore from '@/content/lore.json';
import { Img, GenImg, ItemCard, BeastArt, LookTag, SizeMeter, Bar, ElChip, GenCtx, ZoomProvider, useZoom, fmt } from './ui';
import { ArtsPanel } from './Arts';
import { EquipPanel, ItemPopup, useEquip, type Eqx } from './Equip';
import { PetPopup, PetAlbum, PetHatch } from './Pets';
import { Logo, Lockup } from './Logo';
import { ElIcon } from './Icons';
import { BattleLog, battleSummary } from './Battle';
import * as G from '@/lib/game';
import { PURE_INTENTS, SERVER_FIRST, decideIsPure } from '@/lib/intents';
import { LoadingNote } from './LoadingNote';
import { BOOT_WAIT_MS, bootPictures, laterPictures, preload, preloadWhenIdle, type PreloadView } from '@/lib/preload';
import { BattleStage } from './BattleStage';
import { Icon } from './ds/Icon';
import { Seg, Tabs } from './ds/Seg';
import { ItemAlbum, MutAlbum } from './Collection';
import { Popover } from './ds/Popover';
import { Atmosphere } from './fx/Atmosphere';
import { QiWidget } from './fx/QiWidget';
import { restLine } from '@/lib/restlines';
import { useFx } from './fx/FxProvider';
import { useCue } from './fx/Cue';
import { useTilt } from './fx/useTilt';
import { MusicOrb } from './audio/MusicOrb';
import { Credits } from './Credits';

// A chip of a fight row: the one its Linh Sủng's skill wrote is drawn in that Linh Sủng's colour.
const FeedChip = ({ e, c }: { e: FeedEntry; c: string }) => {
  const s = e.pet?.k ? PB.PSP(e.pet.sp) : null;
  return s && c.startsWith(s.name) ? <span className="chip petChip" style={{ '--pc': s.hue } as CSSProperties}>{c}</span> : <span className="chip gold">{c}</span>;
};

// One request per Online_Poll_Interval while the page is in view (requirement 4). The server settles every tick that passed, so a slower rhythm loses nothing:
// the rows of the journey come in bigger batches, and the page lets them out one by one over the interval (see `shownTop`) so the journey still moves all the time.
const POLL_MS = BALANCE.onlinePollSec * 1000;
// Nobody touching the screen: the journey is asked for less often (and shows the character resting meanwhile). Any touch goes back to POLL_MS at once.
const IDLE_MS = 45000, IDLE_DEEP_MS = 180000, SLOW_MS = 20000, SLOWER_MS = 30000;
const waitFor = (idleMs: number) => (idleMs >= IDLE_DEEP_MS ? SLOWER_MS : idleMs >= IDLE_MS ? SLOW_MS : POLL_MS);
const DRIP_MAX = 6;   // journey rows waiting to be shown; past this (a long wait, a hidden page) the older ones are shown at once
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// A fight log is up to 56 cards. The journey does not carry it (only the newest fight's, to replay): it is asked for, one row at a time, when the player opens it,
// and built only then. A row is drawn again only when its entry changes (the whole feed is replaced by a new copy at every poll).
function FightLog({ id, log, cut, foe }: { id: number; log?: string[]; cut: boolean; foe: string }) {
  const [open, setOpen] = useState(false), [got, setGot] = useState<string[] | null | undefined>(undefined);   // undefined: not asked yet, null: the server has none any more
  const lines = log || got || undefined;
  useEffect(() => { if (open && !log && cut && got === undefined) { let on = true; fightLogGet(id).then((l) => { if (on) setGot(l); }); return () => { on = false; }; } }, [open, log, cut, got, id]);
  return <details className="flog" onToggle={(ev) => setOpen((ev.currentTarget as HTMLDetailsElement).open)}><summary><span className="flogGo"><Icon name="atk" size={15} /> Xem diễn biến</span>{lines && <small>{battleSummary(lines, foe)}</small>}</summary>{open && (lines ? <BattleLog log={lines} foe={foe} /> : <p className="muted">{got === null ? 'Diễn biến trận này không còn lưu.' : 'Đang tải diễn biến…'}</p>)}</details>;
}
// The character rests while the page waits for the next news. A rest is a row of the journey like any other: it stays where it happened (just under the news that was
// newest at that moment) and later news is added above it, so nothing disappears or jumps. The seconds on the live one are the real time until the next ask.
const MAX_RESTS = 6;
// The line that opens a fight (lib/restlines.ts leadLine) is a row of the journey: it appears when the fight goes on stage and stays just under the fight's own row (which comes when the fight ends).
type Lead = { id: number; line: string };
function FeedList({ feed, resting, left, leads }: { feed: FeedEntry[]; resting: boolean; left: () => number; leads: Lead[] }) {
  const [rests, setRests] = useState<number[]>([]);   // the id of the newest row at the time of each rest (a rest sorts just above it)
  const top = feed[0]?.id ?? 0, last = feed[feed.length - 1]?.id ?? 0;
  useEffect(() => { if (resting && !rests.includes(top)) setRests((r) => [top, ...r.filter((x) => x <= top && x >= last)].slice(0, MAX_RESTS)); }, [resting, top, last, rests]);
  const L = useRef(left); L.current = left;   // the parent makes a new function on every draw: the timer must not restart with it
  const [n, setN] = useState(left);
  const live = resting && rests.includes(top);
  useEffect(() => { if (!live) return; setN(L.current()); const t = setInterval(() => setN(L.current()), 1000); return () => clearInterval(t); }, [live, top]);
  const rows: Array<{ k: number; e?: FeedEntry; rest?: number; lead?: Lead }> = [...feed.map((e) => ({ k: e.id, e })), ...rests.filter((x) => x <= top && x >= last).map((x) => ({ k: x + 0.5, rest: x })), ...leads.filter((l) => l.id >= last).map((l) => ({ k: l.id - 0.5, lead: l }))].sort((x, y) => y.k - x.k);
  return <>{rows.map((r) => r.e ? <FeedRow key={r.e.id} e={r.e} /> : r.lead ? (
    <div key={`l${r.lead.id}`} className="feedRow plain story"><div className="ficon"><Icon name="book" size={19} /></div><div className="fbody"><div>{r.lead.line}</div></div></div>
  ) : (
    <div key={`r${r.rest}`} className={`restCard ${r.rest === top ? '' : 'past'}`} role={r.rest === top ? 'status' : undefined}>
      <Icon name="lotus" size={16} />
      <div><b>Nghỉ chân</b><span>{restLine(r.rest!)}</span></div>
      {r.rest === top && <small>{live ? (n > 0 ? `Lên đường lại sau ${n} giây` : 'Sắp lên đường…') : 'Lên đường…'}</small>}
    </div>
  ))}</>;
}
const FeedRow = memo(FeedRowInner, (a, b) => a.e.id === b.e.id && a.e.text === b.e.text && !!a.e.log === !!b.e.log && !!a.e.logCut === !!b.e.logCut);
function FeedRowInner({ e }: { e: FeedEntry }) {
  if (e.beast) {
    const b = e.beast, sp = SP(b.sp);
    return (
      <div className={`feedRow monster ${e.outcome}`}>
        <BeastArt b={b} box={96} />
        <div className="fbody">
          <div className="fname">
            {b.mut && <em className="mutBadge">✦ Dị Biến</em>}<LookTag b={b} /> {b.name} <small>Lv{b.level}</small>
            <span className={`out ${e.outcome}`}>{e.kind === 'tame' ? (e.outcome === 'win' ? 'Thu phục' : 'Thất bại') : e.outcome === 'win' ? 'Thắng' : e.outcome === 'lose' ? 'Bại' : 'Hòa'}</span>
          </div>
          {e.kind === 'tame' && e.text && <div>{e.text}</div>}
          <div className="chips">
            <ElChip el={sp.el[0]} />
            <span className="chip">{C.PERS[b.pers].n}</span>
            {e.chips?.map((c, i) => <FeedChip key={i} e={e} c={c} />)}
          </div>
          <SizeMeter b={b} />
        </div>
        {/* outside the text column: the button and the chronicle use the whole width of the row, under the picture and the text */}
        {(e.logCut || (e.log && e.log.length > 0)) && <FightLog id={e.id} log={e.log} cut={!!e.logCut} foe={b.name} />}
      </div>
    );
  }
  const icon: Record<string, string> = { story: 'book', level: 'rise', break: 'bolt', event: 'sparkle', resource: 'lotus', book: 'book', item: 'stone', equip: 'robe', system: 'taiji' };
  return (
    <div className={`feedRow plain ${e.kind}`} style={e.item ? ({ '--rail': C.RCOLOR[e.item.tier] } as CSSProperties) : undefined}>
      <div className="ficon"><Icon name={icon[e.kind] || 'sparkle'} size={19} /></div>
      <div className="fbody">
        <div>{e.text}</div>
        {e.item && <ItemCard it={e.item} compact />}
        {e.chips && e.chips.length > 0 && <div className="chips">{e.chips.map((c, i) => <FeedChip key={i} e={e} c={c} />)}</div>}
      </div>
    </div>
  );
}

// A copy the instant actions may edit: everything they touch is copied (the bag, the worn items, the pen, the stocks, the settings, the journey, today's buyers), the rest is shared.
// `pend` (what the engine counts for the report) is not sent to the browser, but the rules still write to it.
const forkState = (st: GS): GS => ({
  ...st, bag: st.bag.map((x) => ({ ...x })), stash: st.stash.map((x) => ({ ...x })), eq: Object.fromEntries(Object.entries(st.eq).map(([k, v]) => [k, v ? { ...v } : v])) as GS['eq'],
  player: { ...st.player }, beasts: [...st.beasts], inv: structuredClone(st.inv), set: structuredClone(st.set), arts: structuredClone(st.arts), orders: st.orders ? structuredClone(st.orders) : st.orders, jobs: st.jobs ? structuredClone(st.jobs) : st.jobs, work: st.work ? structuredClone(st.work) : st.work, expo: st.expo ? structuredClone(st.expo) : st.expo, tames: st.tames && [...st.tames], feed: [...st.feed], pend: {},
} as GS);

function ZoomBridge({ r }: { r: { current: ((z: any) => void) | null } }) { r.current = useZoom(); return null; }

function Intro({ onPick, onCredits }: { onPick: (g?: 'f' | 'm') => void; onCredits: () => void }) {
  return (
    <div className="intro">
      <div className="intro-corner"><MusicOrb onCredits={onCredits} /></div>
      <div className="introBody">
        <Lockup width={540} className="introLockup" />
        <h2>Khai Mở Đạo Đồ</h2>
        <p>Chọn thân phận. Linh Căn, Tính Cách, Xuất Thân và diện mạo chi tiết do Thiên Đạo ngẫu nhiên định đoạt.</p>
        <div className="introPick">
          <button onClick={() => onPick('f')}><Img src={C.introArt('f')} fb="♀" /><span>Nữ tu</span></button>
          <button onClick={() => onPick('m')}><Img src={C.introArt('m')} fb="♂" /><span>Nam tu</span></button>
        </div>
        <button className="btn" onClick={() => onPick()}>Để Thiên Đạo quyết định</button>
        <div className="intro-note">Nhạc nền sẽ vang lên khi bạn chạm vào màn hình. Tắt hoặc chỉnh âm lượng ở nút tròn phía trên bên phải.</div>
      </div>
    </div>
  );
}

// The switch for the button that redraws the character in the worn equipment and the "Trang bị đã đổi" tag (true: both work; false: the button stays in place but disabled, to cut picture costs).
// The base picture and the standing pose are drawn automatically for a new account whatever this is set to.
const OUTFIT_DRAW = true;
const WHY: Record<string, string> = { limited: 'Đã chạm giới hạn ảnh AI (ngân sách hoặc số lượt mỗi giờ).', failed: 'Vẽ không thành. Thử lại sau ít phút.', disabled: 'Ảnh AI đang tắt.' };

// Portrait, for looking at only (the equipment slots live in the Trang bị tab, not on the picture). The base picture (plain robe, empty hands)
// is drawn once per character, then the standing pose (an edit of the base, drawn automatically). After that the picture only changes when
// the player presses the button: the AI redraws the SAME person, in the same pose, wearing what is equipped right now.
function Hero({ st, tier, aura, on, offWhy, save, re, onBio, guest, onLink }: { st: GS; tier: number; aura: string; on: boolean; offWhy: string; save: () => void; re: () => void; onBio: () => void; guest: boolean; onLink: () => void }) {
  const p = st.player, av = p.avatar, zoom = useZoom();
  const heroRef = useRef<HTMLDivElement>(null); useTilt(heroRef);
  const cue = useCue();
  const sig = equipSig(st);
  const [baseTry, setBaseTry] = useState(0);
  const [guide, setGuide] = useState(false);   // a guest pressed the button that needs an account
  const baseV = guest ? 0 : OWN_BASE_V;      // a guest has the base picture of its look; a character with an account draws one of its own
  const [poseTry, setPoseTry] = useState(0);
  const [poseOn, setPoseOn] = useState(false);   // the standing pose is drawn only after the player asks for it (the draw button), never on its own
  const [want, setWant] = useState<{ spec: any; sig: string; n: number } | null>(null);
  const [msg, setMsg] = useState('');
  const breaks = useRef(0);

  const needBase = on && !av?.base;
  // a guest is shown one of the shared guest looks (already drawn, nothing is paid); its own look is drawn once it links an email
  const baseSpec = () => (guest ? avatarBaseSpec({ ...st, player: { ...st.player, look: guestLook(st.player.look) } }, 0) : avatarBaseSpec(st, baseV));
  const base = useGenImage(needBase ? baseSpec() : null, 0, baseTry);
  useEffect(() => {
    if (needBase && base.url) { p.avatar = { base: base.url, url: base.url, sig: PLAIN_SIG, crop: base.crop, art: ART_V }; save(); re(); }
  }, [needBase, base.url]);

  // A character drawn under an older art direction (the base picture decides the style AND the body) is redrawn in three steps:
  // a new base picture, its standing pose, then the outfit made from the pose. The old picture stays on screen until the new one is ready.
  // `n` is a fresh key each time, so the browser never answers with a picture it already has from before.
  const [restyle, setRestyle] = useState<{ n: number; stage: 'base' | 'pose' } | null>(null);

  // The standing pose is drawn automatically right after the base (an edit of it, about 0,07 USD) and replaces the plain picture when that is
  // what is shown. A character from an older art direction does not get one here: it is offered the full redraw below instead.
  const needPose = poseOn && on && !!av?.base && !av.pose && (av.art ?? 0) >= ART_V && !restyle;
  const pose = useGenImage(needPose ? poseSpec(st) : null, 0, poseTry);
  useEffect(() => {
    const a = p.avatar;
    if (!needPose || !pose.url || !a) return;
    p.avatar = { ...a, pose: pose.url, ...(a.sig === PLAIN_SIG ? { url: pose.url, crop: pose.crop } : {}) };
    save(); re();
  }, [needPose, pose.url]);
  const posing = needPose && pose.status === 'pending';

  const out = useGenImage(want ? want.spec : null, 0, want ? want.n : 0);
  useEffect(() => {
    if (!want) return;
    if (out.url) { p.avatar = { ...p.avatar, base: p.avatar?.base || out.url, url: out.url, sig: want.sig, crop: out.crop }; save(); setWant(null); re(); cue.redrawn(); }
    else if (out.status === 'failed' || out.status === 'limited' || out.status === 'disabled') { setMsg(WHY[out.status]); setWant(null); }
  }, [want, out.url, out.status]);

  // "Another version" of the standing pose (the button when nothing visible is worn and the pose is already on screen): a new `v` changes the
  // seed, so the server draws a new picture instead of answering with the cached one. Outfit pictures made from the old pose stay valid.
  const [roll, setRoll] = useState<{ v: number; n: number } | null>(null);
  const rolled = useGenImage(roll ? poseSpec(st, roll.v) : null, 0, roll ? roll.n : 0);
  useEffect(() => {
    if (!roll) return;
    const a = p.avatar;
    if (rolled.url && a) { p.avatar = { ...a, pose: rolled.url, ...(a.sig === PLAIN_SIG ? { url: rolled.url, crop: rolled.crop } : {}) }; save(); setRoll(null); re(); cue.redrawn(); }
    else if (rolled.status === 'failed' || rolled.status === 'limited' || rolled.status === 'disabled') { setMsg(WHY[rolled.status]); setRoll(null); }
  }, [roll, rolled.url, rolled.status]);

  const redo = useGenImage(restyle && restyle.stage === 'base' ? avatarBaseSpec(st, baseV) : null, 0, restyle ? restyle.n : 0);
  const redoPose = useGenImage(restyle && restyle.stage === 'pose' ? poseSpec(st) : null, 0, restyle ? restyle.n : 0);
  useEffect(() => {
    if (!restyle) return;
    const r = restyle.stage === 'base' ? redo : redoPose;
    if (r.url) {
      if (restyle.stage === 'base') {
        // the new base replaces everything (the old pose belonged to the old base); the pose is drawn from it next
        p.avatar = { base: r.url, url: r.url, sig: PLAIN_SIG, crop: r.crop, art: ART_V };
        save(); setRestyle({ n: restyle.n, stage: 'pose' }); re();
      } else {
        p.avatar = { ...p.avatar, pose: r.url, url: r.url, sig: PLAIN_SIG, crop: r.crop, art: ART_V };
        save(); setRestyle(null); re();
        if (C.VISIBLE.some((s) => st.eq[s])) setWant({ spec: outfitSpec(st), sig: equipSig(st), n: Date.now() });
      }
    } else if (r.status === 'failed' || r.status === 'limited' || r.status === 'disabled') { setMsg(WHY[r.status]); setRestyle(null); }
  }, [restyle, redo.url, redo.status, redoPose.url, redoPose.status]);

  // The saved picture can disappear (for example data/gen was wiped): fall back to the standing pose, then the base, or draw the base again.
  // A pose that is gone is cleared so it is drawn again from the base.
  const broken = () => {
    if (!p.avatar || ++breaks.current > 3) return;
    const a = p.avatar;
    if (a.url && a.url !== a.base && a.url !== a.pose && a.pose) p.avatar = { ...a, url: a.pose, sig: PLAIN_SIG };
    else if (a.url && a.url !== a.base) p.avatar = { ...a, ...(a.url === a.pose ? { pose: undefined } : {}), url: a.base, sig: PLAIN_SIG };
    else { p.avatar = undefined; setBaseTry((n) => n + 1); }
    save(); re();
  };

  const hasPic = !!av?.url;
  const changed = hasPic && av!.sig !== sig;
  const drawing = !!want || !!restyle || !!roll || posing;
  const oldArt = hasPic && (av!.art ?? 0) < ART_V;
  // The button is never switched off by a cooldown or by "already matching": whenever the AI is on and nothing is being drawn it draws again
  // (another version of the same picture), so a picture the player does not like can be redrawn at once.
  const canDraw = on && hasPic && !drawing;
  const plainPose = sig === PLAIN_SIG && !!av?.pose;  // nothing visible is worn: the picture is the standing pose itself
  const doRestyle = () => { if (guest) { setGuide(true); return; } if (on && hasPic && !drawing) { setMsg(''); setRestyle({ n: Date.now(), stage: 'base' }); } };
  const redoCost = C.VISIBLE.some((s) => st.eq[s]) ? '0,19' : '0,12';  // base 0,05 + pose 0,07 (+ outfit 0,07)
  const worn = C.VISIBLE.map((s) => st.eq[s]?.name).filter(Boolean).join(', ');
  const anotherV = () => 1 + Math.floor(Math.random() * 999998);
  const draw = () => {
    if (guest) { setGuide(true); return; }
    if (!canDraw) return;
    setMsg('');
    // nothing worn and no pose yet: this press asks for the standing pose (drawn from the base picture; a failed one is tried again)
    if (sig === PLAIN_SIG && !av!.pose) { if (poseOn) setPoseTry((n) => n + 1); else setPoseOn(true); return; }
    if (plainPose) {
      // first press: back to the standing pose (nothing to draw, nothing to pay). When it is already shown: draw the pose again.
      if (av!.url !== av!.pose) { p.avatar = { ...av!, url: av!.pose, sig: PLAIN_SIG }; save(); re(); return; }
      setRoll({ v: anotherV(), n: Date.now() });
      return;
    }
    // the picture shows other equipment: draw what is worn now (a set drawn before is served from the cache); it already matches: another version
    setWant({ spec: changed ? outfitSpec(st) : outfitSpec(st, anotherV()), sig, n: Date.now() });
  };
  const noPose = hasPic && !av!.pose && sig === PLAIN_SIG && (av!.art ?? 0) >= ART_V;   // a new character: the base picture only, the pose waits for the button
  const label = drawing ? 'Đang vẽ…' : noPose ? 'Vẽ tư thế đứng' : changed || !hasPic ? 'Vẽ lại theo trang bị' : 'Vẽ bản khác';
  const tip = !on ? offWhy : noPose ? 'Vẽ tư thế đứng từ ảnh gốc (khoảng 0,07 USD)' : changed && plainPose ? 'Quay về ảnh tư thế đứng (không tốn tiền)' : changed ? `Vẽ nhân vật mặc: ${worn || 'chưa mặc món nào nhìn thấy được'}` : plainPose ? 'Vẽ lại tư thế đứng, ra một bản khác (khoảng 0,07 USD)' : 'Vẽ lại với cùng trang bị, ra một bản khác (khoảng 0,07 USD)';
  const baseWhy = base.status === 'failed' || base.status === 'limited' || base.status === 'disabled' ? WHY[base.status] : '';

  return (
    <>
      <div ref={heroRef} className={`hero tier${tier}`} style={{ '--aura': C.EL[aura].color, '--rc': C.RCOLOR[tier] } as CSSProperties}>
        <div className="halo" />
        {hasPic
          ? <div className="heroZoom zoomable" role="button" tabIndex={0} title="Bấm để xem ảnh lớn" onClick={() => zoom({ kind: 'avatar', src: av!.url!, name: p.name, sub: `${p.dao ? p.dao + ' · ' : ''}${C.REALMS[p.realm]} · ${C.SUBS[p.sub]}`, crop: av!.crop })} onKeyDown={(e) => { if (e.key === 'Enter') zoom({ kind: 'avatar', src: av!.url!, name: p.name, crop: av!.crop }); }}><Img key={av!.url} src={av!.url} className="heroImg genimg" style={av!.crop ? { height: `${100 / (1 - av!.crop)}%`, objectFit: 'cover' } : undefined} fb={<Logo size={64} />} onBad={broken} /></div>
          : <div className="heroPh"><Logo size={72} /><span>{!on ? offWhy : baseWhy || 'AI đang vẽ nhân vật…'}</span>{on && base.status === 'failed' && <button className="btn" onClick={() => setBaseTry((n) => n + 1)}>Thử lại</button>}</div>}
        {drawing && <div className="aiTag busy">{restyle ? (restyle.stage === 'base' ? 'AI đang vẽ lại nhân vật (ảnh gốc mới)…' : 'AI đang vẽ tư thế đứng…') : posing || roll ? 'AI đang vẽ tư thế đứng…' : 'AI đang vẽ theo trang bị…'}</div>}
        {!drawing && !hasPic && on && base.status === 'pending' && <div className="aiTag busy">AI đang vẽ nhân vật…</div>}
        {OUTFIT_DRAW && !drawing && hasPic && <div className={`aiTag ${changed ? 'stale' : ''}`}>{changed ? '✦ Trang bị đã đổi' : '✦ Khớp trang bị'}</div>}
        <div className="sparkle">{tier >= 3 && Array.from({ length: 12 }, (_, i) => <b key={i} style={{ left: `${(i * 37) % 90 + 5}%`, animationDelay: `${(i % 6) * 0.8}s` }} />)}</div>
      </div>
      {msg && <div className="hint warn">{msg}</div>}
      {oldArt && (
        <div className="restyle">
          <span>Nhân vật này được vẽ theo kiểu cũ. Vẽ lại theo kiểu mới nhất (dáng <b>cao thon</b>, da sáng, nữ có <b>hông rõ hơn</b>, <b>tư thế đứng có thần thái</b>), rồi mặc lại đồ đang đeo. Khoảng {redoCost} USD.</span>
          <button className="btn hot" disabled={!on || drawing} title={on ? 'Vẽ ảnh gốc mới, tư thế đứng, rồi tự mặc các món đang đeo' : offWhy} onClick={doRestyle}><Icon name="sparkle" size={16} /> Vẽ lại</button>
        </div>
      )}
      {needPose && (pose.status === 'failed' || pose.status === 'limited') && (
        <div className="restyle">
          <span>{WHY[pose.status]} Chưa vẽ được tư thế đứng, tạm dùng ảnh đứng thẳng.</span>
          <button className="btn" onClick={() => setPoseTry((n) => n + 1)}>Thử lại</button>
        </div>
      )}
      <div className="rerow">
        <span className="aiLock">
          <button className={`btn ${OUTFIT_DRAW && changed && canDraw && !guest ? 'hot' : ''}`} disabled={!OUTFIT_DRAW || guest || !canDraw} onClick={draw} title={guest ? 'Mở sau khi liên kết email' : OUTFIT_DRAW ? tip : 'Tạm khóa'}><Icon name="brush" size={16} /> {guest ? 'Vẽ theo trang bị' : label}</button>
          {guest && <button type="button" className="aiLockInfo" aria-label="Vì sao chưa dùng được" onClick={() => setGuide(true)}><Icon name="info" size={14} /></button>}
        </span>
        <button className="btn" onClick={onBio}><Icon name="book" size={16} /> Tiểu sử</button>
      </div>
      {guide && (
        <Window title="Vẽ nhân vật theo trang bị" icon="brush" onClose={() => setGuide(false)}>
          <div className="guestGuide" onClick={(e) => e.stopPropagation()}>
            <p>Tài khoản khách dùng <b>xuất thân, linh căn, tính cách mặc định</b> và ảnh nhân vật chung. Mọi tính năng có vẽ bằng AI (<b>vẽ theo trang bị</b>, tư thế đứng, <b>Linh Thú Viên</b>, Tiên Dung Họa Quán) mở sau khi <b>liên kết email</b>.</p>
            <p>Khi liên kết email, nhân vật của ngươi sẽ:</p>
            <ul>
              <li>được Thiên Đạo định đoạt <b>xuất thân, linh căn, tính cách riêng</b> (tiến trình giữ nguyên);</li>
              <li>được vẽ một <b>ảnh gốc riêng, mới</b>, không dùng chung với ai;</li>
              <li>vẽ lại được theo trang bị mỗi khi đổi đồ, hoặc vẽ bản khác nếu chưa ưng;</li>
              <li>giữ tiến trình và chơi được trên mọi thiết bị.</li>
            </ul>
            <div className="rerow">
              <button className="btn hot" onClick={() => { setGuide(false); onLink(); }}>Liên kết email</button>
              <button className="btn" onClick={() => setGuide(false)}>Để sau</button>
            </div>
          </div>
        </Window>
      )}
    </>
  );
}

// Gate: sign in first. Everything after it is driven by the Game_Server.
// Small phones: when the header buttons do not fit on one row, Linh Thú Viên and Tinh Đồ leave the header (data-tight, app/ds/header.css); both stay in the menu
// under Tìm hiểu. Measured rather than guessed from the width, since the hint lamp beside the logo takes room too. Runs only when the header or the logo block
// changes size (a ResizeObserver, no timer), before the frame is painted.
function fitTop(t: HTMLElement | null) {
  if (!t || typeof ResizeObserver === 'undefined') return;
  const fit = () => {
    t.removeAttribute('data-tight');   // measured with every button shown
    const o = t.querySelector('.orbs');
    if (!o) return;
    const right = t.getBoundingClientRect().right - (parseFloat(getComputedStyle(t).paddingRight) || 0);
    if (o.getBoundingClientRect().right > right + 0.5) t.setAttribute('data-tight', '');
  };
  const ro = new ResizeObserver(fit);
  ro.observe(t);
  const brand = t.querySelector('.brand');
  if (brand) ro.observe(brand);
  return () => ro.disconnect();
}

export default function Game() {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const [google, setGoogle] = useState(false);
  const [linkNote, setLinkNote] = useState<{ t: string; ok: boolean } | null>(null);
  useEffect(() => {
    (async () => {
      // ?link=... is the click on the e-mail confirmation: finish it first, then read who is signed in
      const q = new URLSearchParams(window.location.search), tk = q.get('link');
      if (tk) {
        const r = await authPost({ action: 'link-confirm', token: tk });
        setLinkNote({ ok: !!r.ok, t: r.ok ? 'Đã liên kết email. Từ nay ngươi đăng nhập được từ mọi thiết bị.' : errText(r.code || 'E_SERVER') });
        window.history.replaceState(null, '', '/');
      }
      const me = await authMe();
      setGoogle(me.google); setUser(me.user);
    })().catch(() => setUser(null));
  }, []);
  if (user === undefined) return <><Atmosphere scene="night" /><div className="loading"><div className="loadBox"><Lockup width={300} /><span>Đang nhập định</span></div></div></>;
  if (!user) return <><Atmosphere scene="night" /><AuthScreen google={google} initialNote={linkNote} onDone={(u) => { setUser(u); authMe().then((m) => setUser(m.user)).catch(() => {}); }} /></>;
  return <GameInner user={user} linkNote={linkNote} onSignOut={() => setUser(null)} />;
}
function GameInner({ user: user0, linkNote, onSignOut }: { user: AuthUser; linkNote: { t: string; ok: boolean } | null; onSignOut: () => void }) {
  const [user, setUser] = useState(user0);
  const email = user.email, guest = user.guest;
  const [pkBusy, setPkBusy] = useState(false);
  const addPk = async () => {
    if (!passkeySupported()) { toast(PASSKEY_UNSUPPORTED, false); return; }
    setPkBusy(true);
    const c = await addPasskey();
    setPkBusy(false);
    if (!c) { setUser((u) => ({ ...u, passkeys: (u.passkeys || 0) + 1 })); toast('Đã thêm passkey. Lần sau ngươi đăng nhập chỉ cần vân tay hoặc khuôn mặt.', true); }
    else if (c !== 'cancel') toast(errText(c), false);
  };
  const removePk = async () => { if (await askConfirm({ title: 'Gỡ passkey?', body: 'Mọi passkey của tài khoản này sẽ bị gỡ. Ngươi vẫn đăng nhập được bằng cách khác nếu đã có email.', ok: 'Gỡ', danger: true })) { await authPost({ action: 'pk-remove' }); setUser((u) => ({ ...u, passkeys: 0 })); } };
  const [taming, setTaming] = useState(false);   // the waiting line of creatures is open
  const [linkOpen, setLinkOpen] = useState(false), [nagGone, setNagGone] = useState(false), [replay, setReplay] = useState(false), [book, setBook] = useState(false), [coach, setCoach] = useState(false), [stageHp, setStageHp] = useState<number | null>(null);   // replay: the tutorial opened again from Cài đặt
  useEffect(() => { if (linkNote) toast(linkNote.t, linkNote.ok); }, [linkNote]);
  const stRef = useRef<GS | null>(null);
  const [logCache] = useState(makeLogCache);   // the fight logs the browser has received, so a poll can leave them out (lib/feedlogs.ts)
  const stormRef = useRef(false);
  const dirty = useRef(false), saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null), saveVer = useRef(0), freshSeen = useRef(false), gradNew = useRef(false), coachAuto = useRef(false);
  const [, setN] = useState(0);
  const re = useCallback(() => setN((x) => x + 1), []);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(0);   // share of the first screen's pictures that have arrived, for the bar of the loading screen
  const [net, setNet] = useState(true);
  const [leads, setLeads] = useState<Lead[]>([]);   // the opening line of each fight that went on stage, kept as rows of the journey
  const onLead = useCallback((id: number, line: string) => setLeads((l) => [{ id, line }, ...l.filter((x) => x.id !== id)].slice(0, 12)), []);
  const [stage, setStage] = useState<FeedEntry | null>(null);   // the fight being replayed above the journey
  // The server settles every tick at once, the replay of a fight is slower. So a state that brings a new fight is kept aside (`held`) while the fight is replayed:
  // the screen keeps showing the state from before it (health, Linh Thạch, Tu Vi, the journey), and the new state is applied when the last queued fight is over.
  const stageNow = useRef<FeedEntry | null>(null), fightQ = useRef<FeedEntry[]>([]), held = useRef<GS | null>(null), watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The newest journey row on the screen. Rows that came with a poll are let out one at a time (see the drip effect); the player's own actions show everything at once.
  const shownTop = useRef<number | null>(null), dripT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showAll = useCallback(() => { const t = stRef.current?.feed[0]?.id; if (t !== undefined) shownTop.current = t; }, []);
  const seenFeed = useRef<number | null>(null), cuedFeed = useRef<number | null>(null), seenSig = useRef<string | null>(null);
  const [storm, setStorm] = useState(false);
  const [credits, setCredits] = useState(false);
  const [acked, setAcked] = useState<string[]>([]);   // reports closed by the player and waiting for the server to confirm
  const [narrow, setNarrow] = useState(false);   // phone width: the mode switch (Lịch Luyện / Bế Quan) sits on the character card instead of the header
  useEffect(() => { const mq = window.matchMedia('(max-width: 720px)'); const on = () => setNarrow(mq.matches); on(); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on); }, []);
  const [sideOpen, setSideOpen] = useState(false);   // the third column (Kho báu) is a drawer on laptop and phone screens
  const [intro, setIntro] = useState(false);
  const [ai, setAi] = useState<any>(null);
  const [codex, setCodex] = useState<null | 'bio' | 'story' | 'world' | 'daily'>(null);
  const [, setDailyTick] = useState(0);
  const [modal, setModal] = useState<null | 'settings' | 'odds' | 'rank' | 'market' | 'jobs' | 'raid' | 'night' | 'daily' | 'pen' | 'dex' | 'arts' | 'dao' | 'title' | 'purity' | 'tower' | 'fates' | 'week' | 'alchemy'>(null);
  // Linh Thú Viên is its own page: a full page load, so the game (its timers, canvases, music) is gone and the zoo has the whole phone to itself
  const [aiLock, setAiLock] = useState<string | null>(null);   // a guest pressed a feature that draws with AI: it opens after linking an email
  const goZoo = () => { if (guest) { setAiLock('Linh Thú Viên'); return; } cue.open(); window.location.assign('/linh-thu-vien'); };
  // Vạn Giới Tinh Đồ (the star chart of galaxies) is a page of its own too
  const goGalaxy = () => { cue.open(); window.location.assign('/tinh-ha'); };
  const goGames = () => { cue.open(); window.location.assign('/tro-choi'); };
  const openWin = (w: 'market' | 'jobs' | 'raid' | 'pen' | 'dex' | 'arts' | 'alchemy' | 'daily' | 'tower' | 'fates' | 'week') => { cue.open(); setSideOpen(false); setModal(w); };
  const [view, setView] = useState<'journey' | 'hero'>('journey');   // phone only: one panel at a time instead of one very long page
  // Công việc is a screen of its own over the game (components/Jobs.tsx JobsScreen): the game under it is hidden (.app.jobsOn), and an address with ?cong-viec= opens it
  useEffect(() => { if (jobsInUrl()) setModal('jobs'); else if (raidInUrl()) setModal('raid'); }, []);
  const [story, setStory] = useState<{ enabled: boolean } | null>(null);
  const [breakOpen, setBreakOpen] = useState(false), [zoneOpen, setZoneOpen] = useState(false);
  const [note, setNote] = useState<{ t: string; ok: boolean } | null>(null);
  const zoomRef = useRef<((z: any) => void) | null>(null);
  const [dexTab, setDexTab] = useState<'thu' | 'di' | 'khi' | 'sung'>('thu');
  const bioBusy = useRef(false), bioFails = useRef(0), chBusy = useRef(false), chFail = useRef<Record<number, number>>({});
  const say = useCallback((t: string, ok = true) => { setNote({ t, ok }); setTimeout(() => setNote((n) => (n && n.t === t ? null : n)), 6000); }, []);

  // A new state from the server replaces ours. Pictures and the biography the player just made stay until the server has them.
  const commit = useCallback((v: GS) => {
    const cur = stRef.current;
    if (cur && dirty.current) { v.player.avatar = cur.player.avatar; v.player.bio = cur.player.bio || v.player.bio; v.player.prologueSeen = cur.player.prologueSeen || v.player.prologueSeen; if (freshSeen.current) delete v.player.fresh; v.player.tour = [...new Set([...(cur.player.tour || []), ...(v.player.tour || [])])]; }
    stRef.current = v; re();
  }, [re]);
  // The next fight of the queue goes on stage. The moment a fight is over its result (drops, taming, rewards) goes into the journey, even when more fights are waiting:
  // with fights back to back the queue never empties, so waiting for it to empty would never show anything. Only the rows that belong to fights not yet replayed stay hidden.
  // When there is no fight left, the state that was kept aside is shown whole.
  const nextFight = useCallback(() => {
    if (watchdog.current) { clearTimeout(watchdog.current); watchdog.current = null; }
    const done = stageNow.current, f = fightQ.current.shift() || null;
    if (done && shownTop.current !== null && done.id > shownTop.current) shownTop.current = done.id;   // the fight just replayed goes into the journey at once
    stageNow.current = f; setStage(f);
    const h = held.current;
    if (f) {
      watchdog.current = setTimeout(() => { if (stageNow.current === f) nextFight(); }, 40000);   // a replay that never reports back cannot freeze the screen
      if (h && done) {
        const lastId = fightQ.current.length ? fightQ.current[fightQ.current.length - 1].id : f.id;
        commit({ ...h, feed: h.feed.filter((x) => x.id <= done.id || x.id > lastId) });
      }
      return;
    }
    held.current = null; if (h) commit(h);
  }, [commit]);
  // While any window is open the journey is out of sight, behind it: no fight is replayed (its result is in the journey at once), and the state is never held back
  // for a replay, so the window always shows the latest numbers. A fight on stage when a window opens ends at once. A replay nobody sees only heats the phone.
  const winOn = useRef(false), introOn = useRef(false);
  useEffect(() => {
    winOn.current = modal !== null;
    if (modal !== null) { fightQ.current.length = 0; if (stageNow.current || held.current) nextFight(); }
  }, [modal, nextFight]);
  const apply = useCallback((v: GS) => {
    const top = v.feed[0]?.id ?? 0, seen = seenFeed.current;
    if (seen === null) { seenFeed.current = top; commit(v); return; }
    // fights that are new (older saves have plain-text logs and are skipped), replayed one after the other and only to someone who is looking
    const fights = top > seen && !document.hidden && !winOn.current ? v.feed.filter((e) => e.id > seen && (e.kind === 'monster' || e.kind === 'npc') && e.log?.[0]?.startsWith('~')).reverse() : [];
    if (top > seen) seenFeed.current = top;
    if (fights.length) {
      fightQ.current.push(...fights); if (fightQ.current.length > 3) fightQ.current.splice(0, fightQ.current.length - 3);   // never a long backlog
      held.current = v; if (!stageNow.current) nextFight(); return;
    }
    if (stageNow.current || held.current) { held.current = v; return; }   // a fight is on stage: nothing newer is shown before it ends
    commit(v);
  }, [commit, nextFight]);
  // A poll that started before the last click finished may carry the state from before it: it is dropped, so a click never seems to undo itself.
  const actAt = useRef(0);
  const inflight = useRef(0);        // player requests on their way: a poll that answers meanwhile may carry the state from before the click, so it is dropped
  const [busy, setBusy] = useState(0);   // requests the player started and that have not been answered yet (shows a thin bar, see .busyBar)
  const actNet: Act = useCallback(async (type, payload = {}): Promise<ActRes> => {
    setBusy((n) => n + 1); inflight.current++;
    let out: Awaited<ReturnType<typeof gameAct>>;
    // A request that never gets through answers with a refusal instead of throwing, so every caller can show it (before, the click just did nothing).
    try { out = await gameAct({ type, ...payload, logs: logCache.since() }); }
    catch { return { ok: false, msg: errText('E_SERVER'), code: 'E_SERVER' }; }
    finally { setBusy((n) => n - 1); inflight.current--; }
    if (out.code === 'E_AUTH') { onSignOut(); return { ok: false, msg: errText('E_AUTH'), code: 'E_AUTH' }; }
    if (out.state) logCache.fill(out.state.feed);   // the logs of a fight that this answer brings must be kept: the next poll will leave them out
    if (out.state) {
      actAt.current = performance.now();
      // While a fight is replayed, apply() keeps every newer state aside. That is right for the poll, but the player's own click (clean the bag, wear, buy...)
      // must show at once: otherwise the bag still shows items that are already gone and the next click on one of them fails with "not found".
      if (stageNow.current || held.current) {
        const top = out.state.feed[0]?.id ?? 0;
        if (seenFeed.current !== null && top > seenFeed.current) seenFeed.current = top;
        held.current = null;   // the answer is the newest state, an older one kept aside must not replace it later
        commit(out.state);
      } else {
        apply(out.state);
        // the answer brought new fights, so apply() kept it aside until they are replayed. The player's own click must still show at once (a creature sent to work
        // is locked on its card right away, not when the window is closed and the replay has run): it is shown now with only the rows of the fights still to replay
        // left out, and the whole state follows when the last fight ends (nextFight).
        if (held.current === out.state) {
          const hide = new Set([...(stageNow.current ? [stageNow.current.id] : []), ...fightQ.current.map((f) => f.id)]);
          commit({ ...out.state, feed: out.state.feed.filter((x) => !hide.has(x.id)) });
        }
      }
    }
    if (out.state) showAll();   // what the player's own click brought is shown at once
    return { ok: out.ok, msg: out.ok ? out.msg || '' : out.msg || errText(out.code || 'E_SERVER'), data: out.data, code: out.code };
  }, [apply, onSignOut, logCache, showAll]);

  // ---- instant actions. What needs no dice (lib/intents.ts) is done on the screen at once, with the very same rules the server uses, on a copy of the state;
  // the server is told in the background, one request after another, and its answer replaces the copy. The caller gets the result right away, so nothing
  // waits for the network. If the server refuses, its state is shown and the player is told; if the request never got through, the old state comes back.
  type Op = { type: string; payload: any; local: (s: G.GameState) => G.Res };
  const optQ = useRef<Op[]>([]), optRun = useRef(false), optBase = useRef<GS | null>(null), optLast = useRef<GS | null>(null);
  const runOpt = useCallback(async () => {
    if (optRun.current) return;
    optRun.current = true;
    while (optQ.current.length) {
      const op = optQ.current[0];
      const r = await actNet(op.type, op.payload);
      optQ.current.shift();
      if (!r.ok) say(r.msg, false);
      if (optQ.current.length) {
        // the answer put the server's state on the screen: the changes still on their way go back on top of it, so nothing seems to undo itself
        const cur = stRef.current;
        if (cur) { const f = forkState(cur); for (const o of optQ.current) o.local(f as unknown as G.GameState); stRef.current = f; optLast.current = f; }
      } else if (!r.ok && stRef.current === optLast.current && optBase.current) stRef.current = optBase.current;
      re();
    }
    optRun.current = false;
  }, [actNet, say, re]);
  const act: Act = useCallback(async (type, payload = {}): Promise<ActRes> => {
    // The question of the journey: a skip, an avoid or a "later" is decided here. A taming or a fight has chance in it, so only the question closes at once
    // and the result (a new row in the journey) comes with the server's answer.
    const closeAsk = (s: G.GameState, b: any): G.Res => {
      if (s.decision && s.decision.id === b.id) { s.decision = null; return G.ok(''); }
      if (s.tames?.some((x) => x.id === b.id)) { s.tames = s.tames.filter((x) => x.id !== b.id); return G.ok(''); }
      return G.fail('E_NO_DECISION');
    };
    const pure = type === 'decide' ? (decideIsPure(payload) ? (s: G.GameState, b: any) => G.decide(s, b) : payload && (payload.choice === 'tame' || payload.choice === 'fight') ? closeAsk : undefined) : PURE_INTENTS[type];
    const st = stRef.current;
    if (!pure || !st || SERVER_FIRST.has(type)) return actNet(type, payload);
    const f = forkState(st), r = pure(f as unknown as G.GameState, payload);
    if (!r.ok) return { ok: false, msg: r.msg, code: r.code, data: r.data };
    if (!optQ.current.length && !optRun.current) optBase.current = st;
    optQ.current.push({ type, payload, local: (s) => pure(s, payload) });
    stRef.current = f; optLast.current = f; showAll();
    re();
    void runOpt();
    return { ok: true, msg: r.msg, data: r.data };
  }, [actNet, runOpt, re, showAll]);

  // Portraits, biography and prologue flag are presentation only: they are sent to the server shortly after they change.
  const save = useCallback(() => {
    dirty.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const st = stRef.current; if (!st) return;
      const v = ++saveVer.current, p = st.player, body: any = { type: 'cosmetic' };
      if (p.avatar) body.avatar = p.avatar;
      if (p.bio) body.bio = p.bio;
      if (p.prologueSeen) body.prologueSeen = true;
      if (freshSeen.current) body.fresh = false;
      if (p.tour && p.tour.length) body.tour = p.tour;
      try { await gameAct(body); } catch {}
      if (saveVer.current === v) dirty.current = false;
    }, 500);
  }, []);
  const eqx = useEquip(stRef, act, re);

  // A poll that is already running is shared: a second caller waits for the same request instead of returning at once,
  // so the first load never reports "ready" before the data has arrived (React runs effects twice in development).
  const polling = useRef<Promise<void> | null>(null), lastPoll = useRef(0);
  const lastTouch = useRef(typeof performance !== 'undefined' ? performance.now() : 0), waitRef = useRef(POLL_MS), [wait, setWait] = useState(POLL_MS);
  const poll = useCallback((): Promise<void> => {
    if (stormRef.current) return Promise.resolve();
    if (polling.current) return polling.current;
    const run = (async () => {
      try {
        const t0 = performance.now(); lastPoll.current = t0;
        const out = await gameGet(logCache.since());
        if (out.state) logCache.fill(out.state.feed);
        if (out.code === 'E_AUTH') onSignOut();
        else if (out.state) { if (t0 >= actAt.current && inflight.current === 0) apply(out.state); }
        else if (out.ok) setIntro(true);
      } catch {} finally { polling.current = null; }
    })();
    polling.current = run;
    return run;
  }, [apply, onSignOut, logCache]);
  // what the preloader needs to know about this screen and this character (null before there is a character)
  const preloadView = (): PreloadView | null => {
    const st = stRef.current;
    return st ? { width: window.innerWidth, portrait: window.matchMedia('(max-aspect-ratio: 1/1)').matches, zone: st.zone, avatar: st.player.avatar?.url, prologue: !st.player.prologueSeen, now: Date.now() } : null;
  };
  // what is likely to be opened next, fetched in idle moments; again after moving to another zone
  const zoneNow = stRef.current?.zone;
  useEffect(() => { const v = ready ? preloadView() : null; if (v) return preloadWhenIdle(laterPictures(v)); }, [ready, zoneNow]);
  useEffect(() => {
    watchNet(setNet);
    // the loading screen stays until the first screen's pictures are here (a new character: the two portraits of the intro), at most BOOT_WAIT_MS
    poll().then(() => { const v = preloadView(); return preload(v ? bootPictures(v) : [C.introArt('f'), C.introArt('m')], BOOT_WAIT_MS, setLoaded); }).finally(() => setReady(true));
    // The timer wakes every few seconds; whether a request goes out is decided here. The wait is POLL_MS while the player is active, longer when nobody touches the screen.
    const setW = (w: number) => { if (waitRef.current !== w) { waitRef.current = w; setWait(w); } };
    const id = setInterval(() => {
      if (document.hidden || introOn.current) return;   // while the intro or the guided tour is open the journey stands still, so nothing moves under the spotlight
      setW(waitFor(performance.now() - lastTouch.current));
      if (performance.now() - lastPoll.current < waitRef.current - 250) return;
      poll();
    }, POLL_MS / 2);
    const touch = () => {
      lastTouch.current = performance.now();
      if (waitRef.current !== POLL_MS) { setW(POLL_MS); if (!document.hidden && !introOn.current && performance.now() - lastPoll.current >= POLL_MS - 250) poll(); }   // back from a rest: the news comes now
    };
    const touchEv = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    touchEv.forEach((n) => window.addEventListener(n, touch, { passive: true }));
    const vis = () => { if (!document.hidden && !introOn.current) { lastTouch.current = performance.now(); setW(POLL_MS); poll(); } };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); touchEv.forEach((n) => window.removeEventListener(n, touch)); };
  }, [poll]);
  // Whether the picture AI is on is a slow fact (a provider lock lasts 15 minutes): asked once a minute, and not at all while the page is hidden.
  useEffect(() => {
    let alive = true;
    const load = () => { if (document.hidden) return; fetch('/api/image').then((r) => r.json()).then((j) => alive && setAi((prev: any) => (JSON.stringify(prev) === JSON.stringify(j) ? prev : j))).catch(() => {}); };
    load(); const id = setInterval(load, 60000);
    document.addEventListener('visibilitychange', load);
    return () => { alive = false; clearInterval(id); document.removeEventListener('visibilitychange', load); };
  }, []);
  // Daily creatures and chronicle chapters: reloaded when the server reports a newer pack (or a new picture).
  const dailyVer = stRef.current?.dailyVer;
  useEffect(() => {
    if (dailyVer === undefined) return;
    fetch('/api/daily').then((r) => r.json()).then((j) => { if (j && j.ok && Array.isArray(j.packs)) { D.setDaily(j.packs); setDailyTick((n) => n + 1); } }).catch(() => {});
  }, [dailyVer]);
  useEffect(() => { fetch('/api/story').then((r) => r.json()).then(setStory).catch(() => setStory({ enabled: false })); }, []);

  // Biography: written once per character by Claude (server caches it), then kept in the save.
  useEffect(() => {
    const st = stRef.current;
    if (!st || intro || !story?.enabled || st.player.bio || bioBusy.current || bioFails.current >= 3) return;
    bioBusy.current = true;
    const p = st.player, L = p.look;
    fetch('/api/story', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'bio', name: p.name, dao: p.dao, g: L.g, linh: p.linh, purity: p.purity, pers: p.pers, origin: p.origin, look: { hc: L.hc, hs: L.hs, ey: L.ey, sk: L.sk, mk: L.mk } }) })
      .then((r) => r.json())
      .then((j) => { if (j.status === 'ready' && j.bio) { p.bio = { bio: j.bio, motto: j.motto, secret: j.secret }; save(); re(); } else bioFails.current++; })
      .catch(() => { bioFails.current++; })
      .finally(() => setTimeout(() => { bioBusy.current = false; }, 45000));
  });
  // One diary chapter per Realm reached.
  useEffect(() => {
    const st = stRef.current;
    if (!st || intro || !story?.enabled || chBusy.current) return;
    const p = st.player, have = new Set((p.chapters || []).map((c) => c.realm));
    let need = 0;
    for (let r = 1; r <= p.realm; r++) if (!have.has(r) && Date.now() - (chFail.current[r] || 0) > 120000) { need = r; break; }
    if (!need) return;
    chBusy.current = true;
    fetch('/api/story', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'chapter', name: p.name, g: p.look.g, realm: need, motto: (p.bio && p.bio.motto) || '' }) })
      .then((r) => r.json())
      .then(async (j) => { if (j.status === 'ready' && j.text) await act('cosmetic', { chapter: { realm: need, text: j.text } }); else chFail.current[need] = Date.now(); })
      .catch(() => { chFail.current[need] = Date.now(); })
      .finally(() => { chBusy.current = false; });
  });
  const cue = useCue(); const fx = useFx();
  // the Kho báu drawer always opens at its top: it is a scrolling panel that kept the position it had when it was closed
  useEffect(() => {
    if (!sideOpen) return;
    const el = document.getElementById('sidePanel'); if (el) el.scrollTop = 0;
    const eq = el?.querySelector('.eqPanel') as HTMLElement | null; if (eq) eq.scrollTop = 0;
  }, [sideOpen]);
  useEffect(() => {
    if (!sideOpen) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setSideOpen(false); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [sideOpen]);
  // sound and effects for what just happened: new journey entries, a changed outfit (the first pass only records where we are)
  // New rows come in at the top. The rows below slide down with transform only (the browser's compositor, no layout per frame) instead of the list reflowing while a row opens.
  const feedRef = useRef<HTMLDivElement>(null), feedTop = useRef<number | null>(null);
  const visFeed = (): FeedEntry[] | undefined => { const f = stRef.current?.feed, t = shownTop.current; return f && t !== null ? f.filter((e) => e.id <= t) : f; };
  useLayoutEffect(() => {
    const el = feedRef.current, f = visFeed();
    if (!el || !f) return;
    const top = f[0]?.id ?? 0, prev = feedTop.current; feedTop.current = top;
    if (prev === null || top <= prev) return;
    const rows = Array.from(el.children) as HTMLElement[], added = Math.min(f.filter((e) => e.id > prev).length, rows.length - 1);
    if (added < 1) return;
    const gap = parseFloat(getComputedStyle(el).rowGap) || 0;
    const d = rows.slice(0, added).reduce((a, r) => a + r.offsetHeight + gap, 0);
    rows.slice(added, added + 8).forEach((r) => r.animate([{ transform: `translateY(${-d}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }));   // only the rows in view
  });
  // The drip: rows that came with a poll are let out one at a time, spread over the poll interval, so the journey keeps moving between two answers.
  useEffect(() => {
    const f = stRef.current?.feed; if (!f) return;
    const top = f[0]?.id ?? 0, t = shownTop.current;
    if (t === null || t > top || document.hidden) { shownTop.current = top; return; }   // first state, a new game, a page nobody looks at
    const wait = f.filter((e) => e.id > t);   // newest first
    if (wait.length > DRIP_MAX) { shownTop.current = wait[DRIP_MAX].id; re(); return; }
    if (!wait.length || dripT.current) return;
    dripT.current = setTimeout(() => {
      dripT.current = null;
      const next = stRef.current?.feed.filter((e) => e.id > (shownTop.current ?? 0)).pop();   // the oldest row still waiting
      if (next) { shownTop.current = next.id; re(); }
    }, Math.max(600, Math.min(4500, (POLL_MS * 0.9) / wait.length)));
  });
  useEffect(() => () => { if (dripT.current) clearTimeout(dripT.current); }, []);
  useEffect(() => {
    const cur = stRef.current; if (!cur || intro) return;
    const feed = visFeed() || cur.feed, top = feed[0]?.id ?? 0;
    if (cuedFeed.current === null) cuedFeed.current = top;
    else if (top > cuedFeed.current) {
      const fresh = feed.filter((e) => e.id > cuedFeed.current!).slice(0, 4).reverse(); cuedFeed.current = top;
      for (const e of fresh) {
        if (e.kind === 'level') cue.levelUp();
        else if (e.kind === 'break') { if (e.text.startsWith('Đột phá thành công')) cue.breakOk(); else if (e.text.startsWith('Đột phá thất bại')) cue.breakFail(); }
        else if ((e.kind === 'item' || e.kind === 'equip') && e.item) cue.drop(e.item.tier);
        else if (e.kind === 'tame' && e.outcome === 'win') cue.tame();
        else if (e.kind === 'monster' && e.beast && e.beast.mut) cue.mutant();
      }
    }
    const sig = equipSig(cur);
    if (seenSig.current === null) seenSig.current = sig; else if (sig !== seenSig.current) { seenSig.current = sig; cue.equip(); }
  });

  const start = async (g?: 'f' | 'm') => { const r = await act('restart', { gender: g }); if (r.ok) { fightQ.current = []; stageNow.current = null; held.current = null; setStage(null); seenFeed.current = stRef.current?.feed[0]?.id ?? 0; cuedFeed.current = null; seenSig.current = null; setIntro(false); } else say(r.msg, false); };
  const signOut = async () => { await authPost({ action: 'logout' }); onSignOut(); };

  if (!ready) return <><Atmosphere scene="night" /><div className="loading"><div className="loadBox"><Lockup width={300} /><span>Đang nhập định</span><i className="loadBar" aria-hidden="true"><i style={{ transform: `scaleX(${loaded})` }} /></i></div></div></>;
  if (intro) return <><Atmosphere scene="night" /><Intro onPick={start} onCredits={() => setCredits(true)} />{credits && <Credits onClose={() => setCredits(false)} />}</>;
  if (!stRef.current) return <><Atmosphere scene="night" /><div className="loading"><div className="loadBox"><Lockup width={300} /><span>Không tải được dữ liệu.</span><button className="btn" onClick={() => poll()}>Thử lại</button></div></div></>;

  const st = stRef.current;
  const S = pstats(st), p = st.player, L = levelOf(p), th = threshold(L), tier = outfitTier(st), aura = auraElement(st);
  const bott = atBottleneck(st);
  const target = p.realm + 1, waves = L < BALANCE.playableLevelCap ? C.WAVES[target] || 0 : 0;
  const speciesAll = D.allSpecies();
  const seenSpecies = speciesAll.filter((s) => (st.best[s.id]?.seen || 0) > 0).length;
  introOn.current = coach || replay || !p.prologueSeen || !!p.fresh;
  if (st.starter && st.starter.done.length < STARTER_IDS.length) gradNew.current = true;
  // a new character that left the intro by linking an email comes back after the reload without having seen the tour: it starts once here
  if (!coachAuto.current && p.prologueSeen && !p.fresh && st.starter && st.starter.done.length === 0 && !(p.tour || []).includes('coach')) { coachAuto.current = true; setTimeout(() => setCoach(true), 600); }   // the Lễ Nhập Môn card is only for a character that finished Nhập Môn while playing, not an old save
  const hpNow = stage && stageHp !== null ? Math.max(0, Math.min(S.maxHp, stageHp)) : p.hp;   // during a fight replay the bar follows the replay
  const jobs = jobsReady(st);   // how many jobs (components/Jobs.tsx) could be done right now; the Công việc buttons only show a green dot when it is above 0
  const rep = st.pending.find((r) => !acked.includes(r.id));   // a report the player just closed is hidden at once, not after the server answers
  const zone = st.zones.find((z) => z.id === st.zone);
  // the tribulation plays out first (charge, one lightning strike per wave); the server decides the verdict meanwhile
  const doBreak = async (o: { pill: boolean; trib: boolean }) => {
    if (storm) return;
    setBreakOpen(false);
    cue.charge();
    stormRef.current = true; setStorm(true);
    if (waves > 0) cue.storm(waves);
    const [r] = await Promise.all([act('break', { pill: o.pill, trib: o.trib }), sleep(waves > 0 ? 700 + waves * 430 : 500)]);
    stormRef.current = false; setStorm(false);
    if (!r.ok) say(r.msg, false);
  };
  const state = st.decision ? 'Chờ quyết định' : st.recovery ? 'Điều Tức' : (p.injury || 0) > 0 ? 'Thương Thế' : p.heartDemon > 0 ? 'Tâm Ma' : st.set.mode === 'retreat' ? 'Bế Quan' : 'Lịch Luyện';
  const ack = async (id: string) => { setAcked((a) => (a.includes(id) ? a : [...a, id])); await act('ack', { id }); };   // stays hidden even if the server refuses: the button must always close the window

  // Lịch Luyện / Bế Quan: in the header on wide screens, on a phone it moves down to the character card, above the Tu Vi button
  const modeSeg = (
    <Seg label="Chế độ" value={st.set.mode} onChange={async (v) => { const r = await act('mode', { mode: v }); if (!r.ok) say(r.msg, false); }} options={[
      { v: 'adventure' as const, label: <><Icon name="wind" size={15} /><span className="lbl">Lịch Luyện</span></>, title: 'Lịch Luyện: ra ngoài săn Linh Thú, nhặt pháp khí' },
      { v: 'retreat' as const, label: <><Icon name="lotus" size={15} /><span className="lbl">Bế Quan</span></>, title: 'Bế Quan: ngồi thiền tích lũy Tu Vi' },
    ]} />
  );
  return (
    <GenCtx.Provider value={!!(ai && ai.enabled)}>
    <ZoomProvider>
    <ZoomBridge r={zoomRef} />
    <div className={`app ${st.decision ? 'hasDecision' : ''}${modal === 'jobs' || modal === 'raid' ? ' jobsOn' : ''}${modal === 'raid' ? ' raidOn' : ''}`}>
      {busy > 0 && <div className="busyBar" role="progressbar" aria-label="Đang gửi lên máy chủ" />}
      <LoadingNote active={busy > 0} />
      {!net && <div className="netBanner" role="alert">Mất kết nối tới máy chủ. Đang thử lại, các thao tác chưa gửi sẽ được gửi lại.</div>}
      <Atmosphere scene={st.set.mode === 'retreat' ? 'night' : 'dawn'} aura={C.EL[aura].color} zone={st.zone} />

      <header className="top" ref={fitTop}>
        <div className="brand"><h1 className="wm"><Lockup width={112} className="lkWide" /><Logo size={38} className="lkMark" /></h1>
          {p.prologueSeen && !p.fresh && st.starter && st.starter.done.length < STARTER_IDS.length && <button type="button" className="hintBulb" aria-label="Gợi ý: mở Cẩm nang hướng dẫn" title="Gợi ý: Cẩm nang hướng dẫn" onClick={() => { cue.open(); setBook(true); }}><Icon name="bulb" size={20} /></button>}
        </div>
        <QiWidget aura={C.EL[aura].color} />
        {narrow ? null : <div className="topMid">
          {modeSeg}
        </div>}
        <nav className="topNav" aria-label="Chức năng">
          <button type="button" aria-label="Phó Bản: Trảm Dị Thú" title="Phó Bản · Trảm Dị Thú: mỗi ngày một Dị Thú" className="nav pic raid quick" data-tone="gold" onClick={() => openWin('raid')}><span className="navArt raidArt" style={{ backgroundImage: `url(${raidArt(bossOfDay(raidDay(Date.now())).id, 'boss')})` }} aria-hidden="true" /><span className="navIco"><Icon name="atk" size={18} /></span><span className="lbl">Phó Bản</span>{raidLive(Date.now()) && <i className="raidLiveDot" aria-label="Đang khai chiến" />}</button>
          <button type="button" aria-label="Linh Thú Viên" title="Linh Thú Viên" className={`nav pic zoo quick${guest ? ' aiLocked' : ''}`} data-tone="jade" onClick={goZoo}><span className="navArt" style={{ backgroundImage: 'url(/art/ui/nav/zoo.webp)' }} aria-hidden="true" /><span className="navIco"><Icon name="zoo" size={18} /></span><span className="lbl">{narrow ? 'Thú Viên' : 'Linh Thú Viên'}</span></button>
          <button type="button" aria-label="Tinh Đồ" title="Vạn Giới Tinh Đồ" className="nav pic galaxy quick" data-tone="azure" onClick={goGalaxy}><span className="navArt" style={{ backgroundImage: 'url(/art/ui/nav/galaxy.webp)' }} aria-hidden="true" /><span className="navIco"><Icon name="galaxy" size={18} /></span><span className="lbl">Tinh Đồ</span></button>
          <button type="button" aria-label="Trò chơi nhỏ" title="Trò chơi nhỏ" className="nav pic games quick" data-tone="jade" onClick={goGames}><span className="navArt" style={{ backgroundImage: 'url(/art/ui/nav/games.webp)' }} aria-hidden="true" /><span className="navIco"><Icon name="luck" size={18} /></span><span className="lbl">Trò chơi</span></button>
          <button type="button" aria-label="Phong Thần" className="nav pic rank quick" data-tone="gold" onClick={() => { cue.open(); setModal('rank'); }}><span className="navArt" style={{ backgroundImage: `url(${C.uiArt('ico_rank')})` }} aria-hidden="true" /><span className="navIco"><Icon name="crown" size={18} /></span><span className="lbl">Phong Thần</span></button>
          <button type="button" aria-label="Phường Thị" className="nav pic alt market" data-tone="gold" onClick={() => openWin('market')}><span className="navIco"><Icon name="stone" size={18} /></span><span className="lbl">Phường Thị</span></button>
          <button type="button" aria-label="Công việc" className="nav pic alt jobs" data-tone="jade" onClick={() => openWin('jobs')}><span className="navIco"><Icon name="job" size={18} /></span><span className="lbl">Công việc</span>{jobs > 0 && <i className="navDot" aria-label="Có việc làm được ngay" />}</button>
          <button type="button" aria-label="Luyện Đan" className="nav pic alt alchemy" data-tone="gold" onClick={() => openWin('alchemy')}><span className="navIco"><Icon name="lotus" size={18} /></span><span className="lbl">Luyện Đan</span></button>
          {MARKET_ON && <button type="button" aria-label="Chợ Đêm" className="nav pic alt night" data-tone="violet" onClick={() => { cue.open(); setModal('night'); }}><span className="navIco"><Icon name="moon" size={18} /></span><span className="lbl">Chợ Đêm</span></button>}
          <button type="button" aria-label="Nhiệm vụ" className="nav pic alt daily quick" data-tone="gold" onClick={() => { cue.open(); setModal('daily'); }}><span className="navArt" style={{ backgroundImage: `url(${C.uiArt('ico_quest')})` }} aria-hidden="true" /><span className="navIco"><Icon name="scroll" size={18} /></span><span className="lbl">Nhiệm vụ</span></button>
          <button type="button" aria-label="Thần Thông" className="nav pic alt arts" data-tone="violet" onClick={() => openWin('arts')}><span className="navIco"><Icon name="bolt" size={18} /></span><span className="lbl">Thần Thông</span></button>
          <button type="button" aria-label="Linh Thú" className="nav pic alt pen" data-tone="jade" onClick={() => openWin('pen')}><span className="navIco"><Icon name="paw" size={18} /></span><span className="lbl">Linh Thú</span></button>
          <button type="button" aria-label="Thiên Thư" className="nav pic alt story" data-tone="jade" onClick={() => { cue.open(); setCodex('story'); }}><span className="navIco"><Icon name="scroll" size={18} /></span><span className="lbl">Thiên Thư</span></button>
          <button type="button" aria-label="Xác suất" className="nav pic alt odds" data-tone="azure" onClick={() => { cue.open(); setModal('odds'); }}><span className="navIco"><Icon name="luck" size={18} /></span><span className="lbl">Xác suất</span></button>
          <button type="button" aria-label="Cài đặt" className="nav pic alt settings" data-tone="violet" onClick={() => { cue.open(); setModal('settings'); }}><span className="navIco"><Icon name="gear" size={18} /></span><span className="lbl">Cài đặt</span></button>
          <button type="button" aria-label="Kho báu" className={`nav pic kho quick ${sideOpen ? 'on' : ''}`} data-tone="cinnabar" aria-expanded={sideOpen} onClick={() => { cue.open(); setSideOpen((o) => !o); }}><span className="navArt" style={{ backgroundImage: `url(${C.uiArt('ico_bag')})` }} aria-hidden="true" /><span className="navIco"><Icon name="chest" size={18} /></span><span className="lbl">Kho báu</span></button>
        </nav>
        <div className="orbs">
          <span className="musicSlot"><MusicOrb onCredits={() => setCredits(true)} /></span>
          <Popover icon={<Icon name="menu" size={19} />} label="Tùy chọn" width={340}>{(close) => {
            // every entry closes the menu first, then opens its window
            const go = (fn: () => void) => () => { close(); cue.open(); setSideOpen(false); fn(); };
            const tile = (icon: 'stone' | 'job' | 'atk' | 'lotus' | 'bolt' | 'paw' | 'scroll' | 'moon' | 'book' | 'luck' | 'gear' | 'zoo' | 'galaxy' | 'bulb', label: string, fn: () => void, hot?: boolean, dot?: boolean) => (
              <button type="button" className={`menuTile ${hot ? 'hot' : ''}`} onClick={go(fn)}><Icon name={icon} size={22} /><span>{label}</span>{dot && <i className="navDot" aria-label="Có việc làm được ngay" />}</button>
            );
            return (<>
            <div className="pop-head"><b>Menu</b><button type="button" className="btn icon sm ghost" aria-label="Đóng menu" title="Đóng" onClick={close}><Icon name="close" size={16} /></button></div>
            <div className="pop-sect">Tài khoản</div>
            {guest
              ? <><p className="pop-note muted">Tài khoản khách: tiến trình chỉ nằm trong trình duyệt này.</p>
                <div className="pop-grid" style={{ marginBottom: 10 }}><button className="btn sm hot" onClick={go(() => setLinkOpen(true))}>Liên kết email</button><button className="btn sm" onClick={signOut}>Đăng xuất</button></div></>
              : <><p className="pop-note muted">{email}</p><div className="pop-grid" style={{ marginBottom: 10 }}><button className="btn sm" onClick={signOut}>Đăng xuất</button></div></>}
            {<div className="pop-grid" style={{ marginBottom: 10 }}>{user.passkeys ? <button className="btn sm ghost" onClick={removePk}>Gỡ passkey ({user.passkeys})</button> : <button className="btn sm" disabled={pkBusy} onClick={addPk}>Thêm passkey (vân tay / khuôn mặt)</button>}</div>}
            <div className="popNav">
              <div className="menuGroup"><div className="menuTitle">Tu luyện</div>
                <div className="menuGrid">{tile('bolt', 'Thần Thông', () => setModal('arts'))}{tile('paw', 'Linh Thú', () => setModal('pen'))}{tile('book', 'Sưu Tập', () => setModal('dex'))}{tile('lotus', 'Luyện Đan', () => setModal('alchemy'))}</div></div>
              <div className="menuGroup"><div className="menuTitle">Mua bán và nhiệm vụ</div>
                <div className="menuGrid">{tile('stone', 'Phường Thị', () => setModal('market'))}{MARKET_ON && tile('moon', 'Chợ Đêm', () => setModal('night'))}{tile('scroll', 'Nhiệm vụ', () => setModal('daily'))}{tile('job', 'Công việc', () => setModal('jobs'), false, jobs > 0)}</div></div>
              <div className="menuGroup"><div className="menuTitle">Phó Bản</div>
                <div className="menuGrid">{tile('atk', 'Trảm Dị Thú', () => setModal('raid'))}</div></div>
              <div className="menuGroup"><div className="menuTitle">Tìm hiểu</div>
                <div className="menuGrid">{tile('zoo', 'Linh Thú Viên', goZoo)}{tile('galaxy', 'Tinh Đồ', goGalaxy)}{tile('scroll', 'Thiên Thư', () => setCodex('story'))}{tile('luck', 'Xác suất', () => setModal('odds'))}</div></div>
              <div className="menuGroup"><div className="menuTitle">Thiết lập</div>
                <div className="menuGrid one" style={{ marginBottom: 10 }}>{tile('bulb', 'Cẩm nang hướng dẫn', () => setBook(true))}</div>
                <div className="menuGrid one">{tile('gear', 'Cài đặt', () => setModal('settings'), true)}</div></div>
            </div>
            <div className="pop-sect">Hiệu ứng hình ảnh</div>
            <Seg label="Mức hiệu ứng" value={fx.chosen} onChange={fx.setLevel} options={[{ v: 'low' as const, label: 'Nhẹ' }, { v: 'mid' as const, label: 'Vừa' }, { v: 'high' as const, label: 'Nhiều' }]} />
            <p className="pop-note muted">Máy yếu thì chọn Nhẹ.</p>
            </>);
          }}</Popover>
        </div>
      </header>

      {guest && !nagGone && (
        <div className="guestNag" role="status">
          <img src="/brand/emblem.webp" width={36} height={36} alt="" draggable={false} />
          <p><b>Tài khoản khách.</b> Xoá dữ liệu trình duyệt là mất đạo đồ.</p>
          <button className="btn sm hot" onClick={() => setLinkOpen(true)}>Liên kết email</button>
          <button className="btn sm ghost" onClick={() => setNagGone(true)} aria-label="Để sau">Để sau</button>
        </div>
      )}
      {p.prologueSeen && !replay && <StarterBar st={st} onBook={() => setBook(true)} />}
      {/* Hôm Nay: shown once the first jobs of Nhập Môn are behind (or something is already waiting), so a brand new player is not handed everything at once */}
      {p.prologueSeen && !replay && (!st.starter || st.starter.done.includes('tame') || L >= 3 || !!st.tames?.length) && <TodayStrip st={st} jobs={jobs} onOpen={(w) => { if (w === 'tames') { cue.open(); setTaming(true); } else openWin(w); }} />}
      <div className="mobView"><Seg<'journey' | 'hero'> label="Màn hình" value={view} onChange={setView} options={[{ v: 'journey' as const, label: <><Icon name="wind" size={15} /><span>Hành trình</span></>, title: 'Các lần gặp gỡ và trận đánh' }, { v: 'hero' as const, label: <><Icon name="lotus" size={15} /><span>Nhân vật</span></>, title: 'Chỉ số, đột phá, khu vực' }]} /></div>
      <main className={`main ${sideOpen ? 'sideOpen' : ''}`} data-view={view}>
        <section className="panel heroPanel">
          <Hero st={st} tier={tier} aura={aura} on={!!ai && ai.enabled && !ai.locked} offWhy={!ai ? 'Đang chuẩn bị…' : !ai.enabled ? 'Chưa có nguồn ảnh AI (thiếu khóa trong .env.local)' : 'Nhà cung cấp ảnh tạm khóa 15 phút (lỗi 403)'} save={save} re={re} onBio={() => setCodex('bio')} guest={guest} onLink={() => setLinkOpen(true)} />
          <h2 className="pname">{p.name}</h2>
          <div className="idLines">
            <button type="button" className={`dao ${p.dao ? '' : 'none'}`} onClick={() => setModal('dao')} title="Xem đạo hiệu và đặc quyền">{p.dao || 'Chưa có đạo hiệu'}</button>
            <button type="button" className={`titleChip ${p.title ? '' : 'none'}`} onClick={() => setModal('title')} title="Xem chức vụ">{C.titleOf(p.title)?.name || 'Chưa có chức vụ'}</button>
          </div>
          <div className="realm">{C.REALMS[p.realm]} · {C.SUBS[p.sub]} <small>(Lv{L})</small> <span className="state">{state}</span></div>
          <div className="chips">{p.linh.map((e) => <ElChip key={e} el={e} />)}<button type="button" className="chip act" title="Độ thuần là gì?" onClick={() => { cue.open(); setModal('purity'); }}>Độ thuần {p.purity}</button><span className="chip">{C.PERS[p.pers].n}</span></div>
          <Bar pct={(hpNow / S.maxHp) * 100} label={`Sinh lực ${fmt(hpNow)} / ${fmt(S.maxHp)}`} cls="hp" />
          <Bar pct={L >= BALANCE.playableLevelCap ? 100 : (p.cp / th) * 100} label={bott ? 'Bình Cảnh — sẵn sàng đột phá' : `Tu Vi ${fmt(p.cp)} / ${fmt(th)}`} cls="cp" />
          <div className="stats">
            <div className="stat" title="Công Kích"><Icon name="atk" size={20} /><div><b>{S.atk}</b><small>Công</small></div></div>
            <div className="stat" title="Phòng Ngự"><Icon name="def" size={20} /><div><b>{S.def}</b><small>Thủ</small></div></div>
            <div className="stat" title="Thân Pháp"><Icon name="spd" size={20} /><div><b>{S.spd}</b><small>Tốc</small></div></div>
            <div className="stat" title="Bạo Kích"><Icon name="crit" size={20} /><div><b>{S.crit}%</b><small>Bạo</small></div></div>
            <div className="stat" title="May Mắn"><Icon name="luck" size={20} /><div><b>{S.luck}</b><small>Vận</small></div></div>
            <div className="stat" title="Tốc độ Tu Luyện"><Icon name="cult" size={20} /><div><b>+{S.cult}%</b><small>Tu</small></div></div>
          </div>
          <Toast msg={note} />
          <div className="heroActions">
            {narrow ? <div className="modeHero">{modeSeg}</div> : null}
            <button className={`btn big ${storm ? 'storming' : ''}`} disabled={!bott || storm} onClick={() => setBreakOpen(true)}>
              {storm ? <><Icon name="bolt" size={18} /> Đang độ kiếp…</> : bott ? `Đột Phá lên ${C.REALMS[target]}` : L >= BALANCE.playableLevelCap ? 'Đã tới giới hạn bản hiện tại' : 'Đang tích lũy Tu Vi…'}
            </button>
            <button className="zoneBtn" onClick={() => setZoneOpen(true)} style={{ backgroundImage: `url(${C.smArt(C.zoneArt(st.zone))})` }} aria-label={`Khu vực ${zone?.name}. Bấm để đổi`}>
              <small>Khu vực</small>
              <b>{zone?.name}</b>
              <span>Lv{zone?.lv[0]}–{zone?.lv[1]} · linh khí ×{zone?.density}</span>
              {zone?.phen && <em>{zone.phen.name}{zone.phen.effects[0] ? ` · ${zone.phen.effects[0]}` : ''}</em>}{zone?.dropEvent && <em className="dropEv">✦ Rơi Thiên/Tiên +1%</em>}
            </button>
          </div>
        </section>

        <section className="panel feedPanel">
          <div className="miniStatus">
            <button type="button" className="msFace" onClick={() => setView('hero')} aria-label="Xem nhân vật" title="Xem nhân vật">{p.avatar && p.avatar.url ? <Img src={`${p.avatar.url}?s=face`} className="faceImg" fb={<Logo size={34} />} /> : <Logo size={34} />}</button>
            <div className="msInfo">
              <div className="msTop"><b>{p.name}</b><small>{C.REALMS[p.realm]} · {C.SUBS[p.sub]} · {state}</small></div>
              <Bar pct={(hpNow / S.maxHp) * 100} label={`Sinh lực ${fmt(hpNow)} / ${fmt(S.maxHp)}`} cls="hp" />
              <Bar pct={L >= BALANCE.playableLevelCap ? 100 : (p.cp / th) * 100} label={bott ? 'Bình Cảnh, sẵn sàng đột phá' : `Tu Vi ${fmt(p.cp)} / ${fmt(th)}`} cls="cp" />
              {bott && !storm && <button className="btn hot sm" onClick={() => setBreakOpen(true)}><Icon name="bolt" size={15} /> Đột Phá lên {C.REALMS[target]}</button>}
            </div>
          </div>
          <div className="phead"><h3>Hành trình <InfoTip {...HELP.journey(st.config.offlineCapH)} /></h3></div>
          {stage && modal === null && <BattleStage key={stage.id} e={stage} hero={p.avatar?.url} heroEl={aura} onDone={nextFight} onHp={setStageHp} onLead={onLead} />}
          <div className="feed" ref={feedRef} aria-live="polite"><FeedList feed={visFeed() || st.feed} leads={leads} resting={wait > POLL_MS && !stage && !rep && modal === null} left={() => Math.max(0, Math.ceil((waitRef.current - (performance.now() - lastPoll.current)) / 1000))} /></div>
        </section>

        <section className="panel sidePanel" id="sidePanel" aria-label="Kho báu">
          <div className="sideHead"><b><Icon name="chest" size={18} /> Kho báu</b><button type="button" className="xClose static" aria-label="Đóng kho báu" title="Đóng kho báu (Esc)" onClick={() => setSideOpen(false)}><XSeal size={34} /></button></div>
          <div className="res">
            <span title="Linh Thạch"><Icon name="stone" size={17} /> {fmt(st.stones)}</span>
            <span title="Khế Ước Phù theo hạng Hoàng / Huyền / Địa / Thiên"><Icon name="contract" size={17} /> Khế Ước {st.inv.taming.join('/')}</span>
            <span title="Hồi Khí Đan hạng 1 / 2 / 3"><Icon name="lotus" size={17} /> Đan {st.inv.hp.join('/')}</span>
            <span title="Độ Kiếp Phù"><Icon name="bolt" size={17} /> Độ Kiếp {st.inv.trib}</span>
          </div>
          <div className="shortcuts" role="group" aria-label="Các phần khác của game">
            <button type="button" className="sc" onClick={() => openWin('arts')}><Icon name="bolt" size={17} /><span>Thần Thông</span>{Object.keys(st.inv.books).length > 0 && <em>{Object.values(st.inv.books).reduce((n, q) => n + q, 0)} bí kíp</em>}</button>
            <button type="button" className="sc" onClick={() => openWin('pen')}><Icon name="paw" size={17} /><span>Linh Thú</span><em>{st.beasts.length}</em></button>
            <button type="button" className="sc" onClick={() => openWin('dex')}><Icon name="book" size={17} /><span>Sưu Tập</span><em>{seenSpecies}/{speciesAll.length}</em></button>
            <button type="button" className="sc" onClick={() => openWin('market')}><Icon name="stone" size={17} /><span>Phường Thị</span></button>
            <button type="button" className="sc" onClick={() => openWin('jobs')}><Icon name="job" size={17} /><span>Công việc</span>{jobs > 0 && <i className="navDot inl" aria-label="Có việc làm được ngay" />}</button>
            <button type="button" className="sc" onClick={() => openWin('alchemy')}><Icon name="lotus" size={17} /><span>Luyện Đan</span></button>
          </div>
          <EquipPanel st={st} eqx={eqx} />
        </section>
        {sideOpen && <button type="button" className="scrim" aria-label="Đóng kho báu" onClick={() => setSideOpen(false)} />}
      </main>

      <footer className="foot">
        <div>Ảnh minh họa tạm do AI tạo, chưa kiểm tra giấy phép thương mại.</div>
        <div className="row"><button className="link" onClick={() => setCredits(true)}>Ghi công</button><a className="link" href="/design">Bộ quy chuẩn giao diện</a></div>
      </footer>

      {((!p.prologueSeen && !rep) || replay || (p.fresh && !rep)) && <Welcome st={st} aiOn={!!ai && ai.enabled && !ai.locked} guest={guest} onLink={() => setLinkOpen(true)} onDone={() => { const again = replay; setReplay(false); if (again || !(p.tour || []).includes('coach')) setTimeout(() => setCoach(true), 350); if (!p.prologueSeen || p.fresh) { p.prologueSeen = true; if (p.fresh) { freshSeen.current = true; delete p.fresh; } save(); re(); } }} />}

      {(() => {
        const id = p.prologueSeen && !p.fresh && !rep && !stage && !modal && !codex && !replay && !book && !coach && !st.decision && !taming ? pickHint(st, p.tour || []) : null;
        if (!id) return null;
        const seen = () => { p.tour = [...new Set([...(p.tour || []), id])]; save(); re(); };
        return <HintCard st={st} id={id} onDone={seen} onOff={() => { p.tour = [...ALL_HINTS]; save(); re(); }} onBook={() => { seen(); setBook(true); }} />;
      })()}
      {book && <GuideModal st={st} onClose={() => setBook(false)} onCoach={() => setCoach(true)} />}
      {coach && !replay && !linkOpen && !modal && !book && <Coach onView={narrow ? setView : undefined} onDone={() => { setCoach(false); if (!(p.tour || []).includes('coach')) { p.tour = [...(p.tour || []), 'coach']; save(); re(); } }} />}
      {p.prologueSeen && !coach && !rep && !modal && !book && st.starter && st.starter.done.length >= STARTER_IDS.length && st.starter.done.length > 0 && gradNew.current && !(p.tour || []).includes('graduate')
        && <Graduate onBook={() => setBook(true)} onClose={() => { p.tour = [...(p.tour || []), 'graduate']; save(); re(); }} />}

      {codex && (
        <div className="modal" onClick={() => setCodex(null)}>
          <ModalClose onClose={() => setCodex(null)} />
          <div className="modalBody lore" onClick={(e) => e.stopPropagation()}>
            <Tabs<'bio' | 'story' | 'world' | 'daily'> label="Thiên Thư" value={codex} onChange={setCodex} options={[{ v: 'bio' as const, label: 'Tiểu sử' }, { v: 'story' as const, label: 'Cốt truyện' }, { v: 'daily' as const, label: 'Nhật ký thiên hạ' }, { v: 'world' as const, label: 'Thế giới' }]} />
            {codex === 'daily' && (
              <div>
                <h2>Nhật Ký Thiên Hạ</h2><p className="tag">Mỗi ngày một chương mới; có ngày kèm một loài yêu thú mới.</p>
                {D.dailyPacks().filter((x) => x.chronicle).slice().reverse().slice(0, 14).map((x) => (
                  <div key={x.day} className="chap">
                    <h3>{x.day.split('-').reverse().join('/')} · {x.title}</h3>
                    {x.chronicle.split(/\n\s*\n/).map((t, i) => <p key={i}>{t}</p>)}
                    {x.beast && (
                    <div className="dailyNew">
                      <div className="dailyArt">{x.beast.art ? <Img src={x.beast.art} className="fill" fb={<ElIcon el={x.beast.el[0]} size={40} />} /> : <ElIcon el={x.beast.el[0]} size={40} />}</div>
                      <div className="dailyTxt">
                        <b>Yêu thú mới: {x.beast.name}</b> <ElChip el={x.beast.el[0]} />
                        {x.beast.legend && <small>{x.beast.legend}</small>}
                        {!x.beast.art && <small className="wait">Ảnh đang được vẽ, quay lại sau ít phút.</small>}
                      </div>
                    </div>
                    )}
                    {x.weapon && (
                      <div className="dailyNew">
                        <div className="dailyArt"><GenImg spec={{ kind: 'item', slot: 'Weapon', base: x.weapon.base, tier: Math.min(1, ...x.weapon.tiers), e: '' }} pri={3} fb={<Icon name="atk" size={32} />} /></div>
                        <div className="dailyTxt"><b>Pháp khí mới: {x.weapon.base}</b> <span className="chip">{A.ART(x.weapon.cls)?.name || x.weapon.cls}</span><small>Có thể rơi từ nay về sau, nhất là trong ít ngày đầu.</small></div>
                      </div>
                    )}
                  </div>
                ))}
                {D.dailyPacks().filter((x) => x.chronicle).length === 0 && <p className="secret">Chương đầu tiên chưa được viết. Hãy quay lại sau.</p>}
              </div>
            )}
            {codex === 'bio' && (
              <div>
                <h2>{p.name}{p.dao ? ` · ${p.dao}` : ''}</h2>
                <div className="chips"><span className="chip">{C.ORIGINS[p.origin].n}</span>{p.linh.map((e) => <ElChip key={e} el={e} />)}<span className="chip">{C.PERS[p.pers].n}</span></div>
                {p.bio ? (<>
                  {p.bio.bio.split(/\n\s*\n/).map((t, i) => <p key={i}>{t}</p>)}
                  <p className="motto">“{p.bio.motto}”</p>
                  <p className="secret">Bí mật: {p.bio.secret}</p>
                </>) : <p className="secret">{story?.enabled ? 'Thiên Đạo đang viết tiểu sử cho ngươi…' : 'Chưa bật AI viết truyện (thiếu khóa TUTIEN_ONLINE_AI_KEY trong .env.local).'}</p>}
                {(p.chapters || []).slice().sort((a, b) => a.realm - b.realm).map((c) => <div key={c.realm} className="chap"><h3>{C.REALMS[c.realm]}</h3><p>{c.text}</p></div>)}
              </div>
            )}
            {codex === 'story' && (
              <div>
                <h2>{(lore as any).worldName}</h2><p className="tag">{(lore as any).tagline}</p>
                {(lore as any).prologue.map((t: string, i: number) => <p key={i}>{t}</p>)}
                <h3>Mối họa</h3><p>{(lore as any).threat}</p>
                {(lore as any).eras.map((e: any) => <div key={e.name} className="chap"><h3>{e.name}</h3><p>{e.text}</p></div>)}
              </div>
            )}
            {codex === 'world' && (
              <div>
                <h3>Vùng đất</h3>{(lore as any).regions.map((r: any) => <p key={r.name}><b>{r.name}.</b> {r.text}</p>)}
                <h3>Thế lực</h3>{(lore as any).factions.map((r: any) => <p key={r.name}><b>{r.name}.</b> {r.text}</p>)}
                <h3>Tám hệ</h3>{(lore as any).elements.map((r: any) => <p key={r.element}><b>{r.element}.</b> {r.text}</p>)}
                <h3>Cảnh giới</h3>{(lore as any).realms.map((r: any) => <p key={r.realm}><b>{r.realm}.</b> {r.text}</p>)}
              </div>
            )}
            <button className="btn big" onClick={() => setCodex(null)}>Đóng</button>
          </div>
        </div>
      )}

      <ItemPopup st={st} eqx={eqx} />
      <PetPopup st={st} eqx={eqx} />
      {!rep && !stage && p.prologueSeen && !modal && !eqx.sel && eqx.petSel === null && <PetHatch st={st} eqx={eqx} />}
      {zoneOpen && <ZoneModal st={st} act={act} onClose={() => setZoneOpen(false)} />}
      {breakOpen && bott && <BreakModal st={st} onBreak={doBreak} onClose={() => setBreakOpen(false)} onLater={st.decision?.kind === 'break' ? () => { setBreakOpen(false); act('decide', { id: st.decision!.id, choice: 'later' }); } : undefined} />}
      {st.decision && !rep && !stage && p.prologueSeen && <DecisionBar st={st} act={act} onOpenBreak={() => setBreakOpen(true)} />}
      {taming && !st.decision && !rep && !modal && !!st.tames?.length && <DecisionBar st={st} act={act} ask={st.tames[0]} onOpenBreak={() => setBreakOpen(true)} onClose={() => setTaming(false)} />}
      {TOWER_ON && modal === 'tower' && <TowerModal st={st} act={act} onClose={() => setModal(null)} onGear={(w) => openWin(w)} />}
      {modal === 'fates' && <FatesModal st={st} act={act} onClose={() => setModal(null)} />}
      {modal === 'week' && <WeekModal st={st} act={act} onClose={() => setModal(null)} />}
      {modal === 'arts' && <Window title="Thần Thông" icon="bolt" info={HELP.arts()} wide onClose={() => setModal(null)}><ArtsPanel st={st} act={act} /></Window>}
      {modal === 'pen' && <Window title="Linh Thú" icon="paw" sub={`${st.beasts.length}/${st.caps.pen} Linh Thú`} info={HELP.pen(st.caps.party)} wide onClose={() => setModal(null)}><PenPanel st={st} act={act} say={say} zooLocked={guest ? () => setAiLock('Linh Thú Viên') : undefined} /></Window>}
      {modal === 'dex' && <Window title="Sưu Tập" icon="book" sub={dexTab === 'thu' ? `Linh Thú Đồ Giám · đã gặp ${seenSpecies}/${speciesAll.length} loài` : dexTab === 'di' ? 'Album Dị Biến' : dexTab === 'sung' ? 'Tâm Họa Lục' : 'Album Pháp Khí'} info={HELP.dex(dexTab)} wide onClose={() => setModal(null)}>
        <div className="dexTabs"><Seg<'thu' | 'di' | 'khi' | 'sung'> label="Sưu Tập" value={dexTab} onChange={setDexTab} options={[{ v: 'thu', label: 'Linh Thú' }, { v: 'sung', label: 'Linh Sủng' }, { v: 'di', label: 'Dị Biến' }, { v: 'khi', label: 'Pháp Khí' }]} /></div>
        {dexTab === 'sung' && <PetAlbum st={st} />}
        {dexTab === 'di' && <MutAlbum st={st} />}
        {dexTab === 'khi' && <ItemAlbum st={st} />}
        {dexTab === 'thu' && <>
            <div className="dexList">
              {speciesAll.map((s) => {
                const e = st.best[s.id], seen = !!(e && e.seen > 0);
                const open = () => { if (seen) zoomRef.current?.({ kind: 'species', id: s.id, text: (lore as any).beasts[s.id] || D.legendOf(s.id), best: e }); };
                return (
                  <button key={s.id} type="button" className={`dexRow ${seen ? '' : 'unseen'}`} disabled={!seen} onClick={open} aria-label={seen ? `Xem ${s.name}` : `${s.name}: chưa gặp`}>
                    <span className="dexThumb"><Img src={C.monsterArt(s.id, false, true)} className="fill" fb={<ElIcon el={s.el[0]} size={24} />} /></span>
                    <span className="dexMain">
                      <b>{seen ? s.name : '???'}</b>
                      <small>{seen ? `Gặp ${e.seen} · Thu ${e.tamed}${e.mutSeen ? ` · ✦ Dị Biến ${e.mutSeen}` : ''}` : 'Chưa gặp'}</small>
                    </span>
                    {seen && <span className="dexEl">{s.el.map((x) => <ElIcon key={x} el={x} size={16} />)}</span>}
                  </button>
                );
              })}
            </div>
        </>}
      </Window>}
      {aiLock && (
        <Window title={aiLock} icon="lock" onClose={() => setAiLock(null)}>
          <div className="guestGuide">
            <p><b>{aiLock}</b> dùng AI để vẽ riêng cho ngươi nên chỉ mở cho tài khoản đã <b>liên kết email</b>.</p>
            <p>Liên kết email miễn phí, giữ nguyên tiến trình, và mở mọi tính năng AI: vẽ nhân vật theo trang bị, Linh Thú Viên, Tiên Dung Họa Quán.</p>
            <div className="rerow"><button className="btn hot" onClick={() => { setAiLock(null); setLinkOpen(true); }}>Liên kết email</button><button className="btn" onClick={() => setAiLock(null)}>Để sau</button></div>
          </div>
        </Window>
      )}
      {linkOpen && <LinkEmailModal onClose={() => setLinkOpen(false)} onLinked={(em) => { setUser({ ...user, email: em, guest: false }); setLinkOpen(false); if (saveTimer.current) clearTimeout(saveTimer.current); toast('Đã liên kết email. Thiên Đạo đang định đoạt số mệnh riêng cho ngươi…', true); setTimeout(() => window.location.reload(), 900); }} />}
      {modal === 'dao' && <DaoModal dao={p.dao} email={guest ? 'khách (chưa liên kết email)' : email} onClose={() => setModal(null)} />}
      {modal === 'purity' && <PurityModal st={st} onClose={() => setModal(null)} />}
      {modal === 'title' && <TitleModal title={p.title} hist={p.titleHist} onClose={() => setModal(null)} />}
      {modal === 'market' && <MarketModal st={st} act={act} onClose={() => setModal(null)} />}
      {modal === 'jobs' && <JobsScreen st={st} act={act} onClose={() => setModal(null)} />}
      {modal === 'raid' && <RaidScreen st={st} act={act} onClose={() => setModal(null)} />}
      {modal === 'settings' && <SettingsModal st={st} act={act} onClose={() => setModal(null)} onCredits={() => setCredits(true)} onGuide={() => setReplay(true)} onBook={() => setBook(true)} />}
      {modal === 'daily' && <DailyModal st={st} onClose={() => setModal(null)} onLore={() => setCodex('daily')} />}
      {modal === 'alchemy' && <AlchemyModal st={st} act={act} onClose={() => setModal(null)} />}
      {MARKET_ON && modal === 'night' && <NightMarketModal st={st} act={act} onClose={() => setModal(null)} />}
      {modal === 'rank' && <RankingModal onClose={() => setModal(null)} />}
      {modal === 'odds' && <OddsModal st={st} onClose={() => setModal(null)} />}
      {rep && p.prologueSeen && <ReportModal rep={rep} title="Chào mừng trở lại" st={st} onDaily={() => setModal('daily')} onClose={() => ack(rep.id)} />}
      {credits && <Credits onClose={() => setCredits(false)} />}
    </div>
    </ZoomProvider>
    </GenCtx.Provider>
  );
}
