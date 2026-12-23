import { useEffect, useRef, useState } from 'react';
import { Stage, type Stats } from '../engine/stage';
import { params } from '../engine/util';
import { goTo, drainSand, dissolveDigits, PRESETS, type StateName } from '../engine/presets';
import './preview.css';

const STATES: [StateName, string][] = [['atmosphere', 'Night'], ['hourglass', 'Hourglass'], ['formation', '2027'], ['fireworks', 'Fireworks'], ['midnight', 'Midnight'], ['firstlight', 'First Light']];
declare global { interface Window { __stage?: Stage; __goTo?: typeof goTo; __params?: typeof params } }

export default function Preview() {
  const cv = useRef<HTMLCanvasElement>(null); const stage = useRef<Stage | null>(null);
  const [state, setState] = useState<StateName>('atmosphere'); const [stats, setStats] = useState<Stats | null>(null);
  const [sand, setSand] = useState(0); const [form, setForm] = useState(0); const [dawn, setDawn] = useState(0); const [tier, setTier] = useState('auto'); const [hud, setHud] = useState(true); const [open, setOpen] = useState(true);

  useEffect(() => {
    const s = new Stage(cv.current!); stage.current = s; window.__stage = s; window.__goTo = goTo; window.__params = params;
    Object.assign(params, PRESETS.atmosphere); s.start();
    const id = setInterval(() => setStats({ ...s.stats }), 500);
    const q = new URLSearchParams(location.search).get('state') as StateName | null; if (q && PRESETS[q]) { Object.assign(params, PRESETS[q]); queueMicrotask(() => setState(q)); }
    return () => { clearInterval(id); s.dispose(); stage.current = null; };
  }, []);
  const pick = (n: StateName) => { setState(n); goTo(n); };
  const slide = (k: 'sand' | 'form' | 'dawn', v: number, set: (n: number) => void) => { set(v); if (k === 'dawn') { params.dawn = v; params.sunrise = v; params.stars = 1 - v; } else (params as Record<string, number>)[k] = v; };

  return (
    <div className="pv">
      <canvas ref={cv} className="pv-canvas" onClick={(e) => stage.current?.burstAt(e.clientX, e.clientY)} aria-label="3D preview — click for a firework burst" />
      <div className="pv-title"><b>THE FIRST LIGHT</b><span>Core 3D engine preview</span></div>
      <button className="pv-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? "Hide controls" : "Controls"}</button>
      <nav className="pv-panel" aria-label="Preview controls" hidden={!open}>
        <div className="pv-row" role="group" aria-label="Scene state">
          {STATES.map(([k, l]) => <button key={k} className={state === k ? 'on' : ''} onClick={() => pick(k)}>{l}</button>)}
        </div>
        <label>Sand<input type="range" min={0} max={1} step={0.001} value={sand} onChange={(e) => slide('sand', +e.target.value, setSand)} /></label>
        <label>Form<input type="range" min={0} max={1} step={0.001} value={form} onChange={(e) => slide('form', +e.target.value, setForm)} /></label>
        <label>Dawn<input type="range" min={0} max={1} step={0.001} value={dawn} onChange={(e) => slide('dawn', +e.target.value, setDawn)} /></label>
        <div className="pv-row">
          <button onClick={() => { params.hourglass = 1; drainSand(); }}>Drain sand</button>
          <button onClick={() => dissolveDigits()}>Dissolve 2027</button>
          <button onClick={() => { const s = stage.current!; s.fw.burst((Math.random() - 0.5) * 5, 2.5, -4); }}>Burst</button>
          <button onClick={() => { params.fwAuto = params.fwAuto > 0 ? 0 : 1; }}>Auto fireworks</button>
        </div>
        <div className="pv-row">
          <select aria-label="Quality tier" value={tier} onChange={(e) => { setTier(e.target.value); stage.current?.setTier(e.target.value as 'auto'); }}>
            <option value="auto">Quality: auto (measured)</option><option value="low">Low</option><option value="mid">Mid</option><option value="high">High</option></select>
          <button onClick={() => setHud((h) => !h)}>{hud ? 'Hide' : 'Show'} stats</button>
        </div>
        {hud && stats && <div className="pv-stats">{stats.fps.toFixed(0)} fps · {stats.ms.toFixed(1)} ms · DPR {stats.dpr.toFixed(2)} · {stats.tier}{stats.adaptive ? ' (auto)' : ''} · density {stats.density.toFixed(2)} · bloom {stats.bloom ? 'on' : 'off'} · {stats.calls} calls</div>}
      </nav>
    </div>
  );
}
