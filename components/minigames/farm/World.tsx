'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as F from '@/lib/farm';
import { buildWorld, HEARTS, ISLES, isleOf, MOUNTS, NPCS, STONE_LIST, TILE, WORLD } from '@/lib/world';
import { V } from './art';
import { Box, cell, fmt, Hero, Icon, type Ctx } from './Farm';

// The panels of the wide world: the map with its books, talking to people, old stones, and the name of a land as one arrives.
export type Place = { id: number; name: string; sub: string; first: boolean };
export type Stone = { title: string; text: string; first: boolean; dragon: boolean };

export const Title = ({ p }: { p: Place }) => <div className={`nt-title${p.first ? ' first' : ''}`} role="status"><b>{p.name}</b><small>{p.sub}</small></div>;

const Hearts = ({ base, n, s = .8 }: { base: string; n: number; s?: number }) => <span className="nt-hearts" role="img" aria-label={`Thân thiết ${n}/${HEARTS}`}>{Array.from({ length: HEARTS }, (_, i) => <i key={i} className={i < n ? '' : 'no'}><Icon base={base} id="tim" s={s} /></i>)}</span>;
const Folk = ({ base, look, s = 3 }: { base: string; look: number; s?: number }) => <i className="nt-px" style={cell(`${base}/folk.png${V}`, 0, look * 40, 32, 40, 224, 600, s)} />;
const Steed = ({ base, id, s = 1.5, dim }: { base: string; id: string; s?: number; dim?: boolean }) => <i className={`nt-px${dim ? ' dim' : ''}`} style={cell(`${base}/mounts.png${V}`, 0, MOUNTS.findIndex((m) => m.id === id) * 28, 60, 28, 96, MOUNTS.length * 28, s)} />;

export function Talk({ base, st, touch, id, close, tell }: Ctx & { id: string; tell: (n: string) => void }) {
  const q = NPCS.find((x) => x.id === id)!, [line, setLine] = useState(() => Math.floor(Math.random() * q.say.length)), [got, setGot] = useState<F.Thanks | null>(null), f = F.favor(st, q), n = st.friend[q.id] || 0;
  return <Box title={q.name} close={close}>
    <div className="nt-who"><span><Folk base={base} look={q.look} /></span><div><small>{q.role}</small><Hearts base={base} n={n} s={1} /><p>{got ? got.hearts >= HEARTS ? 'Có ngươi ở đây, trời đất này bớt rộng đi nhiều.' : 'Đúng thứ ta đang cần. Đa tạ ngươi!' : q.say[line]}</p></div></div>
    {got ? <ul className="nt-dawn gifts"><li><Icon base={base} id="vang" /><span>Tạ lễ</span><b>+{fmt(got.gold)}</b></li>{got.mount && <li><Steed base={base} id={got.mount} s={1} /><span>{MOUNTS.find((m) => m.id === got.mount)!.name}</span><b>Mới</b></li>}{got.decor && <li><Icon base={base} id="tim" /><span>{F.decorOf(got.decor[0]).name} để bày</span><b>×{got.decor[1]}</b></li>}</ul>
      : <div className="nt-ask"><Icon base={base} id={f.id} s={2} /><div><b>{f.done ? 'Hôm nay đủ rồi, mai lại ghé nhé' : `${F.itemName(f.id)} ×${f.n}`}</b><small>{f.done ? 'Mỗi ngày nhờ một việc' : `Bạn có ${st.bag[f.id] || 0} · tạ ${fmt(f.gold)} vàng`}</small></div>{!f.done && <button type="button" className="nt-btn hot" disabled={!f.ready} onClick={() => { const r = F.help(st, q); if (r) { setGot(r); tell(r.mount ? 'rare' : 'levelup'); touch(); } }}>Tặng</button>}</div>}
    {!got && n < 3 && q.gift && <p className="nt-none">Thân thiết ba tim sẽ có quà{q.gift.mount ? ': một thứ để cưỡi mây' : ''}.</p>}
    {q.shop === 'mount' && <><h3>Vạn Bảo Các</h3>{MOUNTS.filter((m) => m.price).map((m) => <div key={m.id} className="nt-row"><Steed base={base} id={m.id} s={1} /><div><b>{m.name}</b><small>Bay trên biển mây</small></div><button type="button" className="nt-btn" disabled={st.mounts.includes(m.id) || st.gold < m.price!} onClick={() => { if (F.buyMount(st, m.id)) { tell('rare'); touch(); } }}>{st.mounts.includes(m.id) ? 'Đã có' : <><Icon base={base} id="vang" s={1} />{fmt(m.price!)}</>}</button></div>)}</>}
    <div className="nt-half"><button type="button" className="nt-btn" onClick={() => { setGot(null); setLine((line + 1) % q.say.length); }}>Hỏi chuyện</button><button type="button" className="nt-btn" onClick={close}>Từ biệt</button></div>
  </Box>;
}
export const Lore = ({ base, q, close }: { base: string; q: Stone; close: () => void }) => <div className="nt-veil" role="dialog" aria-modal="true" aria-label={q.title} onClick={close}><section className="nt-stone"><h2>{q.title}</h2><p>{q.text}</p>{F.ARRAYS.filter((a) => a.from === q.title).map((a) => <p key={a.id} className="gift">Mặt sau khắc {a.name}. Xem trong Bàn vẽ ở ruộng.</p>)}{q.dragon && <p className="gift"><Steed base={base} id="rong" s={2} />Bạn đã đọc hết tiên tích. Thanh Long thức giấc, nguyện đưa bạn đi.</p>}<button type="button" className="nt-btn" onClick={close}>{q.first ? 'Ghi vào Kỳ Văn' : 'Đặt tay lên đá rồi đi'}</button></section></div>;

const TONE: Record<string, [string, string]> = { '': ['#69ba5f', '#3a8650'], ha: ['#4fa658', '#2a7442'], thu: ['#d6a248', '#c2552c'], dong: ['#eaf4fb', '#8fb4d4'], xuan: ['#8ccc74', '#ec98b4'], thanhvan: ['#6cae7c', '#2e6c5c'], hannguyet: ['#4a64a8', '#2a3c78'], xichviem: ['#8a4c40', '#4a2a30'], loivan: ['#7a68b0', '#483a78'], thankhu: ['#ecd08a', '#b08a48'] };
const way = (z: number) => { const a = Math.atan2(ISLES[z].cy - 18, ISLES[z].cx - 13) / Math.PI * 4; return ['đông', 'đông nam', 'nam', 'tây nam', 'tây', 'tây bắc', 'bắc', 'đông bắc'][(Math.round(a) + 8) % 8]; };
export function Atlas({ base, st, touch, close, game, go }: Ctx & { go: (z: number) => void }) {
  const [tab, setTab] = useState(0), G = game.current, here = G?.roam.z ?? 0, [pick, setPick] = useState(here < ISLES.length ? here : 0), cv = useRef<HTMLCanvasElement>(null), w = useMemo(buildWorld, []), q = ISLES[pick], been = st.been.includes(q.id), me = G ? [G.p.x / 16 + WORLD.ox, G.p.y / 16 + WORLD.oy] : [0, 0];
  useEffect(() => {
    const g = cv.current?.getContext('2d'); if (!g) return; const im = g.createImageData(WORLD.w, WORLD.h), rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const put = (i: number, c: number[]) => { im.data.set([...c, 255], i * 4); };
    for (let i = 0; i < w.tiles.length; i++) {
      const z = w.zone[i], t = z > 9 ? TILE.cloud : w.tiles[i], x = i % WORLD.w, y = Math.floor(i / WORLD.w); if (t === TILE.cloud) { let d = 0; for (let k = 1; k < 4; k++) if (y >= k && w.tiles[i - k * WORLD.w] !== TILE.cloud && w.zone[i - k * WORLD.w] < 10) d = d || k; put(i, d ? rgb(d > 2 ? '#6f9fd0' : '#5a80b0') : rgb((Math.sin(x * .21 + y * .05) + Math.sin(y * .33 - x * .07) > 1.1) ? '#c4e0f6' : '#9cc8ee')); continue; }
      const isle = ISLES[z], seen = !isle || st.been.includes(isle.id), [a, b] = TONE[isle?.look ?? 'ha'] || TONE['']; let c = a; if (!seen) c = (x + y) % 2 ? '#b8cde4' : '#aabfda'; else if (t === 2 || t === 3) c = isle?.look === 'xichviem' ? '#ff8a3c' : '#4a9fd8'; else if (t === 1 || t === 5 || t === 8) c = '#f0dcae'; else if (t === 7) c = '#6a5860'; else if (w.solid[i]) c = b; put(i, rgb(c));
    } g.putImageData(im, 0, 0);
    if (G) for (const k in st.plots) { const [x, y] = k.split(',').map(Number); g.fillStyle = '#8a5a3c'; g.fillRect(x + WORLD.ox, y + WORLD.oy, 1, 1); }
  }, [w, st, G, tab]);
  return <Box title="Vân Hải" close={close} wide><div className="nt-tabs" role="tablist">{['Bản đồ', 'Bay', 'Kỳ văn', 'Người'].map((t, i) => <button key={t} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)}>{t}</button>)}</div>
    {tab === 0 && <><div className="nt-map"><canvas ref={cv} width={WORLD.w} height={WORLD.h} /><i className="me" style={{ left: `${me[0] / WORLD.w * 100}%`, top: `${me[1] / WORLD.h * 100}%` }} />{ISLES.map((i, z) => <button key={i.id} type="button" aria-pressed={z === pick} aria-label={st.been.includes(i.id) ? i.name : 'Vùng đất chưa tới'} style={{ left: `${(i.cx + WORLD.ox) / WORLD.w * 100}%`, top: `${(i.cy + WORLD.oy) / WORLD.h * 100}%` }} onClick={() => setPick(z)}>{st.been.includes(i.id) ? i.name : '?'}</button>)}</div>
      <div className="nt-ask land"><div><b>{been ? q.name : 'Chưa từng tới'}</b><small>{been ? q.about : `Từ nhà bay về phía ${way(pick)}, theo các đốm sáng`}</small></div>{been && <button type="button" className="nt-btn hot" disabled={!!G?.roam.up === false && here === pick} onClick={() => go(pick)}>{here === pick && !G?.roam.up ? 'Đang ở đây' : 'Bay tới'}</button>}</div></>}
    {tab === 1 && <div className="nt-steeds">{MOUNTS.map((m) => { const have = st.mounts.includes(m.id); return <button key={m.id} type="button" disabled={!have} aria-pressed={st.mount === m.id} onClick={() => { st.mount = m.id; touch(); }}><Steed base={base} id={m.id} s={1.5} dim={!have} /><span><b>{m.name}</b><small>{have ? st.mount === m.id ? 'Đang cưỡi' : 'Chạm để cưỡi' : m.how}</small></span></button>; })}</div>}
    {tab === 2 && <><p className="nt-sum">Tiên tích đã đọc <b>{STONE_LIST.filter((s) => st.lore.includes(s.title)).length}/{STONE_LIST.length}</b></p><div className="nt-tales">{STONE_LIST.map((s) => { const on = st.lore.includes(s.title); return <div key={s.title} className={on ? '' : 'no'}><b>{on ? s.title : '???'}</b><small>{on ? s.text : s.z < ISLES.length ? st.been.includes(ISLES[s.z].id) ? `Còn ở ${ISLES[s.z].name}` : 'Ở một vùng đất xa' : 'Trên một hòn đảo trôi'}</small></div>; })}</div></>}
    {tab === 3 && <div className="nt-folk">{NPCS.map((n) => { const on = st.been.includes(n.isle); return <div key={n.id} className={on ? '' : 'no'}>{on ? <Folk base={base} look={n.look} s={1.5} /> : <em>?</em>}<div><b>{on ? n.name : 'Chưa gặp'}</b><small>{on ? `${n.role}, ${ISLES[isleOf(n.isle)].name}` : 'Còn nhiều nơi chưa tới'}</small>{on && <Hearts base={base} n={st.friend[n.id] || 0} />}</div></div>; })}</div>}
  </Box>;
}
export { Hero };
