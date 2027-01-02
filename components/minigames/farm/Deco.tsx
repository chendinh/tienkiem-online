'use client';
import { useState } from 'react';
import * as F from '@/lib/farm';
import * as B from '@/lib/bazaar';
import { FENCES, FLOORS, GARDEN, patternOf, PIECES, SETS, type DecorKind } from '@/lib/decor';
import { DECO, SCENE, V } from './art';
import { Box, cell, fmt, Icon, type Ctx } from './Farm';
import type { Brush, Hud } from './game';

// Arranging the island, the bazaar with its prices of the hour, the strange boxes, and the book of series.
const px = (base: string, sheet: string, r: number[], size: number[], w: number, h: number, top = 2) => cell(`${base}/${sheet}.png${V}`, r[0], r[1], r[2], r[3], size[0], size[1], Math.min(top, w / r[2], h / r[3]));
/** A picture of anything the bazaar has: a piece, a garden thing, a floor or a fence. */
export function Ware({ base, st, id, w = 56, h = 52 }: { base: string; st: F.Farm; id: string; w?: number; h?: number }) {
  const [k, v] = id.split(':');
  if (k === 'nen') { const i = DECO.floors.indexOf(v), z = 1.5; return <i className="nt-px nt-floor" style={{ width: 48, height: 48, backgroundImage: `url(${base}/floor.png${V})`, backgroundPosition: `0 ${-i * 16 * z}px`, backgroundSize: `${64 * z}px ${DECO.floors.length * 16 * z}px`, clipPath: 'inset(0 0 24px 0)', marginBottom: -12 }} />; }
  if (k === 'rao') return <span className="nt-rail">{[0, 1].map((i) => <i key={i} className="nt-px" style={px(base, 'decor', DECO.decor[`rao_${v}${i ? '_r' : ''}`], DECO.size, 40, 40, 1.6)} />)}<i className="nt-px" style={px(base, 'decor', DECO.decor[`rao_${v}`], DECO.size, 40, 40, 1.6)} /></span>;
  const d = F.decorOf(id); if (!d) return <i className="nt-px" style={px(base, 'decor', DECO.decor[id], DECO.size, w, h)} />; if (d.set) return <i className="nt-px" style={px(base, 'decor', DECO.decor[id], DECO.size, w, h)} />;
  return <i className="nt-px" style={d.build ? px(base, 'build', SCENE.build[id], SCENE.size.build, w, h) : px(base, `things_${F.SEASON_KEY[F.seasonOf(st.day)]}`, SCENE.things[id], SCENE.size.things, w, h)} />;
}
const Stars = ({ n }: { n: number }) => <span className="nt-stars" role="img" aria-label={`${n} sao trên 5`}>{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < n ? 'on' : ''}>★</i>)}</span>;

/** While arranging, this takes the place of everything else at the top: how beautiful it is by now, and the way out. */
export function DecoBar({ view, done, book, shop }: { view: B.View; done: () => void; book: () => void; shop: () => void }) {
  const from = B.STARS[view.star - 1] || 0, k = view.star >= 5 ? 1 : (view.score - from) / (view.next - from);
  return <header className="nt-decobar"><div><div className="nt-decoscore"><Stars n={view.star} /><span className="nt-bar bare"><i style={{ transform: `scaleX(${k})`, background: '#ffd35e' }} /></span></div><small>{view.tip}</small></div>
    <div className="nt-decobtns"><button type="button" onClick={book}>Sổ bộ</button><button type="button" onClick={shop}>Tiệm</button><button type="button" className="nt-leave" onClick={done} aria-label="Xong, thoát bày trí">✕ Xong</button></div></header>;
}
const KINDS = ['Kho', 'Cây cảnh', 'Nền', 'Rào'] as const, HINT = { wipe: 'Kéo ngón tay để xóa nền và rào', clear: 'Chạm vào cây dại hay đá để dọn, được gỗ và đá', floor: 'Kéo ngón tay trên đất để vẽ', fence: 'Kéo ngón tay trên đất để vẽ' };
export function Tray({ base, st, hud, take, paint, flip, put, stow, shelve, shop, restyle, byHand, undo, clear }: { restyle: () => void; byHand: (on: boolean) => void; undo: () => void; clear: () => void; base: string; st: F.Farm; hud: Hud; take: (k: string) => void; paint: (b: Brush | null) => void; flip: () => void; put: () => void; stow: () => void; shelve: () => void; shop: () => void }) {
  const [tab, setTab] = useState(0), g = hud.ghost, b = hud.brush, mine = [...GARDEN, ...PIECES].filter((d) => st.store[d.id]), out = st.decor.length + Object.keys(st.floor).length + Object.keys(st.fence).length, pick = (i: number) => { setTab(i); if (b) paint(null); };
  const one = (d: DecorKind, free: boolean) => { const open = free || F.decorOpen(st, d.id), have = st.store[d.id] || 0; return <button key={d.id} type="button" disabled={!have && (!open || st.gold < d.price)} aria-pressed={g?.k === d.id} aria-label={d.name} onClick={() => take(d.id)}><Ware base={base} st={st} id={d.id} /><small>{have ? `×${have}` : open ? fmt(d.price) : `Vượt ${d.after} vùng`}</small></button>; };
  if (!hud.hand) return <div className="nt-tray deco calm"><div className="nt-auto"><button type="button" className="nt-btn hot" disabled={!out && !mine.length} onClick={restyle}>Đổi kiểu</button>{hud.undo && <button type="button" className="nt-btn" onClick={undo}>Hoàn tác</button>}<button type="button" className="nt-btn" onClick={() => byHand(true)}>Tự tay</button></div></div>;
  return <div className={`nt-tray deco${g?.drop ? ' drop' : ''}`}>
    {g?.drop ? <p className="nt-drop">Thả tay để cất vào kho</p> : g ? <div className="nt-hand four"><div><b>{F.decorOf(g.k).name}</b><small>{g.ok ? g.have || g.from ? 'Kéo tới đâu, thả tay là đặt' : `${fmt(F.decorOf(g.k).price)} vàng` : 'Chỗ này vướng'}</small></div><button type="button" className="nt-btn" onClick={flip}>Lật</button><button type="button" className="nt-btn" onClick={g.from ? shelve : stow}>Cất</button><button type="button" className="nt-btn hot" disabled={!g.ok || (!g.have && !g.from && st.gold < F.decorOf(g.k).price)} onClick={put}>Đặt</button></div>
      : b ? <div className="nt-auto"><p>{HINT[b.t]}</p><button type="button" className="nt-btn" disabled={!hud.undo} onClick={undo}>Hoàn tác</button></div>
      : <div className="nt-auto"><button type="button" className="nt-btn hot" onClick={() => byHand(false)}>Thôi, để tự lo</button><button type="button" className="nt-btn" disabled={!hud.undo} onClick={undo}>Hoàn tác</button><button type="button" className="nt-btn" disabled={!out} onClick={clear}>Cất hết</button></div>}
    <div className="nt-tabs" role="tablist">{KINDS.map((k, i) => <button key={k} type="button" role="tab" aria-selected={tab === i} onClick={() => pick(i)}>{k}</button>)}</div>
    <div className="nt-strip">
      {tab === 0 && <>{mine.map((d) => one(d, true))}<button type="button" className="more" onClick={shop}><em>+</em><small>{mine.length ? 'Mua thêm' : 'Ghé tiệm'}</small></button></>}
      {tab === 1 && <><button type="button" aria-pressed={b?.t === 'clear'} className="more" onClick={() => paint(b?.t === 'clear' ? null : { t: 'clear', id: '' })}><Icon base={base} id="cuoc" s={1.6} /><small>Dọn cây</small></button>{GARDEN.map((d) => one(d, false))}</>}
      {tab > 1 && <><button type="button" aria-pressed={b?.t === 'wipe'} className="more" onClick={() => paint(b?.t === 'wipe' ? null : { t: 'wipe', id: '' })}><em>✕</em><small>Xóa</small></button>{(tab === 2 ? FLOORS : FENCES).map((p) => { const id = `${tab === 2 ? 'nen' : 'rao'}:${p.id}`, t = tab === 2 ? 'floor' : 'fence', have = !!p.free || st.own.includes(id), on = b?.t === t && b.id === p.id; return <button key={id} type="button" disabled={!have} aria-pressed={on} aria-label={p.name} onClick={() => paint(on ? null : { t, id: p.id })}><Ware base={base} st={st} id={id} /><small>{have ? p.name : 'Chưa có'}</small></button>; })}</>}
    </div>
  </div>;
}

const Trend = ({ v }: { v: number }) => { const p = Math.round((v - 1) * 100); return <span className={`nt-trend${p > 0 ? ' up' : p < 0 ? ' down' : ''}`}>{p > 0 ? `▲${p}%` : p < 0 ? `▼${-p}%` : 'Giá thường'}</span>; };
/** The price of the last eight parts of the day; the last bar is now. */
const Wave = ({ st, id }: { st: F.Farm; id: string }) => <span className="nt-wave" role="img" aria-label="Giá tám buổi gần đây">{B.history(st, id).map((v, i) => <i key={i} className={i === 7 ? 'now' : ''} style={{ height: `${Math.round(14 + (v - .55) / 1.15 * 86)}%` }} />)}</span>;
const Hour = ({ base, st, good }: { base: string; st: F.Farm; good: boolean }) => <p className="nt-sum hour"><span><Icon base={base} id="vang" s={1} /> <b>{fmt(st.gold)}</b></span><span>Giá buổi {B.hourName(st)}{good ? `, ${B.untilMove(st)} phút nữa đổi` : ''}</span></p>;

export function Market({ base, st, touch, at, go, tell }: Ctx & { at: B.Shop; go: (id: string) => void; tell: (n: string) => void }) {
  const [bought, setBought] = useState(''), list = B.shelf(st, at), [id, setId] = useState(list.find((q) => !q.gone)?.id || list[0].id), q = list.find((x) => x.id === id) || list[0], c = B.priceNow(st, q.id, B.SHOPS[at].cut), d = F.decorOf(q.id), set = d?.set ? SETS.find((s) => s.id === d.set)! : null, own = st.own.includes(q.id), home = at === 'nha';
  return <><Hour base={base} st={st} good />
    <div className="nt-grid wares">{list.map((x) => <button key={x.id} type="button" className={`nt-cell${x.gone ? ' gone' : ''}${!st.own.includes(x.id) ? ' new' : ''}`} aria-pressed={x.id === q.id} aria-label={B_name(x.id)} onClick={() => setId(x.id)}><Ware base={base} st={st} id={x.id} /><small>{x.gone ? 'Đã mua' : fmt(B.priceNow(st, x.id, B.SHOPS[at].cut))}</small>{!x.gone && <Trend v={B.rate(x.id, B.partOf(st)) * B.SHOPS[at].cut} />}</button>)}</div>
    <div className="nt-offer"><div><b>{B_name(q.id)}</b><small>{set ? `Bộ ${set.name} ${B.ownedOf(st, set.id)}/8${own ? ' · đã có' : ' · chưa có'}` : q.id.startsWith('nen') ? 'Nền lát, mua một lần dùng mãi' : 'Hàng rào, mua một lần dùng mãi'}</small></div><Wave st={st} id={q.id} /></div>
    <div className="nt-half"><button type="button" className="nt-btn hot" disabled={q.gone || st.gold < c} onClick={() => { if (B.purchase(st, at, q.id)) { setBought(q.id); tell(own ? 'equip' : 'rare'); touch(); } }}>{q.gone ? 'Đã mua' : st.gold < c ? `Thiếu ${fmt(c - st.gold)}` : <>Mua <Icon base={base} id="vang" s={1} />{fmt(c)}</>}</button>{home && <button type="button" className="nt-btn" disabled={!own} onClick={() => go(q.id)}>Ra xem</button>}</div>
    <p className="nt-none small">{bought === q.id ? set ? `${d.name} sẽ tự về góc ${set.name}` : 'Các góc vườn hợp kiểu sẽ tự thay' : at === 'nha' ? 'Sáng mai có hàng mới. Chợ Vân Tập Trấn và sạp trên mây bán món khác.' : at === 'tran' ? 'Hàng ở trấn nhiều hơn, mỗi sáng đổi một lần.' : 'Hàng lạ giá mềm, mai không còn ở đây nữa.'}</p></>;
}
const B_name = (id: string) => patternOf(id)?.name || F.decorOf(id).name;
export function SellBack({ base, st, touch, tell }: Ctx & { tell: (n: string) => void }) {
  const mine = [...GARDEN, ...PIECES].filter((d) => st.store[d.id]).sort((a, b) => B.rate(b.id, B.partOf(st)) - B.rate(a.id, B.partOf(st)));
  const [id, setId] = useState(mine[0]?.id || ''), q = mine.find((d) => d.id === id) || mine[0];
  return <><Hour base={base} st={st} good />{q && <><div className="nt-offer"><div><b>{q.name}</b><small>Trong kho còn {st.store[q.id]}</small></div><Wave st={st} id={q.id} /></div><button type="button" className="nt-btn hot" onClick={() => { B.sellPiece(st, q.id); tell('equip'); touch(); }}>Bán <Icon base={base} id="vang" s={1} />{fmt(B.offerFor(st, q.id))}</button></>}{mine.length ? <div className="nt-grid wares">{mine.map((d) => <button key={d.id} type="button" className="nt-cell" aria-label={d.name} aria-pressed={d.id === q.id} onClick={() => setId(d.id)}><Ware base={base} st={st} id={d.id} /><small>{fmt(B.offerFor(st, d.id))}</small><Trend v={B.rate(d.id, B.partOf(st))} /><em>{st.store[d.id]}</em></button>)}</div> : <p className="nt-none">Kho trống. Món đang bày ngoài đảo không tính.</p>}</>;
}
/** A strange box: shaken, then open. */
export function Strange({ base, st, touch, tell, go }: Ctx & { tell: (n: string) => void; go: (id: string) => void }) {
  const [phase, setPhase] = useState<'shut' | 'shake' | 'open'>('shut'), [got, setGot] = useState(''), left = B.boxesLeft(st), c = B.boxPrice(st), d = got ? F.decorOf(got) : undefined, set = d?.set && SETS.find((s) => s.id === d.set);
  const open = () => { const id = B.openMystery(st); if (!id) return; setGot(id); setPhase('shake'); tell('tick'); touch(); setTimeout(() => { setPhase('open'); tell('rare'); }, 950); };
  return <><Hour base={base} st={st} good={false} /><div className={`nt-strange ${phase}`}>{phase === 'open' ? <><i className="ray" /><Ware base={base} st={st} id={got} w={120} h={110} /></> : <i className="nt-px box" style={cell(`${base}/decor.png${V}`, DECO.decor.hop[0], DECO.decor.hop[1], DECO.decor.hop[2], DECO.decor.hop[3], DECO.size[0], DECO.size[1], 3)} />}</div>
    <div className="nt-info"><b>{phase === 'open' ? B_name(got) : 'Hộp lạ'}</b><small>{phase === 'open' ? set ? `Bộ ${set.name} ${B.ownedOf(st, set.id)}/8` : 'Dùng mãi không hết' : 'Luôn ra món bạn chưa có'}</small></div>
    <div className="nt-half"><button type="button" className="nt-btn hot" disabled={phase === 'shake' || left <= 0 || st.gold < c} onClick={open}>{left <= 0 ? 'Mai lại có' : st.gold < c ? `Thiếu ${fmt(c - st.gold)}` : <>Mở <Icon base={base} id="vang" s={1} />{fmt(c)}</>}</button><button type="button" className="nt-btn" disabled={phase !== 'open'} onClick={() => go(got)}>Ra xem</button></div><p className="nt-none small">Hôm nay còn {left} hộp</p></>;
}

/** The book: eight series, what one has had in hand, and what they do together. */
export function SetBook({ base, st, close }: Ctx) {
  const [id, setId] = useState(SETS.reduce((a, s) => B.ownedOf(st, s.id) > B.ownedOf(st, a) && B.ownedOf(st, s.id) < 8 ? s.id : a, SETS[0].id)), s = SETS.find((x) => x.id === id)!, shown = B.shownOf(st, id), v = B.scenery(st);
  return <Box title="Sổ sưu tập" close={close} wide><div className="nt-info"><Stars n={v.star} /><small>Cảnh đảo {v.score} điểm{v.star < 5 ? `, tới ${v.next} thêm một sao` : ''} · mỗi sao thêm một vị khách dạo chơi</small></div>
    <div className="nt-sets" role="tablist">{SETS.map((x) => <button key={x.id} type="button" role="tab" aria-selected={x.id === id} onClick={() => setId(x.id)}><Ware base={base} st={st} id={`${x.id}_ghe`} w={34} h={30} /><small>{B.ownedOf(st, x.id)}/8</small></button>)}</div>
    <h3>{s.name}</h3><div className="nt-grid wares four">{PIECES.filter((p) => p.set === id).map((p) => { const on = st.own.includes(p.id); return <div key={p.id} className={`nt-cell${on ? ' got' : ' dimmed'}`}><Ware base={base} st={st} id={p.id} w={52} h={50} /><small>{on ? p.name : '???'}</small></div>; })}</div>
    <p className="nt-none small">{shown >= 8 ? `Trọn bộ! ${s.charm} ngập quanh đảo` : shown >= B.CHARM ? `Linh cảnh đã hiện: ${s.charm}. Đang bày ${shown}/8` : `Bày đủ ${B.CHARM} món khác nhau để hiện linh cảnh: ${s.charm}. Đang bày ${shown}`}</p></Box>;
}
