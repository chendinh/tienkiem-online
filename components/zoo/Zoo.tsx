'use client';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouse, type PointerEvent as ReactPointer } from 'react';
import { ASPECT, DEFAULT_PERCHES, HEIGHT, K_RANGE, frameOf, newUid, sizeOf, snapPerch, type Box } from '@/lib/garden';
import type { ZooViews } from '@/lib/server/zoovisit';
import { AIR, GLOW, ZOO_VIEWER_LEVEL, LIGHT, LOOK_COLOR, ZOO_BGS, etaText, sparks, specks, variantName, type Stage, type ZooItem, type ZooMode } from '@/lib/zoo';
import { useGenImage } from '@/lib/useGenImage';
import { useLookPic } from '@/lib/useLookPic';
import { monsterSpec } from '@/lib/avatarSpec';
import { Icon } from '@/components/ds/Icon';
import { Creature } from '@/components/lab/Creature';
import { StillCreature, type StillPic } from './Still';

// Linh Thú Viên of a player: the Dị Biến beasts they have tamed, put on one of the game's tall pictures. Drag a beast from the tray (or tap it) and it stands on the nearest
// perch; drag it again to move it; "Lưu" keeps the layout. A beast that has no clip yet is "nhập định" (being made, once for everybody) and shows how long that takes.
interface Cut { id: string; alpha: string; url?: string; alphaUrl?: string }
interface Beast { id: number; sp: string; name: string; level: number; look: string; cut: Cut | null; still?: StillPic | null }
interface Making { status: 'making' | 'failed' | 'limited' | 'disabled' | 'wait'; stage?: Stage; eta?: number; why?: string }
const keyOf = (b: { sp: string; look: string }) => `${b.sp}:${b.look}`;
const pc = (n: number) => `${n}%`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const post = (body: object) => fetch('/api/zoo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

// the drifting specks of the background (lib/zoo.ts AIR); each is a tall strip as high as the stage with the speck at one end, so a percentage of its own height is the whole way across
function Air({ bg }: { bg: string }) {
  const a = AIR[bg], list = useMemo(() => specks(bg), [bg]);
  if (!a) return null;
  return (
    <div className={`zv-air ${a.kind} ${a.shape}`} aria-hidden style={{ '--c': a.color, '--g': `${a.glow}px` } as CSSProperties}>
      {list.map((k, i) => <i key={`${bg}${i}`} style={{ left: pc(k.x), '--s': `${k.s}px`, '--dx': `${k.dx}px`, '--r': `${k.rot}deg`, animationDuration: `${k.dur}s`, animationDelay: `${k.delay}s` } as CSSProperties} />)}
    </div>
  );
}

// the breathing light of the background's main source (lib/zoo.ts LIGHT)
function Light({ bg }: { bg: string }) {
  const l = LIGHT[bg];
  if (!l) return null;
  return (
    <div className="zv-light" aria-hidden style={{ left: pc(l.x), top: pc(l.y), width: pc(l.r * 2), '--c': l.color, '--a': l.a } as CSSProperties}>
      <u />{l.rays && <s />}
    </div>
  );
}

// the fixed lights of the background (lib/zoo.ts GLOW): fireflies and stars that blink, soft blobs that pulse over the lava
function Glow({ bg }: { bg: string }) {
  const g = GLOW[bg], list = useMemo(() => sparks(bg), [bg]);
  if (!g) return null;
  return (
    <div className={`zv-glow ${g.kind}`} aria-hidden style={{ '--c': g.color, '--g': `${g.glow}px` } as CSSProperties}>
      {(g.pulses || []).map((p, i) => <b key={`p${bg}${i}`} style={{ left: pc(p.x), top: pc(p.y), width: pc(p.w), height: pc(p.h), animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s` }} />)}
      {list.map((k, i) => <i key={`${bg}${i}`} style={{ left: pc(k.x), top: pc(k.y), '--s': `${k.s}px`, '--dx': `${k.dx}px`, '--dy': `${k.dy}px`, '--t': `${k.dur}s`, '--d': `${k.delay}s` } as CSSProperties} />)}
    </div>
  );
}

// the picture of the beast's own look (Ngọc Bích ...); until it is drawn, the game's picture of the species
// `mine`: a missing picture is ordered only for the player's own beast, never while visiting
function Pic({ b, mine = true }: { b: { id: number; sp: string; look: string }; mine?: boolean }) {
  const own = useLookPic({ sp: b.sp, id: b.id, mut: true }, mine), g = useGenImage(monsterSpec(b.sp, b.look === 'ngusac'), 3);
  return own ? <img src={`${own}?s=sm`} alt="" draggable={false} /> : g.url ? <img src={`${g.url}?s=sm`} alt="" draggable={false} /> : <i />;
}

export function Zoo() {
  const [beasts, setBeasts] = useState<Beast[] | null>(null);
  const [bg, setBg] = useState(ZOO_BGS[0].id);
  const [lay, setLay] = useState<Record<string, ZooItem[]>>({});
  const [cuts, setCuts] = useState<Record<string, Cut>>({});
  const [stills, setStills] = useState<Record<string, StillPic>>({});
  // how the creatures are shown: a looping clip (made once for everybody, costs more) or one still cut-out picture (cheap). The server can force 'still' (ZOO_STILL_ONLY).
  const [mode, setModeState] = useState<ZooMode>('video'), [stillOnly, setStillOnly] = useState(false);
  const modeRef = useRef<ZooMode>('video'); modeRef.current = stillOnly ? 'still' : mode;
  const [making, setMaking] = useState<Record<string, Making>>({});
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const [sel, setSel] = useState<string | null>(null);
  const [ghost, setGhost] = useState<{ b: Beast; x: number; y: number } | null>(null);
  const [moving, setMoving] = useState(false);
  const [editing, setEditing] = useState(false);   // the page opens as a picture to look at; "Sửa" opens the tray and the tools
  const [dirty, setDirty] = useState(false), [saving, setSaving] = useState(false), [savedAt, setSavedAt] = useState(0);
  const [err, setErr] = useState('');
  const [vis, setVis] = useState(true);
  // ?ghe=<public id>: another player's pen, to look at only (nothing is made, moved or saved)
  const [guest, setGuest] = useState<string | null>(null), guestRef = useRef(false);
  const [views, setViews] = useState<ZooViews | null>(null), [reaping, setReaping] = useState(false), [note, setNote] = useState('');
  const [reap, setReap] = useState(false);   // the harvest window
  const rid = useRef('');   // kept until the harvest is answered, so trying again never pays twice
  const stage = useRef<HTMLDivElement>(null), drag = useRef<string | null>(null), alive = useRef(true), loops = useRef(new Set<string>());
  const tray = useRef<HTMLDivElement>(null);
  const want = useRef(0);   // a beast asked for in the address (?add=), still to be put on the picture
  const cutsRef = useRef(cuts); cutsRef.current = cuts;
  const stillsRef = useRef(stills); stillsRef.current = stills;
  // a look has one still picture and one clip, whatever perch the creature stands on
  const have = (k: string, m: ZooMode) => (m === 'still' ? !!stillsRef.current[k] : !!cutsRef.current[k]);
  const saved = useRef<{ bg: string; lay: Record<string, ZooItem[]> }>({ bg: ZOO_BGS[0].id, lay: {} });
  const bgInfo = ZOO_BGS.find((x) => x.id === bg) || ZOO_BGS[0];
  const perches = DEFAULT_PERCHES[bg] || [];
  const items = lay[bg] || [];
  const byId = useMemo(() => new Map((beasts || []).map((b) => [b.id, b])), [beasts]);

  // ---- making what is missing: ask the server every few seconds; it starts the next step and says which one it is at
  const run = useCallback(async (b: Beast, m0?: ZooMode) => {
    const md = m0 || modeRef.current, k = keyOf(b), lk = `${k}|${md}`;
    if (guestRef.current || loops.current.has(lk) || have(k, md)) return;
    loops.current.add(lk);
    try {
      while (alive.current) {
        let r: Response, j: any;
        try { r = await post({ step: 'summon', beast: b.id, mode: md }); j = await r.json().catch(() => ({})); } catch { setMaking((m) => ({ ...m, [k]: { status: 'wait' } })); await sleep(8000); continue; }
        if (r.status === 401) { window.location.assign('/'); return; }
        if (j.status === 'ready' && (md === 'still' ? j.still : j.cut)) { if (md === 'still') setStills((c) => ({ ...c, [k]: j.still })); else setCuts((c) => ({ ...c, [k]: j.cut })); setMaking((m) => { const n = { ...m }; delete n[k]; return n; }); return; }
        if (j.status === 'making') setMaking((m) => ({ ...m, [k]: { status: 'making', stage: j.stage, eta: j.eta } }));
        else { setMaking((m) => ({ ...m, [k]: { status: j.status === 'limited' || j.status === 'disabled' ? j.status : 'failed', why: j.why } })); return; }
        await sleep(4000);
      }
    } finally { loops.current.delete(lk); }
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  // ---- loading, leaving, visibility
  useEffect(() => {
    alive.current = true;
    (async () => {
      try {
        const ghe = new URLSearchParams(window.location.search).get('ghe');
        const r = await fetch(ghe ? `/api/zoo?ghe=${encodeURIComponent(ghe)}` : '/api/zoo', { cache: 'no-store' });
        if (r.status === 401) { window.location.assign('/'); return; }
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) { setErr('Không mở được Linh Thú Viên. Thử tải lại trang.'); setBeasts([]); return; }
        if (j.self) { window.location.replace('/linh-thu-vien'); return; }
        if (ghe) { guestRef.current = true; setGuest(String(j.owner || '')); void post({ step: 'visit', pid: ghe }).catch(() => {}); }
        else setViews(j.views || null);
        const list = j.beasts as Beast[];
        setBeasts(list); setBg(j.zoo.bg); setLay(j.zoo.lay || {});
        const c: Record<string, Cut> = {};
        for (const b of list) if (b.cut) c[keyOf(b)] = b.cut;
        setCuts(c); cutsRef.current = c;
        const sc: Record<string, StillPic> = (j.stills && typeof j.stills === 'object' ? j.stills : {}) as Record<string, StillPic>;
        setStills(sc); stillsRef.current = sc;
        const so = !!j.stillOnly;
        setStillOnly(so);
        let pm: ZooMode = 'video'; try { if (window.localStorage.getItem('zoo.mode') === 'still') pm = 'still'; } catch { /* the default stays */ }
        const md: ZooMode = so ? 'still' : pm; setModeState(md); modeRef.current = md;
        saved.current = { bg: j.zoo.bg, lay: j.zoo.lay || {} };
        // "Đưa vào Linh Thú Viên" in the pen opens this page with ?add=<beast id>: that beast is put on the picture as soon as it is shown
        const w = Number(new URLSearchParams(window.location.search).get('add'));
        if (Number.isInteger(w) && w > 0) { want.current = w; window.history.replaceState(null, '', window.location.pathname); }
        // a beast that was put down earlier and has no clip yet carries on being made
        for (const it of (j.zoo.lay?.[j.zoo.bg] || []) as ZooItem[]) { const b = list.find((x) => x.id === it.beast); if (b && !(md === 'still' ? sc[keyOf(b)] : c[keyOf(b)])) void run(b, md); }
      } catch { setErr('Không gọi được máy chủ.'); setBeasts([]); }
    })();
    const onVis = () => setVis(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => { alive.current = false; document.removeEventListener('visibilitychange', onVis); };
  }, [run]);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
  useEffect(() => { if (!beasts) return; for (const it of items) { const b = byId.get(it.beast); if (b && !have(keyOf(b), modeRef.current)) void run(b); } }, [bg, beasts, mode, stillOnly, items.map((i) => i.beast).join()]);   // eslint-disable-line react-hooks/exhaustive-deps

  // a mouse wheel scrolls the tray sideways: a mouse drag pulls a creature out, so on a computer there is no other way to reach the later ones
  useEffect(() => {
    const el = tray.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return; e.preventDefault(); el.scrollLeft += e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY; };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [editing, beasts]);

  // ---- the layout
  const edit = (fn: (l: ZooItem[]) => ZooItem[]) => { setLay((l) => ({ ...l, [bg]: fn(l[bg] || []) })); setDirty(true); setSavedAt(0); };
  const patch = (uid: string, f: (i: ZooItem) => ZooItem) => edit((l) => l.map((i) => (i.uid === uid ? f(i) : i)));
  function add(b: Beast, x: number, y: number) {
    const here = items.find((i) => i.beast === b.id);
    if (here) { setSel(here.uid); return; }
    if (items.length >= 8) { setErr('Mỗi nền đặt tối đa 8 thú để máy không bị giật. Gỡ bớt một con.'); return; }
    const s = snapPerch(perches, x, y, ASPECT);
    if (!s) return;
    setErr('');
    const uid = newUid();
    edit((l) => [...l, { uid, beast: b.id, perch: s.perch.id, x: s.x, y: s.y, flip: false, k: 1 }]);
    setSel(uid);
    if (modeRef.current === 'video' && !have(keyOf(b), 'video')) void run(b);   // a still is asked for by the effect above
  }
  // the beast asked for in the address goes onto the perch with the fewest creatures, and the page opens ready to save
  useEffect(() => {
    if (!beasts || !want.current) return;
    const b = beasts.find((x) => x.id === want.current);
    want.current = 0;
    if (!b) return;
    setEditing(true);
    const p = [...perches].sort((a, c) => items.filter((i) => i.perch === a.id).length - items.filter((i) => i.perch === c.id).length)[0];
    if (p) add(b, p.x, p.y);
  }, [beasts]);   // eslint-disable-line react-hooks/exhaustive-deps

  // pulled from the tray: dropped on the stage it goes to the nearest perch; a plain tap puts it on the perch with the fewest creatures
  function pull(b: Beast, e: ReactPointer) {
    const x0 = e.clientX, y0 = e.clientY;
    let moved = false;
    const mv = (ev: PointerEvent) => { if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) { moved = true; setMoving(true); } if (moved) setGhost({ b, x: ev.clientX, y: ev.clientY }); };
    const end = (ev: PointerEvent, ok: boolean) => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel);
      setGhost(null); setMoving(false);
      if (!ok) return;
      const r = stage.current?.getBoundingClientRect();
      if (!moved) { const p = [...perches].sort((a, c) => items.filter((i) => i.perch === a.id).length - items.filter((i) => i.perch === c.id).length)[0]; if (p) add(b, p.x, p.y); }
      else if (r && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top - 20 && ev.clientY <= r.bottom) add(b, (ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
    };
    const up = (ev: PointerEvent) => end(ev, true), cancel = (ev: PointerEvent) => end(ev, false);
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel);
  }
  function grab(uid: string, e: ReactPointer) { e.preventDefault(); e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = uid; setSel(uid); setMoving(true); }
  function carry(e: ReactPointer) {
    const uid = drag.current, r = stage.current?.getBoundingClientRect();
    if (!uid || !r) return;
    const s = snapPerch(perches, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, ASPECT);
    if (!s) return;
    setLay((l) => ({ ...l, [bg]: (l[bg] || []).map((i) => (i.uid === uid && (i.perch !== s.perch.id || i.x !== s.x || i.y !== s.y) ? { ...i, perch: s.perch.id, x: s.x, y: s.y } : i)) }));
    setDirty(true); setSavedAt(0);
  }
  const drop = () => { drag.current = null; setMoving(false); };

  async function save() {
    if (saving) return;
    setSaving(true); setErr('');
    try {
      const r = await post({ step: 'save', bg, lay });
      if (r.status === 401) { window.location.assign('/'); return; }
      if (!r.ok) throw new Error('save');
      saved.current = { bg, lay }; setDirty(false); setSavedAt(Date.now()); setEditing(false); setSel(null);
    } catch { setErr('Chưa lưu được, thử lại.'); } finally { setSaving(false); }
  }
  const cancel = () => { setBg(saved.current.bg); setLay(saved.current.lay); setDirty(false); setSel(null); setErr(''); setEditing(false); };
  useEffect(() => { if (editing) requestAnimationFrame(() => window.scrollTo({ top: document.documentElement.scrollHeight })); }, [editing]);   // the perches are in the lower part of the picture
  const leave = (e: ReactMouse) => { if (dirty && !window.confirm('Chưa lưu thay đổi. Rời đi vẫn bỏ chúng?')) e.preventDefault(); };

  async function openReap() {
    setReap(true); setNote('');
    try { const r = await post({ step: 'views' }); if (r.status === 401) { window.location.assign('/'); return; } const j = await r.json(); if (j.views) setViews(j.views); } catch { /* the numbers of the page's load stay */ }
  }
  useEffect(() => {
    if (!reap) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setReap(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [reap]);
  async function harvest() {
    if (reaping || !views) return;
    setReaping(true); setNote('');
    rid.current ||= `zoo-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    try {
      const r = await post({ step: 'harvest', rid: rid.current });
      if (r.status === 401) { window.location.assign('/'); return; }
      const j = await r.json();
      if (j.views) setViews(j.views);
      if (j.ok) setNote(`Đã nhận ${Number(j.data?.stones || 0).toLocaleString('vi-VN')} Linh Thạch từ ${j.data?.views || 0} khách.`);
      else if (j.code === 'E_ZOO_EMPTY') setNote('Chưa có khách mới ghé vườn.');
      else throw new Error('harvest');
      rid.current = '';
    } catch { setNote('Chưa thu hoạch được, thử lại.'); } finally { setReaping(false); }
  }

  const setMode = (m: ZooMode) => { setModeState(m); try { window.localStorage.setItem('zoo.mode', m); } catch { /* not kept */ } };
  const selItem = items.find((i) => i.uid === sel);
  const placed = new Set(items.map((i) => i.beast));
  const eta = (b: Beast) => etaText(making[keyOf(b)]?.stage);

  if (beasts === null) return <main className="zv"><p className="zv-note">Đang mở Linh Thú Viên…</p></main>;
  return (
    <main className={`zv ${editing ? 'edit' : 'view'}`}>
      <header className="zv-top">
        {editing
          ? <button type="button" className="zv-btn" onClick={cancel}>{dirty ? 'Hủy' : 'Xong'}</button>
          : <a className="zv-btn" href="/" onClick={leave} aria-label="Về game"><Icon name="back" size={20} /></a>}
        {editing && selItem
          ? (
            <div className="zv-tools" role="toolbar" aria-label="Chỉnh Dị Thú đang chọn">
              <button type="button" onClick={() => patch(selItem.uid, (i) => ({ ...i, flip: !i.flip }))} aria-label="Quay mặt">⇋<span>Quay</span></button>
              <button type="button" onClick={() => patch(selItem.uid, (i) => ({ ...i, k: Math.max(K_RANGE.min, Math.round((i.k - 0.15) * 100) / 100) }))} aria-label="Nhỏ lại">−<span>Nhỏ</span></button>
              <button type="button" onClick={() => patch(selItem.uid, (i) => ({ ...i, k: Math.min(K_RANGE.max, Math.round((i.k + 0.15) * 100) / 100) }))} aria-label="To lên">+<span>To</span></button>
              <button type="button" onClick={() => { edit((l) => l.filter((i) => i.uid !== selItem.uid)); setSel(null); }} aria-label="Gỡ khỏi nền">✕<span>Gỡ</span></button>
            </div>
          )
          : <h1>{guest !== null ? `Vườn của ${guest}` : 'Linh Thú Viên'}</h1>}
        {editing
          ? <button type="button" className={`zv-btn ${dirty ? 'hot' : ''}`} disabled={!dirty || saving} onClick={save}>{saving ? 'Đang lưu…' : 'Lưu'}</button>
          : guest === null && (
            <>
              {views && (
                <button type="button" className={`zv-btn zv-act ${views.pending ? 'hot' : ''}`} onClick={openReap} aria-haspopup="dialog" aria-label={`Thu hoạch, ${views.today} khách ghé hôm nay`}>
                  <Icon name="stone" size={16} /> Thu hoạch{views.today > 0 && <b className="zv-badge">{views.today.toLocaleString('vi-VN')}</b>}
                </button>
              )}
              <button type="button" className="zv-btn zv-act" onClick={() => setEditing(true)} aria-label="Bày trí"><Icon name="brush" size={17} /> Bày trí</button>
            </>
          )}
      </header>
      {!stillOnly && beasts.length > 0 && (
        <div className="zv-mode" role="group" aria-label="Cách hiển thị thú">
          <button type="button" aria-pressed={mode === 'video'} onClick={() => setMode('video')}>Hoạt động</button>
          <button type="button" aria-pressed={mode === 'still'} onClick={() => setMode('still')}>Ảnh tĩnh</button>
          <small>{mode === 'still' ? 'Một ảnh tách nền, nhẹ máy và nhanh vẽ hơn.' : 'Thú cử động như video, vẽ lâu hơn.'}</small>
        </div>
      )}
      {editing && <nav className="zv-bgs" aria-label="Chọn nền">
        {ZOO_BGS.map((x) => <button key={x.id} type="button" className="zv-chip" aria-pressed={x.id === bg} onClick={() => { setBg(x.id); setSel(null); setDirty(true); }}>{x.name}</button>)}
      </nav>}
      {err && <p className="zv-err" role="alert">{err}</p>}

      <div className="zv-main">
        <div ref={stage} className="zv-stage" onPointerDown={() => setSel(null)}>
          <img className="zv-bg" src={bgInfo.src} alt="" draggable={false} />
          <Light bg={bg} />
          <Air bg={bg} />
          <Glow bg={bg} />
          <div className="zv-items">
            {items.map((it) => {
              const b = byId.get(it.beast), pr = perches.find((p) => p.id === it.perch);
              if (!b || !pr) return null;
              const k = keyOf(b), cm = modeRef.current, c = cm === 'video' ? cuts[k] : undefined, z = 10 + Math.round(it.y * 1000) * 2, size = sizeOf(pr, it.k), m = making[k];
              // a clip is shown only in the clip option; a still picture is shown in its own option, and also while the clip of a creature is still being made
              const sPic = !c ? stills[k] : undefined;
              if (sPic) {
                const f = frameOf(sPic.box, it, size, ASPECT);
                return (
                  <Fragment key={it.uid}>
                    <StillCreature s={sPic} it={it} size={size} z={z} paused={!vis} />
                    {editing && (
                      <div className={`zv-hit${sel === it.uid ? ' on' : ''}`} style={{ left: pc(f.left + sPic.box.x0 * f.width), top: pc(f.top + sPic.box.y0 * f.height), width: pc((sPic.box.x1 - sPic.box.x0) * f.width), height: pc((sPic.box.y1 - sPic.box.y0) * f.height), zIndex: z + 2 }}
                        onPointerDown={(e) => grab(it.uid, e)} onPointerMove={carry} onPointerUp={drop} onPointerCancel={drop} />
                    )}
                  </Fragment>
                );
              }
              if (c) {
                const box = boxes[c.id], f = box ? frameOf(box, it, size, ASPECT) : null;
                return (
                  <Fragment key={it.uid}>
                    <Creature c={c} it={it} size={size} box={box} z={z} alive paused={!vis} onBox={(bx) => setBoxes((o) => ({ ...o, [c.id]: bx }))} onFail={() => setErr('Máy này chưa vẽ được thú tách nền.')} />
                    {editing && f && box && (
                      <div className={`zv-hit${sel === it.uid ? ' on' : ''}`} style={{ left: pc(f.left + box.x0 * f.width), top: pc(f.top + box.y0 * f.height), width: pc((box.x1 - box.x0) * f.width), height: pc((box.y1 - box.y0) * f.height), zIndex: z + 2 }}
                        onPointerDown={(e) => grab(it.uid, e)} onPointerMove={carry} onPointerUp={drop} onPointerCancel={drop} />
                    )}
                  </Fragment>
                );
              }
              // not made yet: the beast sits in meditation on its perch
              const down = m && m.status !== 'making' && m.status !== 'wait';
              return (
                <div key={it.uid} data-side={it.x > 0.66 ? 'r' : it.x < 0.34 ? 'l' : 'c'} className={`zv-med${editing && sel === it.uid ? ' on' : ''}${down ? ' down' : ''}${editing ? '' : ' still'}`} style={{ left: pc(it.x * 100), top: pc(it.y * 100), height: pc(HEIGHT * size * 100 * 0.8), zIndex: z + 2, ['--hue' as string]: LOOK_COLOR[b.look] }}
                  onPointerDown={editing ? (e) => grab(it.uid, e) : undefined} onPointerMove={editing ? carry : undefined} onPointerUp={editing ? drop : undefined} onPointerCancel={editing ? drop : undefined}>
                  {guest === null && <span className="zv-medtag">{!m || m.status === 'making' || m.status === 'wait' ? `Nhập định · ${eta(b)}` : m.status === 'limited' ? 'Tạm nghỉ, chạm để thử lại' : m.status === 'disabled' ? 'Chưa mở' : 'Chưa xong, chạm để thử lại'}</span>}
                  <Pic b={b} mine={guest === null} />
                  {down && <button type="button" className="zv-retry" aria-label="Thử lại" onPointerDown={(e) => e.stopPropagation()} onClick={() => run(b)}><Icon name="rise" size={16} /></button>}
                </div>
              );
            })}
          </div>
          {(moving || ghost) && perches.map((p) => <i key={p.id} className="zv-perch" style={{ left: pc((p.x - p.w / 2) * 100), top: pc(p.y * 100), width: pc(p.w * 100) }} />)}
          {items.length === 0 && (guest !== null || beasts.length > 0) && <p className="zv-hint">{guest !== null ? 'Nền này còn trống.' : editing ? 'Kéo một Dị Thú từ khay xuống, hoặc chạm vào nó.' : 'Vườn còn trống. Bấm Bày trí để đặt Dị Thú vào.'}</p>}
        </div>
      </div>

      {editing && <section className="zv-dock" aria-label="Khay Dị Thú">
        {beasts.length === 0
          ? <p className="zv-note">Bạn chưa có Linh Thú Dị Biến nào. Dị Biến hiếm gặp khi đi Lịch Luyện; thu phục được là đưa vào đây được.</p>
          : <>
            <p className="zv-count">{beasts.length} Dị Thú · vuốt ngang hoặc lăn chuột để xem hết</p>
            <div ref={tray} className="zv-tray">
              {beasts.map((b) => {
                const k = keyOf(b), ready = have(k, modeRef.current), on = placed.has(b.id);
                return (
                  <div key={b.id} className={`zv-tile${on ? ' on' : ''}`} style={{ ['--hue' as string]: LOOK_COLOR[b.look] }} onPointerDown={(e) => pull(b, e)}>
                    <Pic b={b} />
                    <span>{b.name}</span>
                    <em>{variantName(b.look)}</em>
                    <small>{on ? 'Đã đặt' : ready ? 'Sẵn sàng' : `Nhập định ${eta(b)}`}</small>
                  </div>
                );
              })}
            </div>
          </>}
      </section>}
      {reap && views && (
        <div className="zv-pop" onClick={() => setReap(false)}>
          <div className="zv-popbox" role="dialog" aria-modal="true" aria-labelledby="zv-poptitle" onClick={(e) => e.stopPropagation()}>
            <h2 id="zv-poptitle">Thu hoạch</h2>
            <div className="zv-stats">
              <div><small>Khách ghé hôm nay</small><b>{views.today.toLocaleString('vi-VN')}<i>/{views.max.toLocaleString('vi-VN')}</i></b></div>
              <div className="gold"><small>Linh Thạch chờ thu</small><b><Icon name="stone" size={18} /> {views.pending.toLocaleString('vi-VN')}</b></div>
            </div>
            <p className="zv-got">Đã thu hôm nay: {(views.today * views.pay - views.pending).toLocaleString('vi-VN')} Linh Thạch</p>
            <ul>
              <li>Mỗi khách ghé vườn được {views.pay} Linh Thạch, mỗi người tính một lần trong ngày.</li>
              <li>Tối đa {(views.max * views.pay).toLocaleString('vi-VN')} Linh Thạch mỗi ngày.</li>
              <li>Chỉ tính khách đã liên kết email và đạt cấp {ZOO_VIEWER_LEVEL}.</li>
              <li>Thu trong ngày. Qua 0 giờ chưa thu là mất.</li>
              <li>Vườn phải có Dị Thú thì khách ghé mới được tính.</li>
            </ul>
            {items.length === 0 && <p className="zv-warn">Vườn đang trống. Bấm Bày trí, đặt Dị Thú rồi Lưu.</p>}
            {note && <p className="zv-got ok" role="status">{note}</p>}
            <div className="zv-popbtns">
              <button type="button" className="zv-btn" onClick={() => setReap(false)}>Đóng</button>
              <button type="button" className={`zv-btn ${views.pending ? 'hot' : ''}`} disabled={!views.pending || reaping} onClick={harvest}>{reaping ? 'Đang thu…' : views.pending ? `Nhận ${views.pending.toLocaleString('vi-VN')}` : 'Chưa có để nhận'}</button>
            </div>
          </div>
        </div>
      )}
      {ghost && <div className="zv-ghost" style={{ left: ghost.x, top: ghost.y }}><Pic b={ghost.b} /></div>}
    </main>
  );
}
