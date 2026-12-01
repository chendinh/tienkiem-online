'use client';
import { useEffect, useRef, useState } from 'react';
import * as R from '@/lib/raid';
import { demoFighters, demoFilm } from '@/lib/raiddemo';
import { useFx } from '../fx/FxProvider';
import { RaidScene, type FilmView } from '../RaidScene';
import { gpuTrial } from '../raidgl/trial';

// /demo/webgpu?r=webgl|webgpu. The fight is always the same one (same boss, cultivators and seed), so two runs differ only in who draws it.
// Changing the renderer is a full page load: each run starts from an empty page. The last result of each is kept in this browser.
type Kind = 'webgl' | 'webgpu';
interface Stat { renderer: string; fps: number; avg: number; p95: number; stalls: number; worst: number; secs: number }
const SEED = 7, STORE = 'tutien-gpu-trial', STALL_MS = 50;
const NAMES: Record<Kind, string> = { webgl: 'WebGL', webgpu: 'WebGPU' };
const COUNTS = [30, 150];

const summary = (renderer: string, draws: number[], gaps: number[], secs: number): Stat => {
  const s = draws.slice().sort((a, b) => a - b);
  return {
    renderer, secs, fps: s.length / secs, avg: s.reduce((a, b) => a + b, 0) / (s.length || 1), p95: s[Math.floor(s.length * 0.95)] || 0,
    stalls: gaps.filter((g) => g > STALL_MS).length, worst: gaps.reduce((a, b) => Math.max(a, b), 0),
  };
};

export function GpuTrial() {
  const fx = useFx();
  const [pick, setPick] = useState<{ kind: Kind; n: number } | null>(null);
  const [film, setFilm] = useState<FilmView | null>(null);
  const [run, setRun] = useState(0);              // 0: not started
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState<Partial<Record<string, Stat>>>({});
  const [drawer, setDrawer] = useState('');       // who really draws (a browser without WebGPU falls back to WebGL)
  const rec = useRef<{ draws: number[]; gaps: number[]; at: number; hidden: boolean } | null>(null);
  const name = useRef('');

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const kind: Kind = q.get('r') === 'webgl' ? 'webgl' : 'webgpu', n = Number(q.get('n')) === 150 ? 150 : 30;
    gpuTrial.webgpu = kind === 'webgpu';
    gpuTrial.frame = (ms, renderer) => { if (name.current !== renderer) { name.current = renderer; setDrawer(renderer); } rec.current?.draws.push(ms); };
    setPick({ kind, n });
    try { setSaved(JSON.parse(localStorage.getItem(STORE) || '{}')); } catch {}
    setFilm(demoFilm(R.BOSSES[0].id, demoFighters(n, SEED, -1), 'any', SEED));
    return () => { gpuTrial.webgpu = false; gpuTrial.frame = null; };
  }, []);

  // stalls of the whole page, counted by a loop of its own while a fight plays
  useEffect(() => {
    if (!run || done) return;
    let raf = 0, last = performance.now();
    const step = (now: number) => { rec.current?.gaps.push(now - last); last = now; raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    const vis = () => { if (document.hidden && rec.current) rec.current.hidden = true; };
    document.addEventListener('visibilitychange', vis);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); };
  }, [run, done]);

  const start = () => { rec.current = { draws: [], gaps: [], at: performance.now(), hidden: false }; setDone(false); setRun((x) => x + 1); };
  const finish = () => {
    const r = rec.current; if (!r || !pick) return;
    rec.current = null; setDone(true);
    if (r.hidden || !r.draws.length) return;   // a run the page was left during, or one with no canvas, says nothing
    const key = `${name.current}|${pick.n}`;
    setSaved((old) => {
      const next = { ...old, [key]: summary(name.current, r.draws, r.gaps, (performance.now() - r.at) / 1000) };
      try { localStorage.setItem(STORE, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  if (!pick || !film) return <main className="rdDemo"><p className="hint">Đang dàn trận…</p></main>;
  const boss = R.BOSS(film.boss), calm = fx.level === 'off';
  const fell = pick.kind === 'webgpu' && drawer === 'webgl';
  const rows: [string, (s: Stat) => string][] = [
    ['Vẽ 1 khung (ms)', (s) => s.avg.toFixed(2)],
    ['5% khung chậm nhất (ms)', (s) => s.p95.toFixed(2)],
    ['Khung / giây', (s) => s.fps.toFixed(0)],
    [`Khựng trên ${STALL_MS} ms (lần)`, (s) => String(s.stalls)],
    ['Khựng lâu nhất (ms)', (s) => s.worst.toFixed(0)],
  ];
  const col = (k: Kind) => saved[`${k}|${pick.n}`];
  return (
    <main className="rdDemo">
      <header className="rdDemoBar">
        <div><h1>Thử WebGPU</h1><small>{drawer ? `Đang vẽ bằng ${NAMES[drawer as Kind] || drawer}` : 'Cùng một trận, hai cách vẽ'}</small></div>
        <a className="btn ghost sm" href="/">Về game</a>
      </header>
      <div className="raidInner">
        <div className="raidStageWrap">
          {run
            ? <RaidScene key={run} mode="film" boss={boss} film={film} from={0} live={false} onEnd={finish} />
            : <RaidScene mode="lobby" boss={boss} crowd={film.fighters.slice(0, 60)} meId={null} caption={`${pick.n} tu sĩ`} />}
        </div>
        <div className="raidSide">
          <section className="raidCard rdDemoSet">
            <div className="gpuPick">
              {(['webgl', 'webgpu'] as const).map((k) => <a key={k} className={`btn sm${pick.kind === k ? '' : ' ghost'}`} href={`?r=${k}&n=${pick.n}`}>{NAMES[k]}</a>)}
              {COUNTS.map((c) => <a key={c} className={`btn sm${pick.n === c ? '' : ' ghost'}`} href={`?r=${pick.kind}&n=${c}`}>{c} tu sĩ</a>)}
            </div>
            <button type="button" className="btn big rdDemoGo" disabled={calm || (!!run && !done)} onClick={start}>{run && !done ? 'Đang đo…' : run ? 'Đấu lại' : 'Khai chiến'}</button>
            {calm && <p className="hint">Hiệu ứng đang tắt nên không có gì để đo. Bật lại trong Cài đặt.</p>}
            {fell && <p className="hint">Trình duyệt này không chạy được WebGPU, đang dùng WebGL.</p>}
            <table className="gpuTable">
              <thead><tr><th>{pick.n} tu sĩ</th><th>WebGL</th><th>WebGPU</th></tr></thead>
              <tbody>{rows.map(([label, f]) => <tr key={label}><td>{label}</td>{(['webgl', 'webgpu'] as const).map((k) => { const s = col(k); return <td key={k}>{s ? f(s) : '–'}</td>; })}</tr>)}</tbody>
            </table>
            <p className="hint">Mỗi loại đấu hai trận, lấy số trận sau. Giữ nguyên màn hình trong lúc đo.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
