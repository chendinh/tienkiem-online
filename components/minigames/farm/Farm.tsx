'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as PE, type ReactNode } from 'react';
import * as F from '@/lib/farm';
import { SPECIES } from '@/lib/content';
import { BEAST, SCENE } from './art';
import { FarmGame, type Hud } from './game';

// Nông Trại Tu Tiên: buttons, panels and the save. The land and the fights are one canvas (game.ts). The save stays in this browser.
const SAVE = 'tutien-nt-save';
type Panel = 'chest' | 'shop' | 'bed' | 'gate' | 'bag' | 'beasts' | 'help' | null;
type Caught = { sp: string; mut: boolean; how: 'new' | 'same' | 'full' };
export type FarmProps = { base?: string; back?: ReactNode; sound?: (n: string) => void; wake?: () => void };
const read = (): F.Farm | null => { try { return F.readFarm(JSON.parse(localStorage.getItem(SAVE) || 'null')); } catch { return null; } };
const write = (s: F.Farm) => { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch {} };
const fmt = (n: number) => n.toLocaleString('vi-VN');
const clock = (m: number) => `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;

export function Farm({ base = '/art/pixel', back, sound, wake }: FarmProps) {
  const [st, setSt] = useState<F.Farm | null>(null), [ready, setReady] = useState(false), [, redraw] = useState(0);
  const [hud, setHud] = useState<Hud | null>(null), [panel, setPanel] = useState<Panel>(null), [say, setSay] = useState<{ id: number; text: string; icon?: string } | null>(null);
  const [caught, setCaught] = useState<Caught | null>(null), [morning, setMorning] = useState<F.Morning | null>(null);
  const cv = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), game = useRef<FarmGame | null>(null), nub = useRef<HTMLDivElement>(null), pad = useRef<{ id: number; x: number; y: number } | null>(null), seq = useRef(0), snd = useRef(sound);
  snd.current = sound;
  useEffect(() => { setSt(read()); setReady(true); }, []);
  const begin = (sex: 'm' | 'f') => { wake?.(); const s = F.newFarm(sex); write(s); setSt(s); };

  useEffect(() => {
    if (!st || !cv.current) return;
    let late = 0; const save = () => { if (!late) late = window.setTimeout(() => { late = 0; write(st); }, 800); };
    const tell = (text: string, icon?: string) => { const id = ++seq.current; setSay({ id, text, icon }); setTimeout(() => setSay((s) => s?.id === id ? null : s), 2600); };
    const night = (faint: boolean) => { const m = F.sleep(st, faint); write(st); setMorning(m); };
    const g = new FarmGame(cv.current, st, base, { hud: setHud, panel: (p) => setPanel(p), say: tell, caught: (sp, mut, how) => setCaught({ sp, mut, how }), faint: () => { g.paused = true; night(true); }, save, sound: (n) => snd.current?.(n) });
    game.current = g; (window as unknown as { __farm?: FarmGame }).__farm = g; g.start().then(() => { g.paused = false; });
    const fit = () => g.fit(), flush = () => write(st), hide = () => { if (document.hidden) { g.clearInput(); write(st); } };
    addEventListener('resize', fit); addEventListener('pagehide', flush); document.addEventListener('visibilitychange', hide);
    return () => { g.stop(); clearTimeout(late); write(st); removeEventListener('resize', fit); removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', hide); };
  }, [st, base]);

  const open = !!(panel || caught || morning);
  useEffect(() => { const g = game.current; if (!g || !hud) return; g.paused = open; if (open) { g.clearInput(); if (nub.current) nub.current.style.opacity = '0'; pad.current = null; } }, [open, hud]);
  const show = (p: Panel) => { game.current?.clearInput(); setPanel(p); };
  const close = () => { game.current?.refreshPals(); game.current?.check(); setPanel(null); };
  const touch = () => { if (st) { write(st); game.current?.push(); redraw((n) => n + 1); } };
  const sleep = () => { if (!st) return; const m = F.sleep(st); write(st); setPanel(null); setMorning(m); snd.current?.('chime'); };
  const wakeUp = () => { setMorning(null); game.current?.wake(); game.current?.check(); };

  // the stick appears where the thumb lands, anywhere on the picture
  const down = (e: PE) => { if (open || pad.current) return; wake?.(); pad.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); const n = nub.current!; n.style.opacity = '1'; n.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; (n.firstChild as HTMLElement).style.transform = ''; };
  const move = (e: PE) => { const d = pad.current; if (!d || d.id !== e.pointerId) return; let x = e.clientX - d.x, y = e.clientY - d.y; const m = Math.hypot(x, y), R = 38; if (m > R) { x *= R / m; y *= R / m; if (m > R * 1.7) { d.x = e.clientX - x * 1.7; d.y = e.clientY - y * 1.7; nub.current!.style.transform = `translate(${d.x}px, ${d.y}px)`; } } (nub.current!.firstChild as HTMLElement).style.transform = `translate(${x}px, ${y}px)`; game.current?.setStick(x / R, y / R); };
  const up = (e: PE) => { if (pad.current?.id !== e.pointerId) return; pad.current = null; game.current?.setStick(0, 0); nub.current!.style.opacity = '0'; };
  useEffect(() => {
    const K: Record<string, string> = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
    const on = (e: KeyboardEvent) => {
      const g = game.current; if (!g) return; const isDown = e.type === 'keydown';
      if (open) { if (isDown && e.code === 'Escape' && panel) close(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (K[e.code]) { g.key(K[e.code], isDown); e.preventDefault(); } else if (e.code === 'Space' || e.code === 'KeyJ') { if (!e.repeat) { wake?.(); g.hold(isDown); } e.preventDefault(); } else if (isDown && !e.repeat) { if (e.code === 'KeyK') g.skill(); if (e.code === 'KeyL' || e.code === 'ShiftLeft') g.dash(); if (e.code === 'KeyI') g.throwPhu(); if (e.code === 'KeyB') show('bag'); }
    };
    addEventListener('keydown', on); addEventListener('keyup', on); return () => { removeEventListener('keydown', on); removeEventListener('keyup', on); };
  });
  const hold = (on: boolean) => (e: PE) => { e.preventDefault(); if (on) { wake?.(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } game.current?.hold(on); };
  const tap = (f: () => void) => (e: PE) => { e.preventDefault(); f(); };

  const ctx: Ctx = { base, st: st!, touch, close, game };
  if (!ready) return <main className="nt" />;
  if (!st) return (
    <main className="nt nt-first"><div className="nt-back">{back}</div>
      <h1>Nông Trại<br />Tu Tiên</h1><p>Trồng linh thảo, nuôi linh thú, vào rừng diệt yêu.</p>
      <div className="nt-pair">{(['m', 'f'] as const).map((s) => <button key={s} type="button" onClick={() => begin(s)}><Hero base={base} row={s === 'm' ? 0 : 1} /><b>{s === 'm' ? 'Nam tu' : 'Nữ tu'}</b></button>)}</div>
      <div className="nt-parade" aria-hidden="true">{['tho', 'ho', 'loc', 'bachho', 'thienloi', 'phuong', 'quy'].map((s) => <Beast key={s} base={base} name={s} go />)}</div>
    </main>
  );
  const h = hud, q = F.QUESTS[st.quest], wild = h?.mode === 'wild';
  return (
    <main className={`nt${wild ? ' wild' : ''}`}>
      <div ref={stage} className="nt-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><canvas ref={cv} /></div>
      <div ref={nub} className="nt-stick" aria-hidden="true"><i /></div>
      {h && <>
        <header className="nt-top">
          <div className="nt-line"><div className="nt-back">{back}</div>
            {wild ? <span className="nt-chip">{F.regionOf(h.floor).name} · Tầng {h.floor}</span> : <span className="nt-chip">{F.SEASONS[F.seasonOf(h.day)]} {F.dayOf(h.day)} · {clock(h.min)}{h.rain ? ' · Mưa' : ''}</span>}
            <span className="nt-chip gold"><Icon base={base} id="vang" s={1} />{fmt(h.gold)}</span></div>
          <div className="nt-bars"><b>Lv{h.lv}</b><Bar c="#ff5a6a" v={h.hp} m={h.maxHp} t="Sinh lực" />{!wild && <Bar c="#8ce07a" v={h.en} m={h.maxEn} t="Thể lực" />}<Bar c="#ffd35e" v={h.xp} m={100} t="Kinh nghiệm" bare /></div>
          {h.lord ? <div className="nt-lord"><b>{h.lord.name}</b><span><i style={{ transform: `scaleX(${h.lord.hp})` }} /></span></div>
            : wild ? <p className="nt-quest">{h.open ? 'Cổng đã mở ở phía bắc' : `Còn ${h.left} yêu thú`}</p> : q && <p className="nt-quest">{q.text} <b>{Math.min(q.n, st.done[q.k] || 0)}/{q.n}</b></p>}
        </header>
        <nav className="nt-side">
          <button type="button" aria-label="Túi đồ" onClick={() => show('bag')}><Icon base={base} id="hat" /><small>Túi</small></button>
          <button type="button" aria-label="Linh thú" onClick={() => show('beasts')}><Icon base={base} id="tim" /><small>Thú</small></button>
          {wild ? <button type="button" aria-label="Về nông trại" onClick={() => game.current?.home()}><Icon base={base} id="build:house" /><small>Về</small></button> : <button type="button" aria-label="Hướng dẫn" onClick={() => show('help')}><em>?</em><small>Giúp</small></button>}
        </nav>
        <div className="nt-pad">
          {wild && <>
            <button type="button" className="nt-b k1" aria-label="Kiếm khí" disabled={h.cdSkill > 0} onPointerDown={tap(() => game.current?.skill())}><Fx base={base} n="blade_wave" /><small>{h.cdSkill > 0 ? Math.ceil(h.cdSkill) : 'Kiếm khí'}</small></button>
            <button type="button" className="nt-b k2" aria-label="Lướt" disabled={h.cdDash > 0} onPointerDown={tap(() => game.current?.dash())}><Fx base={base} n="swirl" /><small>Lướt</small></button>
            <button type="button" className={`nt-b k3${h.odds && h.phu ? ' hot' : ''}`} aria-label="Ném phù thu phục" onPointerDown={tap(() => game.current?.throwPhu())}><Icon base={base} id={[...F.PHU].reverse().find((f) => st.bag[f.id])?.id || 'phu0'} /><small>{h.odds && h.phu ? `${h.odds}%` : `Phù ${h.phu}`}</small></button>
            {!!st.bag.dan && h.hp < h.maxHp && <button type="button" className="nt-b k4" aria-label="Dùng Hồi Nguyên Đan" onPointerDown={tap(() => game.current?.heal())}><Icon base={base} id="dan" /><small>{st.bag.dan}</small></button>}
          </>}
          {!wild && h.act.kind === 'sow' && <button type="button" className="nt-b k3" aria-label="Chọn hạt giống" onClick={() => show('bag')}><Icon base={base} id={`h:${(F.readySeed(st) || st.seed).slice(2)}`} /><small>Đổi hạt</small></button>}
          <button type="button" className={`nt-b big${h.act.kind ? '' : ' off'}`} aria-label={h.act.label || 'Hành động'} onPointerDown={hold(true)} onPointerUp={hold(false)} onPointerCancel={hold(false)} onContextMenu={(e) => e.preventDefault()}>{h.act.icon && <Icon base={base} id={h.act.icon === 'nha' ? 'build:house' : h.act.icon === 'hom' ? 'build:chest' : h.act.icon} s={2} />}<b>{h.act.label || 'Đi dạo'}</b></button>
        </div>
      </>}
      {say && <div key={say.id} className="nt-say" role="status">{say.icon && <Icon base={base} id={say.icon} s={1} />}<span>{say.text}</span></div>}
      {panel === 'bag' && <Bag {...ctx} wild={wild} />}{panel === 'chest' && <Chest {...ctx} />}{panel === 'shop' && <Shop {...ctx} />}{panel === 'beasts' && <Beasts {...ctx} />}{panel === 'help' && <Help {...ctx} onNew={() => { game.current?.stop(); try { localStorage.removeItem(SAVE); } catch {} setPanel(null); setHud(null); setSt(null); }} />}
      {panel === 'bed' && <Box title="Nhà tranh" close={close}><p>Ngủ tới sáng mai. Thể lực và sinh lực hồi đầy, linh thảo đã tưới lớn thêm một ngày.</p>{F.chestValue(st) > 0 && <p>Hòm Giao đang có <b>{fmt(F.chestValue(st))}</b> vàng, sáng mai nhận.</p>}<button type="button" className="nt-btn hot" onClick={sleep}>Đi ngủ</button></Box>}
      {panel === 'gate' && <Box title="Yêu Lâm" close={close}><p>Hạ hết yêu thú thì cổng mở sang tầng sau. Cứ 5 tầng có một chúa tể.</p><div className="nt-floors">{Array.from({ length: Math.floor(st.deep / 5) + 1 }, (_, i) => i * 5 + 1).reverse().map((f) => <button key={f} type="button" className="nt-btn" onClick={() => { setPanel(null); game.current?.enter(f); }}><b>Tầng {f}</b><small>{F.regionOf(f).name}</small></button>)}</div></Box>}
      {caught && <CaughtCard {...ctx} c={caught} done={() => { setCaught(null); game.current?.refreshPals(); }} />}
      {morning && <Dawn base={base} st={st} m={morning} go={wakeUp} />}
    </main>
  );
}

// ---------- small pictures cut from the sheets
type Ctx = { base: string; st: F.Farm; touch: () => void; close: () => void; game: React.RefObject<FarmGame | null> };
const cell = (url: string, x: number, y: number, w: number, h: number, W: number, H: number, s: number): CSSProperties => ({ width: w * s, height: h * s, backgroundImage: `url(${url})`, backgroundPosition: `${-x * s}px ${-y * s}px`, backgroundSize: `${W * s}px ${H * s}px` });
function Icon({ base, id, s = 1.5 }: { base: string; id: string; s?: number }) {
  const [k, v] = id.split(':'); if (k === 'build') { const r = SCENE.build[v], z = v === 'house' ? .28 * s : s; return <i className="nt-px" style={cell(`${base}/build.png`, r[0], r[1], r[2], r[3], 240, 104, z)} />; }
  if (k === 'h' || k === 'H') return <i className={`nt-px${k === 'H' ? ' rare' : ''}`} style={cell(`${base}/herbs.png`, 54, SCENE.herbs.indexOf(v) * 26, 18, 26, 72, 260, s * .85)} />;
  return <i className="nt-px" style={cell(`${base}/items.png`, SCENE.items.indexOf(k === 's' ? 'hat' : k === 'e' ? v : id) * 20, 0, 20, 20, SCENE.items.length * 20, 20, s)} />;
}
// A seed is its bag with the herb it grows into
const Seed = ({ base, id }: { base: string; id: string }) => <span className="nt-seed"><Icon base={base} id={id} s={2} /><Icon base={base} id={`h:${id.slice(2)}`} s={1} /></span>;
function Fx({ base, n }: { base: string; n: string }) { const u = `url(${base}/fx.png)`, at = `${-SCENE.fx.indexOf(n) * 36}px 0`, size = `${SCENE.fx.length * 36}px 36px`; return <i className="nt-px fx" style={{ width: 36, height: 36, WebkitMaskImage: u, maskImage: u, WebkitMaskPosition: at, maskPosition: at, WebkitMaskSize: size, maskSize: size, maskMode: 'luminance' } as CSSProperties} />; }
function Hero({ base, row }: { base: string; row: number }) { return <i className="nt-px nt-hero" style={{ backgroundImage: `url(${base}/hero.png)`, backgroundPositionY: -row * 104, '--w': '72px' } as CSSProperties} />; }
function Beast({ base, name, go, s = 2, dim }: { base: string; name: string; go?: boolean; s?: number; dim?: boolean }) { const m = BEAST[name]; return <i className={`nt-px nt-beast${go ? ' go' : ''}${dim ? ' dim' : ''}`} style={{ width: m[0] * s, height: m[1] * s, backgroundImage: `url(${base}/beasts/${name}.png)`, backgroundSize: `${m[0] * 8 * s}px ${m[1] * s}px`, '--f': `${-m[0] * s}px` } as CSSProperties} />; }
const Bar = ({ c, v, m, t, bare }: { c: string; v: number; m: number; t: string; bare?: boolean }) => <span className={`nt-bar${bare ? ' bare' : ''}`} role="img" aria-label={`${t} ${v}/${m}`}><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, v / m))})`, background: c }} />{!bare && <small>{v}</small>}</span>;
function Box({ title, close, children, wide }: { title: string; close?: () => void; children: ReactNode; wide?: boolean }) {
  return <div className="nt-veil" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) close?.(); }}><section className={`nt-box${wide ? ' wide' : ''}`}><header><h2>{title}</h2>{close && <button type="button" aria-label="Đóng" onClick={close}>×</button>}</header><div className="nt-body">{children}</div></section></div>;
}
const order = ['h', 'H', 's', 'e']; const sorted = (m: Record<string, number>) => Object.keys(m).sort((a, b) => (order.indexOf(a.split(':')[0]) + 9) % 9 - (order.indexOf(b.split(':')[0]) + 9) % 9 || a.localeCompare(b));

function Bag({ base, st, touch, close, game, wild }: Ctx & { wild: boolean }) {
  const season = F.seasonOf(st.day), seeds = sorted(st.bag).filter((k) => k[0] === 's'), rest = sorted(st.bag).filter((k) => !k.startsWith('s:'));
  return <Box title="Túi đồ" close={close} wide>
    <h3>Hạt giống</h3>{seeds.length ? <div className="nt-grid">{seeds.map((k) => { const h = F.herbOf(k.slice(2)), ok = F.grows(h, season); return <button key={k} type="button" className="nt-cell" aria-pressed={st.seed === k} disabled={!ok} onClick={() => { st.seed = k; touch(); if (!wild) close(); }}><Seed base={base} id={k} /><b>{h.name}</b><small>{ok ? `${h.days} ngày` : `Mùa ${F.SEASONS[h.season]}`}</small><em>{st.bag[k]}</em></button>; })}</div> : <p className="nt-none">Chưa có hạt nào</p>}
    <h3>Vật phẩm</h3>{rest.length ? <div className="nt-grid">{rest.map((k) => <button key={k} type="button" className="nt-cell" disabled={k !== 'dan' || st.hp >= F.maxHp(st)} onClick={() => { game.current?.heal(); touch(); }}><Icon base={base} id={k} s={2} /><b>{F.itemName(k)}</b>{k === 'dan' && <small>Chạm để dùng</small>}<em>{st.bag[k]}</em></button>)}</div> : <p className="nt-none">Trống</p>}
  </Box>;
}
function Chest({ base, st, touch, close }: Ctx) {
  const have = sorted(st.bag).filter((k) => F.sellPrice(k) > 0), herbs = have.filter((k) => k[0] === 'h' || k[0] === 'H');
  return <Box title="Hòm Giao" close={close} wide><p>Bỏ vào hôm nay, sáng mai nhận vàng.</p>
    {have.length ? <div className="nt-grid">{have.map((k) => <button key={k} type="button" className="nt-cell" onClick={() => { F.toChest(st, k, 1); touch(); }}><Icon base={base} id={k} s={2} /><b>{F.itemName(k)}</b><small>{F.sellPrice(k)} vàng</small><em>{st.bag[k]}</em></button>)}</div> : <p className="nt-none">Trong túi chưa có gì để giao</p>}
    {herbs.length > 0 && <button type="button" className="nt-btn hot" onClick={() => { for (const k of herbs) F.toChest(st, k, 9999); touch(); }}>Giao hết linh thảo</button>}
    <p className="nt-sum">Trong hòm: <b>{fmt(F.chestValue(st))}</b> vàng</p></Box>;
}
function Shop({ base, st, touch, close }: Ctx) {
  const [tab, setTab] = useState(0), season = F.seasonOf(st.day); const line = (id: string, name: string, note: string, n: number, pic: ReactNode, lock = '') => { const c = F.shopPrice(id) * n; return <div key={id + n} className="nt-row">{pic}<div><b>{name}</b><small>{note}</small></div><button type="button" className="nt-btn" disabled={!!lock || st.gold < c} onClick={() => { F.buy(st, id, n); touch(); }}>{lock || <><Icon base={base} id="vang" s={1} />{fmt(c)}</>}</button></div>; };
  return <Box title="Tiệm" close={close} wide><p className="nt-sum"><Icon base={base} id="vang" s={1} /> <b>{fmt(st.gold)}</b> vàng</p>
    <div className="nt-tabs" role="tablist">{['Hạt giống', 'Phù, đan', 'Nâng cấp'].map((t, i) => <button key={t} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)}>{t}</button>)}</div>
    {tab === 0 && F.HERBS.filter((h) => !h.found && F.grows(h, season)).map((h) => line(`s:${h.id}`, `${h.name} ×5`, `${h.days} ngày chín, bán ${h.sell}${h.again ? ', ra quả nhiều lần' : ''}`, 5, <Icon base={base} id={`h:${h.id}`} s={1.6} />, st.lv < h.lv ? `Lv${h.lv}` : ''))}
    {tab === 1 && <>{F.PHU.map((f) => line(f.id, f.name, f.mul === 1 ? 'Thu phục yêu thú' : `Dễ thu phục gấp ${String(f.mul).replace('.', ',')}`, 1, <Icon base={base} id={f.id} s={2} />, st.lv < f.lv ? `Lv${f.lv}` : ''))}{line('dan', F.DAN.name, 'Hồi nửa sinh lực', 1, <Icon base={base} id="dan" s={2} />)}</>}
    {tab === 2 && (Object.keys(F.UPGRADES) as F.Tool[]).map((t) => { const u = F.UPGRADES[t], lv = st.tools[t], c = F.nextCost(st, t); return <div key={t} className="nt-row"><Icon base={base} id={t === 'chuong' ? 'build:post' : t} s={2} /><div><b>{u.name} {lv}{c ? ` → ${lv + 1}` : ''}</b><small>{c ? u.note[lv] : `${u.note[lv - 1]}, cao nhất`}</small>{c && <small className="nt-cost">{[['go', c.go, st.bag.go || 0, 'gỗ'], ['da', c.da, st.bag.da || 0, 'đá'], ['e', c.e, F.essences(st), 'tinh']].filter((x) => x[1]).map((x) => <span key={x[0] as string} className={(x[2] as number) < (x[1] as number) ? 'no' : ''}>{x[2]}/{x[1]} {x[3]}</span>)}</small>}</div>{c && <button type="button" className="nt-btn" disabled={!F.canUp(st, t)} onClick={() => { F.upgrade(st, t); touch(); }}><Icon base={base} id="vang" s={1} />{fmt(c.gold)}</button>}</div>; })}
  </Box>;
}
function Beasts({ base, st, touch, close }: Ctx) {
  const [tab, setTab] = useState(0), [pick, setPick] = useState(st.mate || st.beasts[0]?.id || 0), [mut, setMut] = useState(false), [sure, setSure] = useState(false), b = st.beasts.find((x) => x.id === pick), got = useMemo(() => SPECIES.filter((s) => st.seen[s.id + (mut ? '_mut' : '')] === 2).length, [st.seen, mut]);
  return <Box title="Linh thú" close={close} wide><div className="nt-tabs" role="tablist">{[`Chuồng ${st.beasts.length}/${F.penRoom(st)}`, 'Đồ giám'].map((t, i) => <button key={t} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)}>{t}</button>)}</div>
    {tab === 0 && (b ? <>
      <div className="nt-stand"><Beast base={base} name={b.sp + (b.mut ? '_mut' : '')} go s={3} /></div>
      <div className="nt-info"><b>{F.spOf(b.sp).name}{b.mut ? ' Dị Biến' : ''}</b><small>Cấp {b.lv} · {F.spOf(b.sp).el.join(', ')} · Công {F.beastAtk(b)}</small><small className="nt-love"><Icon base={base} id="tim" s={.8} /><Bar c="#f0506a" v={b.love} m={100} t="Thân thiết" bare /></small></div>
      <div className="nt-two"><button type="button" className="nt-btn hot" onClick={() => { st.mate = st.mate === b.id ? 0 : b.id; touch(); }}>{st.mate === b.id ? 'Cho về chuồng' : 'Cho đi theo'}</button><button type="button" className="nt-btn" onClick={() => { if (!sure) { setSure(true); return; } F.release(st, b.id); setSure(false); setPick(st.beasts[0]?.id || 0); touch(); }}>{sure ? 'Thả thật?' : 'Thả đi'}</button></div>
      <div className="nt-grid small">{st.beasts.map((x) => <button key={x.id} type="button" className="nt-cell" aria-pressed={x.id === pick} aria-label={F.spOf(x.sp).name} onClick={() => { setPick(x.id); setSure(false); }}><Beast base={base} name={x.sp + (x.mut ? '_mut' : '')} s={1} />{st.mate === x.id && <em>Theo</em>}</button>)}</div></>
      : <p className="nt-none">Chưa có con nào. Vào Yêu Lâm, đánh yếu một con rồi ném phù.</p>)}
    {tab === 1 && <><div className="nt-two"><p className="nt-sum">Đã thu phục <b>{got}/{SPECIES.length}</b></p><button type="button" className="nt-btn" aria-pressed={mut} onClick={() => setMut(!mut)}>{mut ? 'Xem bản thường' : 'Xem Dị Biến'}</button></div><div className="nt-grid small">{SPECIES.map((s) => { const n = s.id + (mut ? '_mut' : ''), k = st.seen[n]; return <div key={n} className={`nt-cell${k === 2 ? ' got' : ''}`}><Beast base={base} name={n} s={1} dim={k !== 2} /><small>{k ? s.name : '???'}</small></div>; })}</div></>}
  </Box>;
}
function Help({ close, onNew }: Ctx & { onNew: () => void }) {
  const [sure, setSure] = useState(false);
  return <Box title="Cách chơi" close={close}><ul>
    <li><b>Đi lại:</b> kéo ngón tay ở bất cứ đâu trên màn hình.</li><li><b>Nút lớn:</b> tự đổi theo chỗ đứng: cuốc, gieo, tưới, hái. Giữ nút và đi để làm liền tay.</li><li><b>Linh thảo</b> lớn khi được tưới trong ngày rồi ngủ qua đêm. Hết mùa thì cây trái mùa sẽ tàn.</li>
    <li><b>Yêu Lâm:</b> khi yêu thú hiện dấu ! là sắp đánh, hãy Lướt. Còn dưới nửa máu thì ném phù được.</li><li><b>Linh thú</b> đi theo sẽ đánh cùng. Con ở chuồng được vuốt ve thì sáng mai tặng Tinh.</li><li>Nửa đêm chưa ngủ thì ngất, hôm sau chỉ còn nửa thể lực.</li><li>Máy tính: WASD để đi, J đánh, K kiếm khí, L lướt, I ném phù.</li></ul>
    <button type="button" className="nt-btn" onClick={() => sure ? onNew() : setSure(true)}>{sure ? 'Xóa hết và chơi lại?' : 'Chơi lại từ đầu'}</button></Box>;
}
function CaughtCard({ base, st, c, done }: Ctx & { c: Caught; done: () => void }) {
  const sp = F.spOf(c.sp); return <div className="nt-veil" role="dialog" aria-modal="true" aria-label="Thu phục thành công"><section className="nt-box nt-caught"><div className="nt-rays" aria-hidden="true" /><div className="nt-stand"><Beast base={base} name={c.sp + (c.mut ? '_mut' : '')} go s={3.5} /></div><h2>{sp.name}{c.mut ? ' Dị Biến' : ''}</h2><p>{c.how === 'new' ? (st.beasts.length === 1 ? 'Linh thú đầu tiên. Nó sẽ đi theo và đánh cùng bạn.' : 'Đã về chuồng trong nông trại.') : c.how === 'same' ? 'Bạn đã có loài này. Con cũ được thêm kinh nghiệm và thân thiết.' : 'Chuồng đã đầy nên nó được thả đi, để lại ít vàng. Loài này vẫn vào đồ giám.'}</p><button type="button" className="nt-btn hot" onClick={done}>Tốt lắm</button></section></div>;
}
function Dawn({ base, st, m, go }: { base: string; st: F.Farm; m: F.Morning; go: () => void }) {
  const gifts = [...new Set(m.gifts)]; return <div className="nt-veil dawn" role="dialog" aria-modal="true" aria-label="Sáng mới"><section className="nt-box"><header><h2>{F.SEASONS[F.seasonOf(st.day)]}, ngày {F.dayOf(st.day)}</h2></header><div className="nt-body">
    {m.faint && <p>Bạn kiệt sức và được đưa về nhà. Hôm nay chỉ còn nửa thể lực.</p>}{m.season && <p>Đã sang mùa {F.SEASONS[F.seasonOf(st.day)]}.{m.died ? ` ${m.died} cây trái mùa đã tàn.` : ''}</p>}{m.rain && <p>Trời mưa, khỏi phải tưới.</p>}
    <ul className="nt-dawn">{m.gold > 0 && <li><Icon base={base} id="vang" /><span>Hòm Giao</span><b>+{fmt(m.gold)}</b></li>}{m.ripe > 0 && <li><Icon base={base} id="h:thanhlinh" /><span>Cây chờ hái</span><b>{m.ripe}</b></li>}{gifts.map((g) => <li key={g}><Icon base={base} id={g} /><span>Linh thú tặng {F.itemName(g)}</span><b>×{m.gifts.filter((x) => x === g).length}</b></li>)}</ul>
    <button type="button" className="nt-btn hot" onClick={go}>Ra ruộng</button></div></section></div>;
}
