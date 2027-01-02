'use client';
import { useRef, useState, type PointerEvent as PE } from 'react';
import * as F from '@/lib/farm';
import { ISLES, isleOf, STELES } from '@/lib/world';
import { SCENE, V } from './art';
import { Box, cell, Icon, type Ctx } from './Farm';

// The panels of the field: drawing on it, the book of colours, the formations; the World Tree; and the ribbon for a herb seen for the first time.
const WAY: Record<F.Trait, string> = {
  ring: 'Ở lại ruộng và ngân khi bạn đi qua.', run: 'Nhổ lên là bỏ chạy, đuổi kịp được thêm vàng.', walk: 'Đêm xuống thì đi dạo quanh ruộng.', glow: 'Phát sáng khi trời tối.', turn: 'Luôn ngoảnh theo bạn.', butterfly: 'Hái lên thì bướm bay ra.',
  star: 'Mỗi lần hái có sao rơi.', cloud: 'Hái lên thì hóa mây bay đi.', boom: 'Chín nổ tung như pháo.', snow: 'Hái lên thì tuyết rơi.', spark: 'Tóe lửa linh khí khi hái.', coin: 'Giấu vài đồng vàng.', rainbow: 'Hái lên thì có cầu vồng.',
};
const Dots = ({ el }: { el: string }) => <span className="nt-dots" role="img" aria-label={[...el].map((e) => F.EL_NAME[e as F.El]).join(', ')}>{[...el].map((e) => <i key={e} style={{ background: F.EL_RGB[e as F.El] }} />)}</span>;
const Shape = ({ a, known = true }: { a: F.Shape; known?: boolean }) => <i className="nt-shape" style={{ gridTemplateColumns: `repeat(${a.rows[0].length}, 1fr)`, width: a.rows[0].length * 8 }} aria-hidden="true">{a.rows.flatMap((r, j) => [...r].map((c, i) => <b key={`${i},${j}`} className={known && c !== '.' && c !== ' ' ? c : ''} />))}</i>;

export function Field({ base, st, touch, close, game }: Ctx) {
  const L = F.landOf(st), all = F.HERBS.filter((h) => F.known(st, h) && (!h.found || st.herbs[h.id] || st.bag[`s:${h.id}`])).sort((a, b) => Number(!!F.lacks(st, a)) - Number(!!F.lacks(st, b)) || Number(!a.free) - Number(!b.free)), ok = all.filter((h) => !F.lacks(st, h) && h.trait !== 'ring').map((h) => h.id);
  const [tab, setTab] = useState(0), [brush, setBrush] = useState(all[0].id), [look, setLook] = useState('');
  const pen = useRef(false), wipe = useRef(false), last = useRef(''), grid = useRef<HTMLDivElement>(null), herb = F.HERBS.find((h) => h.id === look), snd = game.current?.snd, why = F.lacks(st, F.herbOf(brush)), drawn = Object.keys(st.plan).length;
  const done = () => { touch(); close(); game.current?.garden.sowPlan(); };
  const at = (e: PE, start = false) => { const r = grid.current!.getBoundingClientRect(), x = L.x + Math.floor((e.clientX - r.left) / r.width * L.w), y = L.y + Math.floor((e.clientY - r.top) / r.height * L.h), k = F.key(x, y); if (!F.inLand(st, x, y) || k === last.current) return; last.current = k; if (start) wipe.current = st.plan[k] === brush; if (wipe.current) delete st.plan[k]; else st.plan[k] = brush; const el = F.herbOf(brush).el; snd?.note(el[0], 5 + (x - L.x) % 9, .26); touch(); };
  const use = (a: F.Shape) => { const order = [...ok].sort((p, q) => F.HERBS.findIndex((h) => h.id === p) - F.HERBS.findIndex((h) => h.id === q)), five = ['camlo', 'thanhlinh', 'bangtam', 'tuyetlien', 'linhchi'].filter((id) => ok.includes(id)), herbs = [...five, ...order.filter((id) => !five.includes(id))]; st.plan = {}; if (F.stamp(st, a, herbs)) done(); };
  return <Box title="Ruộng" close={done} wide>
    <div className="nt-tabs" role="tablist">{['Vẽ', `Phổ màu ${F.kinds(st)}/30`, 'Trận pháp'].map((t, i) => <button key={t} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)}>{t}</button>)}</div>
    {tab === 0 && <>
      <p className="nt-hint">{why ? `${F.herbOf(brush).name}: ${why.toLowerCase()}, sẽ gieo khi đủ` : drawn ? 'Ô bạn vẽ luôn mọc đúng cây đó' : 'Ruộng tự gieo năm màu. Thích thì chọn cây rồi tô.'}</p>
      <div className="nt-strip brush">{all.map((h) => { const no = F.lacks(st, h); return <button key={h.id} type="button" aria-label={h.name} className={no ? 'no' : ''} aria-pressed={brush === h.id} onClick={() => setBrush(h.id)}><Icon base={base} id={`h:${h.id}`} s={1.4} /><small>{no || (h.free || st.bag[`s:${h.id}`] ? h.free ? 'Luôn có' : `${st.bag[`s:${h.id}`]} hạt` : `${h.seed} vàng`)}</small></button>; })}</div>
      <div ref={grid} className="nt-board" role="application" aria-label="Kéo ngón tay để tô, tô lại để xóa" style={{ gridTemplateColumns: `repeat(${L.w}, 1fr)` }} onPointerDown={(e) => { pen.current = true; last.current = ''; e.currentTarget.setPointerCapture(e.pointerId); at(e, true); }} onPointerMove={(e) => { if (pen.current) at(e); }} onPointerUp={() => { pen.current = false; }} onPointerCancel={() => { pen.current = false; }}>
        {Array.from({ length: L.w * L.h }, (_, i) => { const k = F.key(L.x + i % L.w, L.y + Math.floor(i / L.w)), p = st.plan[k], now = st.plots[k]?.h; return <span key={k} className={p ? F.lacks(st, F.herbOf(p)) && now !== p ? 'on no' : 'on' : ''}>{p || now ? <i className={p ? '' : 'now'}><Icon base={base} id={`h:${p || now}`} s={.95} /></i> : null}</span>; })}
      </div>
      <div className="nt-half"><button type="button" className="nt-btn" disabled={!drawn} onClick={() => { st.plan = {}; touch(); }}>Để tự nhiên</button><button type="button" className="nt-btn hot" onClick={done}>Xong</button></div></>}
    {tab === 1 && <>
      {herb && F.known(st, herb) ? <div className="nt-leaf"><span><Icon base={base} id={`h:${herb.id}`} s={2.6} /></span><div><b>{herb.name}</b><Dots el={herb.el} /><small>{herb.trait ? WAY[herb.trait] : herb.glow ? WAY.glow : 'Lớn nhanh, dễ chiều.'}</small></div></div> : <p className="nt-hint">Các chấm màu đứng cạnh nhau trên ruộng thì pha ra cây đó</p>}
      {[2, 3, 4, 5].map((n) => <div key={n}><h3>{['', '', 'Hai màu', 'Ba màu', 'Bốn màu', 'Đủ năm màu'][n]}</h3><div className="nt-grid small book">{F.HERBS.filter((h) => h.mix && h.el.length === n).map((h) => { const on = F.known(st, h); return <button key={h.id} type="button" className={`nt-cell${on ? ' got' : ''}`} aria-pressed={look === h.id} aria-label={on ? h.name : 'Chưa gặp'} onClick={() => { setLook(h.id); if (on) [...h.el].forEach((e, i) => snd?.note(e, 7 + i * 2, .3, i * .12)); }}><i className={on ? '' : 'dark'}><Icon base={base} id={`h:${h.id}`} s={1.4} /></i><Dots el={h.el} /></button>; })}</div></div>)}</>}
    {tab === 2 && <>{F.ARRAYS.map((a) => { const on = F.arrayKnown(st, a), live = F.active(st, a.id), need = Math.max(2, new Set(a.rows.join('').replace(/[. ]/g, '')).size); return <div key={a.id} className={`nt-array${live ? ' live' : ''}${on ? '' : ' no'}`}><Shape a={a} known={on} /><div><b>{on ? a.name : 'Trận chưa biết'}</b><small>{on ? a.power : `Đọc bia ở ${ISLES[isleOf(STELES.find((q) => q.title === a.from)!.isle)].name}`}</small></div>{on && <button type="button" className="nt-btn" disabled={live || ok.length < need} onClick={() => use(a)}>{live ? 'Đang bật' : ok.length < need ? `Cần ${need} màu` : 'Bày'}</button>}</div>; })}</>}
  </Box>;
}

export function TreeBox({ base, st, close }: Ctx) {
  const lv = st.tree.lv, age = F.TREE[lv], r = SCENE.world[`wt${lv}`], z = Math.min(2, 130 / r[3], 190 / r[2]), have = F.kinds(st); const line = (name: string, hint: string, n: number, m: number) => <div className={`nt-want${n >= m ? ' ok' : ''}`}><div><b>{name}</b><em>{Math.min(n, m)}/{m}</em></div><span><i style={{ transform: `scaleX(${Math.min(1, n / m)})` }} /></span><small>{hint}</small></div>;
  return <Box title={F.TREE_NAME(lv)} close={close}>
    <div className="nt-tree"><i className="nt-px" style={cell(`${base}/world.png${V}`, r[0], r[1], r[2], r[3], SCENE.size.world[0], SCENE.size.world[1], z)} /></div>
    {age ? <>{line('Giống màu đã pha', 'Tự có khi bạn hái cây trên ruộng', have, age.kinds)}{line('Báu vật Vân Hải', 'Nhặt ở đảo nào cũng được, lại gần là cây tự nhận', st.tree.fed, age.gems)}<p className="nt-gift"><small>Lớn thêm một tuổi sẽ cho</small>{age.gift}</p></> : <p>Cây đã chạm trời. Đêm xuống hãy ngồi lại dưới gốc mà ngắm.</p>}
    {lv > 0 && <><h3>Cây đã cho</h3><ul className="nt-had">{F.TREE.slice(0, lv).map((a) => <li key={a.name}>{a.gift}</li>)}</ul></>}
  </Box>;
}
/** A herb never seen before. It comes and goes by itself. */
export function Fresh({ base, st, id }: { base: string; st: F.Farm; id: string }) { const h = F.herbOf(id), [n] = useState(() => F.kinds(st)); return <div className="nt-fresh" role="status"><span><Icon base={base} id={`h:${id}`} s={2} /></span><small>Giống màu thứ {n}/30</small><b>{h.name}</b><Dots el={h.el} /></div>; }
