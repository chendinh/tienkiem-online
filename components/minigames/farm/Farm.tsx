'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as PE, type ReactNode } from 'react';
import * as F from '@/lib/farm';
import { SPECIES } from '@/lib/content';
import { BEAST, SCENE, V } from './art';
import { Bloom, Field, TreeBox } from './Garden';
import { FarmGame, type Hud, type RunEnd } from './game';
import { FarmSound } from './sound';
import { Atlas, Lore, Talk, Title, type Place, type Stone } from './World';

// Nông Trại Tu Tiên: buttons, panels and the save. The land (game.ts) and the terraces over the clouds (sky.ts) are one canvas. The save stays in this browser.
const SAVE = 'tutien-nt-save', HUSH = 'tutien-nt-quiet', SONG = 'tutien-nt-music';
type Panel = 'chest' | 'shop' | 'bed' | 'gate' | 'bag' | 'beasts' | 'help' | 'pause' | 'map' | 'field' | 'tree' | null;
type Caught = { sp: string; mut: boolean; how: 'new' | 'same' | 'full' };
export type FarmProps = { base?: string; back?: ReactNode; sound?: (n: string) => void; wake?: () => void; muted?: () => boolean; hold?: (on: boolean) => void; songs?: () => boolean };   // hold: the page's own playlist waits while this is open; songs: whether the player has music on there
const read = (): F.Farm | null => { try { return F.readFarm(JSON.parse(localStorage.getItem(SAVE) || 'null')); } catch { return null; } };
const write = (s: F.Farm) => { s.at = Date.now(); try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch {} };
export const fmt = (n: number) => n.toLocaleString('vi-VN');
const clock = (m: number) => `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;

export function Farm({ base = '/art/pixel', back, sound, wake: stir, muted, hold: hush_, songs }: FarmProps) {
  const [st, setSt] = useState<F.Farm | null>(null), [ready, setReady] = useState(false), [, redraw] = useState(0);
  const [hud, setHud] = useState<Hud | null>(null), [panel, setPanel] = useState<Panel>(null), [say, setSay] = useState<{ id: number; text: string; icon?: string } | null>(null);
  const [learn, setLearn] = useState<{ ids: string[]; rest: boolean } | null>(null), [over, setOver] = useState<RunEnd | null>(null);
  const [caught, setCaught] = useState<Caught | null>(null), [morning, setMorning] = useState<F.Morning | null>(null), [place, setPlace] = useState<Place | null>(null), [talk, setTalk] = useState(''), [stone, setStone] = useState<Stone | null>(null), [bloom, setBloom] = useState('');
  const cv = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), game = useRef<FarmGame | null>(null), nub = useRef<HTMLDivElement>(null), pad = useRef<{ id: number; x: number; y: number; x0: number; y0: number; t: number; far: boolean } | null>(null), seq = useRef(0), snd = useRef(sound);
  const hush = useRef(false), [quiet, setQuiet] = useState(false), mum = useRef(false), [songless, setSongless] = useState(false), stay = useRef(hush_); stay.current = hush_; const ears = useRef<FarmSound | null>(null), deaf = useRef(muted); deaf.current = muted; snd.current = (n) => { if (!hush.current) sound?.(n); };
  const wake = () => { stir?.(); ears.current?.wake(); };
  useEffect(() => {
    try { hush.current = localStorage.getItem(HUSH) === '1'; } catch {} setQuiet(hush.current); try { const v = localStorage.getItem(SONG); mum.current = v ? v === '0' : songs?.() === false; } catch {} setSongless(mum.current); stay.current?.(true); const e = new FarmSound(() => hush.current || !!deaf.current?.(), () => mum.current); ears.current = e; const hide = () => e.rest(document.hidden); document.addEventListener('visibilitychange', hide);
    setSt(read()); setReady(true); return () => { document.removeEventListener('visibilitychange', hide); e.end(); stay.current?.(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const song = () => { mum.current = !mum.current; setSongless(mum.current); try { localStorage.setItem(SONG, mum.current ? '0' : '1'); } catch {} ears.current?.wake(); ears.current?.hear(); };
  const begin = (sex: 'm' | 'f') => { wake(); const s = F.newFarm(sex); write(s); setSt(s); };

  useEffect(() => {
    if (!st || !cv.current) return;
    let late = 0; const save = () => { if (!late) late = window.setTimeout(() => { late = 0; write(st); }, 800); };
    const tell = (text: string, icon?: string) => { const id = ++seq.current; setSay({ id, text, icon }); setTimeout(() => setSay((s) => s?.id === id ? null : s), 2600); };
    const back_ = F.away(st, Date.now()), fresh = st.been.length < 2 && (st.done.ship || 0) > 2; let card = 0;
    const g = new FarmGame(cv.current, st, base, { hud: setHud, panel: (p) => setPanel(p), say: tell, place: (p) => { setPlace({ ...p, id: ++seq.current }); clearTimeout(card); card = window.setTimeout(() => setPlace(null), p.first ? 4200 : 2400); }, talk: setTalk, lore: setStone, bloom: setBloom, caught: (sp, mut, how) => setCaught({ sp, mut, how }), learn: (ids, rest) => setLearn({ ids, rest }), over: (o) => setOver(o), save, sound: (n) => snd.current?.(n) }, ears.current!);
    game.current = g; (window as unknown as { __farm?: FarmGame }).__farm = g; g.start().then(() => { g.paused = false; if (back_) tell(`Lúc bạn đi vắng, ${back_} cây đã chín`, 'h:thanhlinh'); else if (fresh) tell('Vân Hải đã mở. Ra rìa đảo, bước lên mây để bay', 'vang'); });
    const fit = () => g.fit(), flush = () => write(st), hide = () => { if (document.hidden) { g.clearInput(); write(st); } };
    addEventListener('resize', fit); addEventListener('pagehide', flush); document.addEventListener('visibilitychange', hide);
    return () => { g.stop(); clearTimeout(late); clearTimeout(card); write(st); removeEventListener('resize', fit); removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', hide); };
  }, [st, base]);

  const open = !!(talk || stone || bloom || panel || caught || morning || learn || over);
  useEffect(() => { const g = game.current; if (!g || !hud) return; g.paused = open; if (open) { g.clearInput(); if (nub.current) nub.current.style.opacity = '0'; pad.current = null; } }, [open, hud]);
  const [deco, setDeco] = useState(false), arrange = (on: boolean) => { wake(); setDeco(on); game.current?.arrange(on); };
  const show = (p: Panel) => { game.current?.clearInput(); setPanel(p); };
  const close = () => { game.current?.refreshPals(); game.current?.check(); setPanel(null); };
  const touch = () => { if (st) { write(st); game.current?.push(); redraw((n) => n + 1); } };
  const sleep = () => { if (!st) return; const m = F.sleep(st); if (game.current) game.current.calm = 0; write(st); setPanel(null); setMorning(m); snd.current?.('chime'); };
  const wakeUp = () => { const b = morning?.born || []; setMorning(null); game.current?.wake(); if (b.length) game.current?.garden.arise(b); game.current?.check(); };

  // the stick appears where the thumb lands, anywhere on the picture
  const down = (e: PE) => { if (open || pad.current) return; wake(); pad.current = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), far: false }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); const n = nub.current!; n.style.opacity = '0'; n.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; (n.firstChild as HTMLElement).style.transform = ''; };
  const move = (e: PE) => { const d = pad.current; if (!d || d.id !== e.pointerId) return; let x = e.clientX - d.x, y = e.clientY - d.y; const m = Math.hypot(x, y), R = 34; if (!d.far) { if (m < 9) return; d.far = true; nub.current!.style.opacity = '1'; } if (m > R) { x *= R / m; y *= R / m; if (m > R * 1.7) { d.x = e.clientX - x * 1.7; d.y = e.clientY - y * 1.7; nub.current!.style.transform = `translate(${d.x}px, ${d.y}px)`; } } (nub.current!.firstChild as HTMLElement).style.transform = `translate(${x}px, ${y}px)`; game.current?.setStick(x / R, y / R); };
  const up = (e: PE) => { const d = pad.current; if (d?.id !== e.pointerId) return; if (!d.far && e.type === 'pointerup' && performance.now() - d.t < 450) { const r = stage.current!.getBoundingClientRect(); game.current?.tapAt(d.x0 - r.left, d.y0 - r.top); } pad.current = null; game.current?.setStick(0, 0); nub.current!.style.opacity = '0'; };
  useEffect(() => {
    const wild_ = () => game.current?.mode === 'sky';
    const K: Record<string, string> = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
    const on = (e: KeyboardEvent) => {
      const g = game.current; if (!g) return; const isDown = e.type === 'keydown';
      if (open) { if (isDown && e.code === 'Escape') { if (panel) close(); setTalk(''); setStone(null); } return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (K[e.code]) { g.key(K[e.code], isDown); e.preventDefault(); } else if (e.code === 'Space' || e.code === 'KeyJ') { if (!e.repeat) { wake(); g.hold(isDown); } e.preventDefault(); } else if (isDown && !e.repeat) { if (e.code === 'KeyB') show('bag'); if (e.code === 'KeyT' && !wild_() && !game.current?.roam.away) arrange(!deco); if (e.code === 'KeyM' && !wild_() && !deco) show('map'); }
    };
    addEventListener('keydown', on); addEventListener('keyup', on); return () => { removeEventListener('keydown', on); removeEventListener('keyup', on); };
  });
  const hold = (on: boolean) => (e: PE) => { e.preventDefault(); if (on) { wake(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } game.current?.hold(on); };
  const tap = (f: () => void) => (e: PE) => { e.preventDefault(); f(); };

  const ctx: Ctx = { base, st: st!, touch, close, game };
  if (!ready) return <main className="nt" />;
  if (!st) return (
    <main className="nt nt-first"><div className="nt-back">{back}</div>
      <h1>Nông Trại<br />Tu Tiên</h1><p>Trồng linh thảo, nuôi linh thú, ngự kiếm qua biển mây.</p>
      <div className="nt-pair">{(['m', 'f'] as const).map((s) => <button key={s} type="button" onClick={() => begin(s)}><Hero base={base} who={`${s}0`} /><b>{s === 'm' ? 'Nam tu' : 'Nữ tu'}</b></button>)}</div>
      <div className="nt-parade" aria-hidden="true">{['tho', 'ho', 'loc', 'bachho', 'thienloi', 'phuong', 'quy'].map((s) => <Beast key={s} base={base} name={s} go />)}</div>
    </main>
  );
  const h = hud, q = F.QUESTS[st.quest], wild = h?.mode === 'sky';
  return (
    <main className={`nt${wild ? ' wild' : ''}`}>
      <div ref={stage} className="nt-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><canvas ref={cv} /></div>
      <div ref={nub} className="nt-stick" aria-hidden="true"><i /></div>
      {h && <>
        <header className="nt-top">
          <div className="nt-line"><div className="nt-back">{back}</div>
            {wild ? <span className="nt-chip">{F.regionOf(h.floor).name} {h.room}/{F.ROOMS}</span> : <span className="nt-chip">{F.SEASONS[F.seasonOf(h.day)]} {F.dayOf(h.day)} · {clock(h.min)}{h.rain ? ' · Mưa' : ''}</span>}
            <span className="nt-chip gold"><Icon base={base} id="vang" s={1} />{fmt(h.gold)}</span></div>
          {wild ? <div className="nt-bars"><b>Ngộ {h.step}</b><Bar c="#a4e4ff" v={h.stepPct} m={100} t="Cảm ngộ" bare /></div> : <div className="nt-bars"><b>Lv{h.lv}</b><Bar c="#ffd35e" v={h.xp} m={100} t="Kinh nghiệm" bare />{h.aura > 0 && <b className="nt-aura">Linh khí {h.aura}</b>}</div>}
          {h.lord ? <div className="nt-lord"><b>{h.lord.name}</b><span><i style={{ transform: `scaleX(${h.lord.hp})` }} /></span></div>
            : wild ? <p className="nt-quest">{h.open ? h.room === F.REST ? 'Nghỉ chân bên lư hương' : 'Cổng đã mở' : `Còn ${h.left} yêu thú`}</p> : h.away && h.note && st.quest !== 4 && st.quest !== 5 && st.quest !== 6 ? <p className="nt-quest">{h.note}</p> : q && <p className="nt-quest">{q.text} <b>{Math.min(q.n, st.done[q.k] || 0)}/{q.n}</b></p>}
        </header>
        <nav className="nt-side">
          {wild ? <><button type="button" aria-label="Tạm dừng" onClick={() => show('pause')}><em>II</em><small>Dừng</small></button>
            {!!st.bag.dan && h.hp < h.maxHp && <button type="button" aria-label="Dùng Hồi Nguyên Đan" onClick={() => game.current?.sky.potion()}><Icon base={base} id="dan" /><small>{st.bag.dan}</small></button>}</>
            : <><button type="button" aria-label="Túi đồ" onClick={() => show('bag')}><Icon base={base} id="hat" /><small>Túi</small></button>
              <button type="button" aria-label="Linh thú" onClick={() => show('beasts')}><Icon base={base} id="tim" /><small>Thú</small></button>
              {!deco && <button type="button" aria-label="Bản đồ Vân Hải" onClick={() => show('map')}><Icon base={base} id="map" /><small>Bản đồ</small></button>}
              {(!h.away || deco) && <button type="button" aria-label="Trang trí nông trại" aria-pressed={deco} onClick={() => arrange(!deco)}><Icon base={base} id="build:bonsai" s={.8} /><small>{deco ? 'Xong' : 'Bày'}</small></button>}
              <button type="button" aria-label="Hướng dẫn" onClick={() => show('help')}><em>?</em><small>Giúp</small></button></>}
        </nav>
        {!wild && deco && <Tray base={base} st={st} ghost={h.ghost} take={(k) => game.current?.take(k)} put={() => { game.current?.put(); touch(); }} stow={() => game.current?.stow()} />}
        {!wild && !deco && <div className="nt-pad">
          <button type="button" className={`nt-b big${h.act.kind === 'sit' || h.act.kind === 'up' || !h.act.kind ? ' off' : ''}`} aria-label={h.act.label || 'Hành động'} onPointerDown={hold(true)} onPointerUp={hold(false)} onPointerCancel={hold(false)} onContextMenu={(e) => e.preventDefault()}>{h.act.icon === 'sit' ? <Sit base={base} who={`${st.sex}${st.fit}`} /> : h.act.icon && <Icon base={base} id={h.act.icon === 'nha' ? 'build:house' : h.act.icon === 'hom' ? 'build:chest' : h.act.icon} s={2} />}<b>{h.act.label || 'Đi dạo'}</b></button>
        </div>}
      </>}
      {say && <div key={say.id} className="nt-say" role="status">{say.icon && <Icon base={base} id={say.icon} s={1} />}<span>{say.text}</span></div>}
      {panel === 'bag' && <Bag {...ctx} wild={wild} />}{panel === 'chest' && <Chest {...ctx} />}{panel === 'shop' && <Shop {...ctx} />}{panel === 'beasts' && <Beasts {...ctx} />}{panel === 'help' && <Help {...ctx} songless={songless} song={song} quiet={quiet} mute={() => { hush.current = !hush.current; setQuiet(hush.current); try { localStorage.setItem(HUSH, hush.current ? '1' : '0'); } catch {} ears.current?.wake(); }} onNew={() => { game.current?.stop(); try { localStorage.removeItem(SAVE); } catch {} setPanel(null); setHud(null); setSt(null); }} />}
      {panel === 'map' && <Atlas {...ctx} go={(z) => { setPanel(null); wake(); if (game.current) { game.current.paused = false; game.current.roam.jump(z); } }} />}
      {talk && <Talk {...ctx} key={talk} id={talk} tell={(n) => snd.current?.(n)} close={() => { setTalk(''); game.current?.check(); }} />}{stone && <Lore base={base} q={stone} close={() => { setStone(null); game.current?.check(); }} />}
      {panel === 'field' && <Field {...ctx} tell={(n) => snd.current?.(n)} />}{panel === 'tree' && <TreeBox {...ctx} tell={(n) => snd.current?.(n)} />}{bloom && <Bloom base={base} st={st} id={bloom} done={() => { setBloom(''); game.current?.check(); }} />}
      {place && !open && <Title key={place.id} p={place} />}
      {panel === 'bed' && <Box title="Nhà tranh" close={close}><p>Ngủ tới sáng mai. Linh thảo cứ lớn trong lúc bạn ngủ.</p><button type="button" className="nt-btn hot" onClick={sleep}>Đi ngủ</button><h3>Thay áo</h3><div className="nt-fits">{[0, 1, 2, 3].map((k) => <button key={k} type="button" aria-pressed={st.fit === k} aria-label={`Bộ áo ${k + 1}`} onClick={() => { st.fit = k; game.current?.dress(); touch(); }}><Hero base={base} who={`${st.sex}${k}`} s={2} /></button>)}</div></Box>}
      {panel === 'gate' && <Box title="Vân Đài" close={close}><p>Mười đài đá trên mây. Kéo để đi và né, <b>phi kiếm tự bắn</b>, đứng yên thì bắn nhanh hơn. Mỗi chuyến học thần thông mới, nhặt được gì đều mang về.</p><div className="nt-floors">{F.REGIONS.map((r, i) => { const top = Math.floor(st.deep / F.ROOMS), k = top < F.REGIONS.length ? (i <= top ? i : -1) : Math.floor(top / F.REGIONS.length) * F.REGIONS.length + i <= top ? Math.floor(top / F.REGIONS.length) * F.REGIONS.length + i : (Math.floor(top / F.REGIONS.length) - 1) * F.REGIONS.length + i; return <button key={r.key} type="button" disabled={k < 0} style={{ backgroundImage: `url(${base}/sky_${r.key}.png${V})` }} onClick={() => { setPanel(null); game.current?.enter(k * F.ROOMS + 1); }}><b>{k < 0 ? 'Chưa mở' : r.name}</b>{k >= 0 && <small>{k < top ? 'Đã vượt' : 'Đang tới'}{k >= F.REGIONS.length ? ` · vòng ${Math.floor(k / F.REGIONS.length) + 1}` : ''}</small>}</button>; })}</div></Box>}
      {panel === 'pause' && game.current && <Box title="Tạm dừng" close={close}><Lessons base={base} have={game.current.sky.have} /><div className="nt-two"><button type="button" className="nt-btn hot" onClick={close}>Đi tiếp</button><button type="button" className="nt-btn" onClick={() => { setPanel(null); game.current?.sky.leave(); }}>Về nhà</button></div></Box>}
      {learn && <div className="nt-veil learn" role="dialog" aria-modal="true" aria-label="Chọn thần thông"><h2>{learn.rest ? 'Nghỉ chân' : 'Cảm ngộ'}</h2><p>{learn.rest ? 'Hồi sức, hay học thêm một điều' : 'Chọn một thần thông'}</p><div className="nt-cards">{learn.ids.map((id) => { const k = id === 'heal' ? null : F.SKILL(id), n = game.current?.sky.have[id] || 0; return <button key={id} type="button" onClick={() => { setLearn(null); game.current?.sky.pick(id); }}><span>{k ? <Learn base={base} id={id} s={2.5} /> : <Icon base={base} id="dan" s={3.4} />}</span><div><b>{k ? k.name : 'Hồi sức'}</b><small>{k ? k.text : 'Hồi nửa sinh lực'}</small>{k && k.max > 1 && <i className="nt-pips">{Array.from({ length: k.max }, (_, i) => <em key={i} className={i < n ? 'on' : i === n ? 'next' : ''} />)}</i>}</div></button>; })}</div></div>}
      {over && <Over base={base} st={st} o={over} have={game.current?.sky.have || {}} go={() => { setOver(null); if (game.current) { game.current.paused = false; game.current.home(); } }} />}
      {caught && <CaughtCard {...ctx} c={caught} done={() => { setCaught(null); game.current?.refreshPals(); }} />}
      {morning && <Dawn base={base} st={st} m={morning} go={wakeUp} />}
    </main>
  );
}

// ---------- small pictures cut from the sheets
const Learn = ({ base, id, s = 1.5 }: { base: string; id: string; s?: number }) => <i className="nt-px" style={cell(`${base}/skills.png${V}`, SCENE.skills.indexOf(id) * 28, 0, 28, 28, SCENE.skills.length * 28, 28, s)} />;
const Lessons = ({ base, have }: { base: string; have: F.Learned }) => { const k = Object.keys(have); return k.length ? <div className="nt-lessons">{k.map((id) => <div key={id}><Learn base={base} id={id} /><b>{F.SKILL(id).name}{have[id] > 1 ? ` ×${have[id]}` : ''}</b></div>)}</div> : <p className="nt-none">Chưa học thần thông nào</p>; };
export type Ctx = { base: string; st: F.Farm; touch: () => void; close: () => void; game: React.RefObject<FarmGame | null> };
export const cell = (url: string, x: number, y: number, w: number, h: number, W: number, H: number, s: number): CSSProperties => ({ width: w * s, height: h * s, backgroundImage: `url(${url})`, backgroundPosition: `${-x * s}px ${-y * s}px`, backgroundSize: `${W * s}px ${H * s}px` });
export function Icon({ base, id, s = 1.5 }: { base: string; id: string; s?: number }) {
  const [k, v] = id.split(':'); if (k === 'map') return <i className="nt-px nt-mapicon" />; if (k === 'folk') return <i className="nt-px" style={cell(`${base}/folk.png${V}`, 3, Number(v) * 40, 26, 24, 224, 600, s * .95)} />;
  if (k === 'world') { const r = SCENE.world[v], z = Math.min(s * 1.2, 30 * s / Math.max(r[2], r[3])); return <i className="nt-px" style={cell(`${base}/world.png${V}`, r[0], r[1], r[2], r[3], SCENE.size.world[0], SCENE.size.world[1], z)} />; }
  if (k === 'build') { const r = SCENE.build[v], z = v === 'house' ? .17 * s : v === 'chest' ? .7 * s : s; return <i className="nt-px" style={cell(`${base}/build.png${V}`, r[0], r[1], r[2], r[3], SCENE.size.build[0], SCENE.size.build[1], z)} />; }
  if (k === 'h' || k === 'H') return <i className={`nt-px${k === 'H' ? ' rare' : ''}`} style={cell(`${base}/herbs.png${V}`, 54, SCENE.herbs.indexOf(v) * 26, 18, 26, 72, SCENE.herbs.length * 26, s * .85)} />;
  return <i className="nt-px" style={cell(`${base}/items.png${V}`, SCENE.items.indexOf(k === 's' ? 'hat' : k === 'e' || k === 'k' ? v : id) * 20, 0, 20, 20, SCENE.items.length * 20, 20, s)} />;
}
// A seed is its bag with the herb it grows into
const Seed = ({ base, id }: { base: string; id: string }) => <span className="nt-seed"><Icon base={base} id={id} s={2} /><Icon base={base} id={`h:${id.slice(2)}`} s={1} /></span>;
export function Hero({ base, who, s = 3 }: { base: string; who: string; s?: number }) { return <i className="nt-px nt-hero" style={{ width: 32 * s, height: 40 * s, backgroundImage: `url(${base}/hero_${who}.png${V})`, backgroundSize: `${512 * s}px ${160 * s}px`, '--w': `${-32 * s}px` } as CSSProperties} />; }
const Sit = ({ base, who }: { base: string; who: string }) => <i className="nt-px" style={cell(`${base}/hero_${who}.png${V}`, 0, 122, 32, 38, 512, 160, 1.3)} />;
function Beast({ base, name, go, s = 2, dim }: { base: string; name: string; go?: boolean; s?: number; dim?: boolean }) { const m = BEAST[name]; return <i className={`nt-px nt-beast${go ? ' go' : ''}${dim ? ' dim' : ''}`} style={{ width: m[0] * s, height: m[1] * s, backgroundImage: `url(${base}/beasts/${name}.png${V})`, backgroundSize: `${m[0] * 8 * s}px ${m[1] * s}px`, '--f': `${-m[0] * s}px` } as CSSProperties} />; }
const Bar = ({ c, v, m, t, bare }: { c: string; v: number; m: number; t: string; bare?: boolean }) => <span className={`nt-bar${bare ? ' bare' : ''}`} role="img" aria-label={`${t} ${v}/${m}`}><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, v / m))})`, background: c }} />{!bare && <small>{v}</small>}</span>;
export function Box({ title, close, children, wide }: { title: string; close?: () => void; children: ReactNode; wide?: boolean }) {
  return <div className="nt-veil" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) close?.(); }}><section className={`nt-box${wide ? ' wide' : ''}`}><header><h2>{title}</h2>{close && <button type="button" aria-label="Đóng" onClick={close}>×</button>}</header><div className="nt-body">{children}</div></section></div>;
}
const order = ['h', 'H', 'k', 's', 'e']; const sorted = (m: Record<string, number>) => Object.keys(m).sort((a, b) => (order.indexOf(a.split(':')[0]) + 9) % 9 - (order.indexOf(b.split(':')[0]) + 9) % 9 || a.localeCompare(b));

function Bag({ base, st, touch, close, wild }: Ctx & { wild: boolean }) {
  const rest = sorted(st.bag).filter((k) => !k.startsWith('s:'));
  return <Box title="Túi đồ" close={close} wide>
    <h3>Hạt giống để gieo</h3><div className="nt-grid"><button type="button" className="nt-cell" aria-pressed={!st.seed} onClick={() => { st.seed = ''; touch(); close(); }}><b>Không gieo</b><small>Chỉ hái</small></button>{F.HERBS.filter((h) => st.bag[`s:${h.id}`] || (!h.found && F.known(st, h) && F.canGrow(st, h) && st.lv >= h.lv)).map((h) => { const k = `s:${h.id}`, ok = F.canGrow(st, h), n = st.bag[k] || 0; return <button key={k} type="button" className="nt-cell" aria-pressed={st.seed === k} disabled={!ok} onClick={() => { st.seed = k; touch(); if (!wild) close(); }}><Icon base={base} id={`h:${h.id}`} s={1.9} /><b>{h.name}</b><small>{!ok ? `Mùa ${F.SEASONS[h.season]}` : n ? `${h.days * 2} phút` : `${h.seed} vàng`}</small>{n > 0 && <em>{n}</em>}</button>; })}</div>
    <h3>Vật phẩm</h3>{rest.length ? <div className="nt-grid">{rest.map((k) => <button key={k} type="button" className="nt-cell" disabled onClick={() => {}}><Icon base={base} id={k} s={2} /><b>{F.itemName(k)}</b>{k === 'dan' && <small>Dùng trên Vân Đài</small>}<em>{st.bag[k]}</em></button>)}</div> : <p className="nt-none">Trống</p>}
  </Box>;
}
function Chest({ base, st, touch, close }: Ctx) {
  const have = sorted(st.bag).filter((k) => F.sellPrice(k) > 0);
  return <Box title="Hòm Giao" close={close} wide><p>Linh thảo tự bán khi bạn đi ngang, trừ phần Cây Thế Giới và cư dân đang cần. Ở đây bán mọi thứ, chạm một lần bán một món.</p>
    {have.length ? <div className="nt-grid">{have.map((k) => <button key={k} type="button" className="nt-cell" onClick={() => { F.sell(st, k, 1); touch(); }}><Icon base={base} id={k} s={2} /><b>{F.itemName(k)}</b><small>{F.sellPrice(k)} vàng</small><em>{st.bag[k]}</em></button>)}</div> : <p className="nt-none">Trong túi chưa có gì để bán</p>}
    <p className="nt-sum"><Icon base={base} id="vang" s={1} /> <b>{fmt(st.gold)}</b> vàng</p></Box>;
}
function Shop({ base, st, touch, close }: Ctx) {
  const [tab, setTab] = useState(0); const line = (id: string, name: string, note: string, n: number, pic: ReactNode, lock = '') => { const c = F.shopPrice(id) * n; return <div key={id + n} className="nt-row">{pic}<div><b>{name}</b><small>{note}</small></div><button type="button" className="nt-btn" disabled={!!lock || st.gold < c} onClick={() => { F.buy(st, id, n); touch(); }}>{lock || <><Icon base={base} id="vang" s={1} />{fmt(c)}</>}</button></div>; };
  return <Box title="Tiệm" close={close} wide><p className="nt-sum"><Icon base={base} id="vang" s={1} /> <b>{fmt(st.gold)}</b> vàng</p>
    <div className="nt-tabs" role="tablist">{['Hạt giống', 'Phù, đan', 'Nâng cấp'].map((t, i) => <button key={t} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)}>{t}</button>)}</div>
    {tab === 0 && F.HERBS.filter((h) => !h.found && F.known(st, h) && F.canGrow(st, h)).map((h) => line(`s:${h.id}`, `${h.name} ×5`, h.trait === 'ring' ? 'Không hái, ngân nốt nhạc khi đi qua' : `${h.days * 2} phút chín, bán ${h.sell}${h.again ? ', ra quả nhiều lần' : ''}`, 5, <Icon base={base} id={`h:${h.id}`} s={1.6} />, st.lv < h.lv ? `Lv${h.lv}` : ''))}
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
      <div className="nt-two"><button type="button" className="nt-btn hot" onClick={() => { st.mate = st.mate === b.id ? 0 : b.id; touch(); }}>{st.mate === b.id ? 'Cho nghỉ' : 'Chọn xuất trận'}</button><button type="button" className="nt-btn" onClick={() => { if (!sure) { setSure(true); return; } F.release(st, b.id); setSure(false); setPick(st.beasts[0]?.id || 0); touch(); }}>{sure ? 'Thả thật?' : 'Thả đi'}</button></div>
      <div className="nt-grid small">{st.beasts.map((x) => <button key={x.id} type="button" className="nt-cell" aria-pressed={x.id === pick} aria-label={F.spOf(x.sp).name} onClick={() => { setPick(x.id); setSure(false); }}><Beast base={base} name={x.sp + (x.mut ? '_mut' : '')} s={1} />{st.mate === x.id && <em>Trận</em>}</button>)}</div></>
      : <p className="nt-none">Chưa có con nào. Lên Vân Đài, lại gần con quy phục và đứng yên một nhịp.</p>)}
    {tab === 1 && <><div className="nt-two"><p className="nt-sum">Đã thu phục <b>{got}/{SPECIES.length}</b></p><button type="button" className="nt-btn" aria-pressed={mut} onClick={() => setMut(!mut)}>{mut ? 'Xem bản thường' : 'Xem Dị Biến'}</button></div><div className="nt-grid small">{SPECIES.map((s) => { const n = s.id + (mut ? '_mut' : ''), k = st.seen[n]; return <div key={n} className={`nt-cell${k === 2 ? ' got' : ''}`}><Beast base={base} name={n} s={1} dim={k !== 2} /><small>{k ? s.name : '???'}</small></div>; })}</div></>}
  </Box>;
}
function Help({ close, onNew, quiet, mute, songless, song }: Ctx & { onNew: () => void; quiet: boolean; mute: () => void; songless: boolean; song: () => void }) {
  const [sure, setSure] = useState(false);
  return <Box title="Cách chơi" close={close}><ul>
    <li><b>Đi lại:</b> kéo ngón tay, hoặc chạm vào chỗ muốn tới. Chạm nhà, hòm, tiệm, cổng thì tới nơi sẽ tự mở.</li><li><b>Trồng trọt:</b> chọn hạt rồi đi trên ruộng. Đi qua là tự gieo, tự tưới, tự hái. Hết hạt thì tự mua.</li><li><b>Bàn vẽ:</b> đứng trên ruộng bấm nút lớn, kéo ngón tay để tô cây lên ô rồi bấm Gieo. Từ đó ruộng tự gieo lại đúng hình.</li><li><b>Lai giống:</b> chừa một ô trống giữa hai loại cây. Nếu chúng hợp nhau, khi cả hai chín hoặc sáng hôm sau sẽ mọc giống lạ.</li><li><b>Trận pháp:</b> trồng theo hình trong Trận đồ. Hình còn đứng thì còn linh nghiệm. Bia đá ở Vân Hải có khắc trận đồ.</li><li><b>Cây Thế Giới</b> ở đồng cỏ phía đông lớn lên bằng báu vật và linh thảo lai.</li><li><b>Bán:</b> đi ngang Hòm Giao là linh thảo tự bay vào.</li>
    <li><b>Tọa thiền:</b> thời gian trôi nhanh, ngồi ngắm vườn lớn. Lúc bạn đi vắng cây vẫn lớn.</li><li><b>Bay:</b> đi ra rìa đảo là lên phi kiếm, chạm đất liền là tự xuống đi bộ. Theo các đốm sáng thì bay nhanh hơn.</li><li><b>Vân Hải</b> có mười vùng đất. Báu vật, rương và việc nhờ của cư dân làm mới mỗi sáng. Thân ba tim sẽ được tặng quà.</li><li><b>Bản đồ:</b> nơi nào đã tới thì chạm vào là bay thẳng tới đó.</li><li><b>Bày trí:</b> nút Bày để đặt cây, đèn, hồ cá. Càng đẹp thì linh khí càng cao, cây lớn càng nhanh.</li><li><b>Vân Đài:</b> phi kiếm tự bắn, đứng yên bắn nhanh hơn. Vệt đỏ là chỗ sắp bị đánh.</li><li><b>Thu phục:</b> yêu thú quỳ lại thì đứng trong vòng sáng một nhịp, tốn một lá phù.</li><li><b>Linh thú</b> đi theo khi lên Vân Đài. Ở nhà chúng ở trong chuồng, ghé qua là được vuốt ve.</li><li>Máy tính: WASD để đi, phím cách để bấm nút lớn, M mở bản đồ.</li></ul>
    <div className="nt-half"><button type="button" className="nt-btn" aria-pressed={!songless} onClick={song}>Nhạc: {songless ? 'Tắt' : 'Bật'}</button><button type="button" className="nt-btn" aria-pressed={!quiet} onClick={mute}>Âm thanh: {quiet ? 'Tắt' : 'Bật'}</button></div>
    <button type="button" className="nt-btn" onClick={() => sure ? onNew() : setSure(true)}>{sure ? 'Xóa hết và chơi lại?' : 'Chơi lại từ đầu'}</button></Box>;
}
function CaughtCard({ base, st, c, done }: Ctx & { c: Caught; done: () => void }) {
  const sp = F.spOf(c.sp); return <div className="nt-veil" role="dialog" aria-modal="true" aria-label="Thu phục thành công"><section className="nt-box nt-caught"><div className="nt-rays" aria-hidden="true" /><div className="nt-stand"><Beast base={base} name={c.sp + (c.mut ? '_mut' : '')} go s={3.5} /></div><h2>{sp.name}{c.mut ? ' Dị Biến' : ''}</h2><p>{c.how === 'new' ? (st.beasts.length === 1 ? 'Linh thú đầu tiên. Nó sẽ cùng bạn lên Vân Đài.' : 'Đã về chuồng trong nông trại.') : c.how === 'same' ? 'Bạn đã có loài này. Con cũ được thêm kinh nghiệm và thân thiết.' : 'Chuồng đã đầy nên nó được thả đi, để lại ít vàng. Loài này vẫn vào đồ giám.'}</p><button type="button" className="nt-btn hot" onClick={done}>Tốt lắm</button></section></div>;
}
function Dawn({ base, st, m, go }: { base: string; st: F.Farm; m: F.Morning; go: () => void }) {
  const gifts = [...new Set(m.gifts)]; return <div className="nt-veil dawn" role="dialog" aria-modal="true" aria-label="Sáng mới"><section className="nt-box"><header><h2>{F.SEASONS[F.seasonOf(st.day)]}, ngày {F.dayOf(st.day)}</h2></header><div className="nt-body">
    {m.season && <p>Đã sang mùa {F.SEASONS[F.seasonOf(st.day)]}.</p>}{m.rain && <p>Trời mưa, cây lớn nhanh hơn.</p>}
    <ul className="nt-dawn">{m.gold > 0 && <li><Icon base={base} id="vang" /><span>Hòm Giao</span><b>+{fmt(m.gold)}</b></li>}{m.ripe > 0 && <li><Icon base={base} id="h:thanhlinh" /><span>Cây chờ hái</span><b>{m.ripe}</b></li>}{(m.born.length > 0) && <li><Icon base={base} id="hat" /><span>Mầm lạ mọc trong đêm</span><b>{m.born.length}</b></li>}{[...new Set(m.fruit)].map((g) => <li key={`f${g}`}><Icon base={base} id={g} /><span>Cây Thế Giới thả {F.itemName(g)}</span><b>×{m.fruit.filter((x) => x === g).length}</b></li>)}{gifts.map((g) => <li key={g}><Icon base={base} id={g} /><span>Linh thú tặng {F.itemName(g)}</span><b>×{m.gifts.filter((x) => x === g).length}</b></li>)}</ul>
    <button type="button" className="nt-btn hot" onClick={go}>Ra ruộng</button></div></section></div>;
}
function Over({ base, st, o, have, go }: { base: string; st: F.Farm; o: RunEnd; have: F.Learned; go: () => void }) {
  const loot = Object.keys(o.loot); return <div className="nt-veil" role="dialog" aria-modal="true" aria-label="Kết thúc chuyến đi"><section className="nt-box wide"><header><h2>{o.won ? `Vượt ${F.regionOf(o.floor).name}` : 'Về núi nghỉ ngơi'}</h2></header><div className="nt-body">
    <div className="nt-stand trip" style={{ backgroundImage: `url(${base}/sky_${F.regionOf(o.floor).key}.png${V})` }}>{o.won ? <i className="nt-px nt-cheer" style={{ width: 96, height: 120, backgroundImage: `url(${base}/hero_${st.sex}${st.fit}.png${V})`, backgroundSize: '1536px 480px' }} /> : <i className="nt-px" style={{ width: 96, height: 120, backgroundImage: `url(${base}/hero_${st.sex}${st.fit}.png${V})`, backgroundSize: '1536px 480px', backgroundPosition: '0 -360px' }} />}{o.tamed.map((n, i) => <Beast key={n + i} base={base} name={n} go />)}</div>
    <p>{o.rooms} đài, hạ {o.kills} yêu thú.{o.won ? ' Cổng sang vùng mới đã mở.' : ''}</p>{loot.length > 0 && <div className="nt-loot">{loot.map((k) => <span key={k}><Icon base={base} id={k} />{fmt(o.loot[k])}</span>)}</div>}
    <Lessons base={base} have={have} /><button type="button" className="nt-btn hot" onClick={go}>Về nông trại</button></div></section></div>;
}
/** Arranging the land: a strip of pieces to choose from, and where to put the one in hand. */
function Tray({ base, st, ghost, take, put, stow }: { base: string; st: F.Farm; ghost: Hud['ghost']; take: (k: string) => void; put: () => void; stow: () => void }) {
  return <div className="nt-tray">
    {ghost ? <div className="nt-hand"><b>{F.decorOf(ghost.k).name}</b><small>{ghost.ok ? ghost.have ? 'Có sẵn' : `${fmt(F.decorOf(ghost.k).price)} vàng` : 'Chỗ này vướng'}</small><button type="button" className="nt-btn" onClick={stow}>Cất</button><button type="button" className="nt-btn hot" disabled={!ghost.ok || (!ghost.have && st.gold < F.decorOf(ghost.k).price)} onClick={put}>Đặt</button></div>
      : <p>Chọn một món để bày, hoặc chạm món đã bày để dời</p>}
    <div className="nt-strip">{F.DECOR.map((d) => { const open = F.decorOpen(st, d.id), have = st.store[d.id] || 0; return <button key={d.id} type="button" disabled={!open && !have} aria-pressed={ghost?.k === d.id} aria-label={d.name} onClick={() => take(d.id)}><Piece base={base} st={st} d={d} /><small>{have ? `Có ${have}` : open ? fmt(d.price) : `Vượt ${d.after} vùng`}</small></button>; })}</div>
  </div>;
}
function Piece({ base, st, d }: { base: string; st: F.Farm; d: F.DecorKind }) {
  const r = (d.build ? SCENE.build : SCENE.things)[d.id], size = d.build ? SCENE.size.build : SCENE.size.things, z = Math.min(1.5, 46 / r[3], 52 / r[2]), key = F.SEASON_KEY[F.seasonOf(st.day)];
  return <i className="nt-px" style={d.build ? cell(`${base}/build.png${V}`, r[0], r[1], r[2], r[3], size[0], size[1], z) : cell(`${base}/things_${key}.png${V}`, r[0], r[1], r[2], r[3], size[0], size[1], z)} />;
}
