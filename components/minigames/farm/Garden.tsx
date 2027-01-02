'use client';
import { useRef, useState, type PointerEvent as PE } from 'react';
import * as F from '@/lib/farm';
import { ISLES, isleOf, STELES } from '@/lib/world';
import { SCENE, V } from './art';
import { Box, cell, fmt, Icon, type Ctx } from './Farm';

// The panels of the field: the drawing board, the book of herbs, the formations, the World Tree, and the card of a herb seen for the first time.
const { x: FX, y: FY, w: FW, h: FH } = F.FIELD;
const WAY: Record<F.Trait, string> = {
  ring: 'Ở lại ruộng. Đi qua cột nào thì cột đó ngân, hàng trên nốt cao, hàng dưới nốt trầm. Tọa thiền thì gió tự chơi cả bài.', run: 'Nhổ lên là bỏ chạy. Đuổi kịp được thêm vàng.', walk: 'Đêm xuống thì đi dạo quanh ruộng, sáng lại về chỗ cũ.', glow: 'Phát sáng khi trời tối.', turn: 'Luôn ngoảnh theo bạn.', butterfly: 'Hái lên thì bướm bay ra.',
  star: 'Mỗi lần hái có sao rơi.', cloud: 'Hái lên thì hóa mây bay đi.', boom: 'Chín nổ tung như pháo.', snow: 'Hái lên thì tuyết rơi.', spark: 'Tóe lửa linh khí khi hái.', coin: 'Mỗi bông giấu vài đồng vàng.', rainbow: 'Hái lên thì có cầu vồng.',
};
const Shape = ({ a, known = true }: { a: F.Shape; known?: boolean }) => <i className="nt-shape" style={{ gridTemplateColumns: `repeat(${a.rows[0].length}, 1fr)`, width: a.rows[0].length * 10 }} aria-hidden="true">{a.rows.flatMap((r, j) => [...r].map((c, i) => <b key={`${i},${j}`} className={known && c !== '.' && c !== ' ' ? c : ''} />))}</i>;

export function Field({ base, st, touch, close, game, tell }: Ctx & { tell: (n: string) => void }) {
  const can = F.HERBS.filter((h) => F.canGrow(st, h) && (st.bag[`s:${h.id}`] || (h.seed > 0 && F.known(st, h) && st.lv >= h.lv))), first = st.seed && can.some((h) => h.id === st.seed.slice(2)) ? st.seed.slice(2) : can[0]?.id || '';
  const [tab, setTab] = useState(0), [brush, setBrush] = useState(first), [shape, setShape] = useState<{ a: F.Shape; was: Record<string, string> } | null>(null), [note, setNote] = useState(''), [look, setLook] = useState(''), pen = useRef(false), last = useRef('');
  const grid = useRef<HTMLDivElement>(null), herb = F.HERBS.find((h) => h.id === look), snd = game.current?.snd;
  const others = [brush, ...can.map((h) => h.id).filter((id) => id !== brush && id !== 'phonglinh')].filter((id) => can.some((h) => h.id === id));
  const draw = (x: number, y: number) => {
    const k = F.key(x, y); if (!F.inField(x, y) || k === last.current) return; last.current = k;
    if (shape) { st.plan = { ...shape.was }; F.stamp(st, shape.a, x, y, others); } else if (brush === '*') delete st.plan[k]; else st.plan[k] = brush; snd?.pluck(brush === 'phonglinh' ? 15 - (y - FY) : 5 + (x - FX) % 9, .26); touch();
  };
  const at = (e: PE) => { const r = grid.current!.getBoundingClientRect(); draw(FX + Math.floor((e.clientX - r.left) / r.width * FW), FY + Math.floor((e.clientY - r.top) / r.height * FH)); };
  const use = (a: F.Shape) => { const need = new Set(a.rows.join('').replace(/[. ]/g, '')).size; if (others.length < need) { setNote(`Cần ${need} loại cây khác nhau, bạn mới có ${others.length}`); return; } const was = { ...st.plan }; setShape({ a, was }); F.stamp(st, a, FX + (FW >> 1), FY + (FH >> 1), others); setNote(''); setTab(0); touch(); };
  const go = () => { F.mark(st, 'plan'); setShape(null); touch(); tell('tick'); close(); game.current?.garden.sowPlan(); };
  const have = F.HERBS.filter((h) => h.mix && F.known(st, h)).length, all = F.HERBS.filter((h) => h.mix).length, drawn = F.planned(st);
  const Mini = ({ id, s = 1 }: { id: string; s?: number }) => <Icon base={base} id={`h:${id}`} s={s} />;
  return <Box title="Ruộng linh thảo" close={close} wide>
    <div className="nt-tabs" role="tablist">{['Bàn vẽ', `Phổ ${have}/${all}`, 'Trận đồ'].map((t, i) => <button key={t} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)}>{t}</button>)}</div>
    {tab === 0 && <>
      <div className="nt-strip brush">{can.map((h) => <button key={h.id} type="button" aria-label={h.name} aria-pressed={brush === h.id} onClick={() => { setBrush(h.id); if (shape) { st.plan = { ...shape.was }; setShape(null); touch(); } }}><Mini id={h.id} s={1.5} /><small>{st.bag[`s:${h.id}`] ? `${st.bag[`s:${h.id}`]} hạt` : `${h.seed} vàng`}</small></button>)}
        <button type="button" aria-label="Để trống" aria-pressed={brush === ''} onClick={() => { setBrush(''); setShape(null); }}><em>×</em><small>Để trống</small></button><button type="button" aria-label="Xóa nét" aria-pressed={brush === '*'} onClick={() => { setBrush('*'); setShape(null); }}><em>⌫</em><small>Xóa nét</small></button></div>
      <p className="nt-hint">{shape ? `${shape.a.name}: chạm ô khác để dời` : brush === '' ? 'Ô trống giữa hai cây hợp nhau sẽ mọc giống lạ' : brush === '*' ? 'Ô không vẽ thì gieo theo hạt trong túi' : F.herbOf(brush)?.name}</p>
      <div ref={grid} className="nt-board" role="application" aria-label="Bàn vẽ ruộng, kéo ngón tay để tô" style={{ gridTemplateColumns: `repeat(${FW}, 1fr)` }} onPointerDown={(e) => { pen.current = true; last.current = ''; e.currentTarget.setPointerCapture(e.pointerId); at(e); }} onPointerMove={(e) => { if (pen.current) at(e); }} onPointerUp={() => { pen.current = false; }} onPointerCancel={() => { pen.current = false; }}>
        {Array.from({ length: FW * FH }, (_, i) => { const x = FX + i % FW, y = FY + Math.floor(i / FW), k = F.key(x, y), p = st.plan[k], now = st.plots[k]?.h, near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => { const n = F.key(x + a, y + b); return st.plan[n] ?? st.plots[n]?.h; }), kin = p === '' && near.some((a, m) => near.some((b, n) => n < m && F.mixOf(a, b))); return <span key={k} className={p === '' ? 'bare' : p ? 'on' : ''}>{p ? <Mini id={p} /> : p === '' ? <em className={kin ? 'kin' : ''}>{kin ? '✦' : '·'}</em> : now ? <i className="now"><Mini id={now} /></i> : null}</span>; })}
      </div>
      <p className="nt-hint">✦ hai cây cạnh ô này hợp nhau</p>
      <div className="nt-trio"><button type="button" className="nt-btn" disabled={!drawn} onClick={() => { st.plan = {}; setShape(null); touch(); }}>Xóa hết</button><button type="button" className="nt-btn" disabled={brush === '' || brush === '*'} onClick={() => { for (let y = FY; y < FY + FH; y++) for (let x = FX; x < FX + FW; x++) if (st.plan[F.key(x, y)] === undefined) st.plan[F.key(x, y)] = brush; touch(); }}>Tô kín</button><button type="button" className="nt-btn hot" disabled={!drawn} onClick={go}>Gieo</button></div></>}
    {tab === 1 && <>
      {herb ? <div className="nt-leaf"><span><Mini id={herb.id} s={3.4} /></span><div><b>{F.known(st, herb) ? herb.name : 'Giống chưa gặp'}</b>{F.known(st, herb) ? <><small>{herb.trait ? WAY[herb.trait] : herb.glow ? WAY.glow : 'Một loài hiền lành.'}</small><small>Bán {fmt(herb.sell)} vàng{herb.trait !== 'ring' ? ` · đã hái ${st.herbs[herb.id] || 0}` : ''}</small></> : <small>Trồng hai cây hợp nhau quanh một ô trống, hoặc hái cây này khi cây kia đứng cạnh.</small>}{herb.mix && <small className="nt-kin">{herb.mix.map((id, i) => { const seen = F.known(st, herb) || (st.herbs[id] && (i === 0 || (st.herbs[id] || 0) >= 20 || !st.herbs[herb.mix![0]])); return <span key={id}>{i > 0 && ' + '}{seen ? <><Mini id={id} />{F.herbOf(id).name}</> : '?'}</span>; })}</small>}</div></div> : <p className="nt-hint">Chạm một giống để xem</p>}
      <div className="nt-grid small book">{F.HERBS.map((h) => { const on = F.known(st, h); return <button key={h.id} type="button" className={`nt-cell${on ? ' got' : ''}`} aria-pressed={look === h.id} aria-label={on ? h.name : 'Chưa gặp'} onClick={() => { setLook(h.id); if (on) snd?.pluck(5 + F.HERBS.indexOf(h) % 11, .3); }}><i className={on ? '' : 'dark'}><Mini id={h.id} s={1.7} /></i></button>; })}</div></>}
    {tab === 2 && <>{note && <p className="nt-hint no">{note}</p>}<p className="nt-hint">Cùng màu là cùng một loại cây. Ô chìm phải khác cây chính. Trận còn đứng thì còn linh nghiệm.</p>{F.ARRAYS.map((a) => { const on = F.arrayKnown(st, a), live = F.active(st, a.id); return <div key={a.id} className={`nt-array${live ? ' live' : ''}`}><Shape a={a} known={on} /><div><b>{on ? a.name : 'Trận chưa biết'}</b><small>{on ? a.power : `Khắc trên bia "${a.from}", ${ISLES[isleOf(STELES.find((q) => q.title === a.from)!.isle)].name}`}</small>{live && <small className="up">Đang linh nghiệm</small>}</div>{on && !live && <button type="button" className="nt-btn" onClick={() => use(a)}>Vẽ</button>}</div>; })}</>}
  </Box>;
}

export function TreeBox({ base, st, touch, close, game, tell }: Ctx & { tell: (n: string) => void }) {
  const lv = st.tree.lv, age = F.TREE[lv], r = SCENE.world[`wt${lv}`], z = Math.min(2.4, 170 / r[3], 210 / r[2]);
  const give = () => { const got = F.feed(st); if (!got.gave.length) return; touch(); got.gave.slice(0, 8).forEach((_, i) => game.current?.snd.pluck(5 + i, .36, i * .06)); if (got.grew) { close(); game.current?.treeGrew(); } else tell('equip'); };
  return <Box title={F.TREE_NAME(lv)} close={close}>
    <div className="nt-tree"><i className="nt-px" style={cell(`${base}/world.png${V}`, r[0], r[1], r[2], r[3], SCENE.size.world[0], SCENE.size.world[1], z)} /></div>
    {age ? <><ul className="nt-dawn gifts">{age.need.map((q) => { const left = F.treeLeft(st, q), own = F.treeHas(st, q.id); return <li key={q.id} className={left <= 0 ? 'ok' : ''}><Icon base={base} id={q.id === 'mix' ? 'h:nguyetquang' : q.id} /><span>{q.id === 'mix' ? 'Linh thảo lai, loại nào cũng được' : F.itemName(q.id)}{left > 0 && own > 0 && <small>Bạn có {own}</small>}</span><b>{q.n - left}/{q.n}</b></li>; })}</ul>
      <p className="nt-gift"><small>Khi lớn thêm một tuổi</small>{age.gift}</p><button type="button" className="nt-btn hot" disabled={!F.treeHungry(st)} onClick={give}>{F.treeHungry(st) ? 'Dâng cho cây' : 'Chưa có gì cây cần'}</button></>
      : <p>Cây đã chạm trời. Đêm xuống hãy ngồi lại dưới gốc mà ngắm.</p>}
    {lv > 0 && <><h3>Cây đã cho</h3><ul className="nt-had">{F.TREE.slice(0, lv).map((a) => <li key={a.name}>{a.gift}</li>)}</ul></>}
  </Box>;
}
export function Bloom({ base, st, id, done }: { base: string; st: F.Farm; id: string; done: () => void }) {
  const h = F.herbOf(id), n = F.HERBS.filter((x) => x.mix && F.known(st, x)).length; return <div className="nt-veil" role="dialog" aria-modal="true" aria-label="Giống mới"><section className="nt-box nt-caught bloom"><div className="nt-rays" aria-hidden="true" /><div className="nt-stand"><Icon base={base} id={`h:${id}`} s={6} /></div><small>Giống mới thứ {n}</small><h2>{h.name}</h2><p>{h.trait ? WAY[h.trait] : WAY.glow}</p>{h.mix && <p className="nt-kin">{h.mix.map((x, i) => <span key={x}>{i > 0 && ' + '}<Icon base={base} id={`h:${x}`} s={1} />{F.herbOf(x).name}</span>)}</p>}<p>Được 3 hạt giống. Tiệm cũng bắt đầu bán.</p><button type="button" className="nt-btn hot" onClick={done}>Ghi vào Phổ</button></section></div>;
}
