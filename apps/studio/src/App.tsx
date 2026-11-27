import { useEffect, useRef, useState } from 'react';
import { Aperture, AudioLines, CirclePlay, Clapperboard, Download, FolderOpen, Gauge, Layers3, Pause, Play, Plus, RotateCcw, Settings2, SlidersHorizontal, Sparkles, WandSparkles, Save, Upload } from 'lucide-react';
import { SceneViewport } from './components/SceneViewport';
import type { RingPalette, RingDirection, RingOverride } from '@satisfy/simulations';

const simulations = [
  { id: 'rings', name: 'Ring Breaker', category: 'PHYSICS', icon: '◉', ready: true },
  { id: 'balls', name: 'Ball Physics', category: 'PHYSICS', icon: '●', ready: false },
  { id: 'domino', name: 'Domino Effect', category: 'REACTIONS', icon: '▥', ready: false },
  { id: 'destruction', name: 'Destruction Lab', category: 'DESTRUCTION', icon: '✳', ready: false },
  { id: 'marble', name: 'Marble Run', category: 'PHYSICS', icon: '◎', ready: false },
  { id: 'liquid', name: 'Liquid Lab', category: 'FLUIDS', icon: '◌', ready: false },
];
function App() {
  const [projectSeed] = useState(() => {
    try {
      const raw = localStorage.getItem('satisfy-lab:project:v1');
      if (raw) {
        const value = JSON.parse(raw);
        const s = value.settings;
        if (value.format === 'satisfy-lab-project' && value.version === 1 && value.simulation === 'ring-breaker' && s &&
            typeof value.name === 'string' && Number.isFinite(s.duration) && Number.isFinite(s.rings) && Number.isFinite(s.speed) &&
            ['violet', 'ice', 'fire', 'mono', 'pastel'].includes(s.palette)) return value;
      }
    } catch { /* Start with a clean project when local data is invalid. */ }
    return { name: 'Untitled project', settings: { duration: 20, rings: 7, speed: 1, palette: 'violet', ringThickness: 0.045, gapDegrees: 56.25, ringRotationSpeed: 1, ringDirection: 'alternating' } };
  });
  const [playing, setPlaying] = useState(true);
  const [resetToken, setResetToken] = useState(0);
  const [active, setActive] = useState('rings');
  const [projectName, setProjectName] = useState(projectSeed.name);
  const [duration, setDuration] = useState(projectSeed.settings.duration);
  const [rings, setRings] = useState(projectSeed.settings.rings);
  const [speed, setSpeed] = useState(projectSeed.settings.speed);
  const [palette, setPalette] = useState<RingPalette>(projectSeed.settings.palette as RingPalette);
  const [ringThickness, setRingThickness] = useState(projectSeed.settings.ringThickness ?? 0.045);
  const [gapDegrees, setGapDegrees] = useState(projectSeed.settings.gapDegrees ?? 56.25);
  const [ringRotationSpeed, setRingRotationSpeed] = useState(projectSeed.settings.ringRotationSpeed ?? 1);
  const [ringDirection, setRingDirection] = useState<RingDirection>(projectSeed.settings.ringDirection ?? 'alternating');
  const [ringOverrides, setRingOverrides] = useState<RingOverride[]>(projectSeed.settings.ringOverrides ?? []);
  const [selectedRing, setSelectedRing] = useState(0);
  const activeRingIndex = Math.min(selectedRing, rings - 1);
  const selectedOverride = ringOverrides[activeRingIndex] ?? {};
  const [saveError, setSaveError] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const project = { format: 'satisfy-lab-project', version: 1, name: projectName, simulation: 'ring-breaker', settings: { duration, rings, speed, palette, ringThickness, gapDegrees, ringRotationSpeed, ringDirection, ringOverrides } };
  const updateSelectedRing = (patch: RingOverride) => setRingOverrides(current => { const next = [...current]; next[activeRingIndex] = { ...next[activeRingIndex], ...patch }; return next; });
  useEffect(() => { try { localStorage.setItem('satisfy-lab:project:v1', JSON.stringify(project)); setSaveError(false); } catch { setSaveError(true); } }, [projectName, duration, rings, speed, palette, ringThickness, gapDegrees, ringRotationSpeed, ringDirection, ringOverrides]);
  const saveProjectFile = () => { const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'satisfy-lab-project.satisfy.json'; link.click(); URL.revokeObjectURL(url); };
  const openProjectFile = async (file?: File) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.format !== 'satisfy-lab-project' || data.version !== 1 || data.simulation !== 'ring-breaker' || !data.settings) throw new Error('Неподдерживаемый формат проекта.');
      const s = data.settings;
      if (![s.duration, s.rings, s.speed].every(Number.isFinite) || !['violet', 'ice', 'fire', 'mono', 'pastel'].includes(s.palette)) throw new Error('Некорректные настройки проекта.');
      setProjectName(typeof data.name === 'string' ? data.name.slice(0, 80) : 'Imported project');
      setDuration(Math.min(60, Math.max(10, s.duration))); setRings(Math.min(30, Math.max(3, Math.round(s.rings))));
      setSpeed(Math.min(2.5, Math.max(0.3, s.speed))); setPalette(s.palette as RingPalette); setRingThickness(Math.min(0.12, Math.max(0.025, Number.isFinite(s.ringThickness) ? s.ringThickness : 0.045))); setGapDegrees(Math.min(120, Math.max(15, Number.isFinite(s.gapDegrees) ? s.gapDegrees : 56.25))); setRingRotationSpeed(Math.min(3, Math.max(0.1, Number.isFinite(s.ringRotationSpeed) ? s.ringRotationSpeed : 1))); setRingDirection(['alternating', 'clockwise', 'counterclockwise'].includes(s.ringDirection) ? s.ringDirection : 'alternating'); setRingOverrides(Array.isArray(s.ringOverrides) ? s.ringOverrides.slice(0, 30) : []); setSelectedRing(0);
      setResetToken(value => value + 1); setPlaying(true);
    } catch (error) { alert(error instanceof Error ? error.message : 'Не удалось открыть проект.'); }
    finally { if (fileInput.current) fileInput.current.value = ''; }
  };
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Aperture size={21}/></div><div><div className="brand-name">SATISFY<span>LAB</span></div><div className="brand-sub">PROCEDURAL VIDEO STUDIO</div></div></div>
      <button className="new-project" onClick={() => { setProjectName("Untitled project"); setDuration(20); setRings(7); setSpeed(1); setPalette("violet"); setRingThickness(0.045); setGapDegrees(56.25); setRingRotationSpeed(1); setRingDirection('alternating'); setRingOverrides([]); setSelectedRing(0); setPlaying(true); setResetToken(value => value + 1); }}><Plus size={16}/> New project <span>Ctrl N</span></button>
      <div className="nav-caption">WORKSPACE</div><button className="nav-item active"><Clapperboard size={16}/> Studio</button><button className="nav-item" onClick={() => fileInput.current?.click()}><FolderOpen size={16}/> Open project</button><button className="nav-item" onClick={saveProjectFile}><Layers3 size={16}/> Save project</button><input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={event => void openProjectFile(event.target.files?.[0])}/>
      <div className="nav-caption sim-caption">SIMULATION LIBRARY <span>06</span></div>
      <div className="simulation-list">{simulations.map(s => <button key={s.id} onClick={() => s.ready && setActive(s.id)} className={`simulation-item ${active === s.id ? 'selected' : ''} ${!s.ready ? 'locked' : ''}`}><span className="sim-icon">{s.icon}</span><span className="sim-name">{s.name}</span>{s.ready ? <span className="sim-status"/> : <span className="soon">SOON</span>}</button>)}</div>
      <div className="sidebar-bottom"><div className="gpu-card"><div className="gpu-icon"><Gauge size={17}/></div><div><strong>LOCAL ENGINE</strong><span>WebGL · AMD GPU</span></div><span className="online-dot"/></div><button className="nav-item"><Settings2 size={16}/> Settings</button><div className="version">SATISFY LAB <span>v0.2.0 ALPHA</span></div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="breadcrumbs">Projects <span>/</span> <input className="project-name-input" aria-label="Project name" value={projectName} maxLength={80} onChange={event => setProjectName(event.target.value)}/><span className="save-state">{saveError ? "SAVE ERROR" : "SAVED LOCALLY"}</span></div><div className="top-actions"><button className="icon-btn" title="Save project file" onClick={saveProjectFile}><Save size={16}/></button><button className="icon-btn" title="Open project file" onClick={() => fileInput.current?.click()}><Upload size={16}/></button><button className="icon-btn" title="Audio (coming soon)" disabled><AudioLines size={17}/></button><button className="icon-btn" title="Settings (coming soon)" disabled><SlidersHorizontal size={17}/></button><button className="export-btn" disabled title="MP4 renderer is not implemented yet"><Download size={15}/> Render video</button></div></header>
      <div className="workspace"><section className="center-column"><div className="section-heading"><div><div className="eyebrow">SCENE EDITOR / 001</div><h1>Ring Breaker <span className="status-pill">EXPERIMENTAL</span></h1><p>Procedural ring destruction · Physics simulation</p></div><button className="more-btn">···</button></div>
        <div className="preview-toolbar"><div><CirclePlay size={15}/><span>SCENE PREVIEW</span><span className="preview-quality">DRAFT · 30 FPS</span></div><button className="fit-btn">FIT <span>⌄</span></button></div>
        <SceneViewport playing={playing} resetToken={resetToken} ringCount={rings} speed={speed} palette={palette} ringThickness={ringThickness} gapAngle={gapDegrees * Math.PI / 180} ringRotationSpeed={ringRotationSpeed} ringDirection={ringDirection} ringOverrides={ringOverrides}/>
        <div className="transport"><div className="transport-left"><button className="transport-btn" onClick={() => setResetToken(v => v + 1)} title="Reset"><RotateCcw size={16}/></button><button className="play-btn" onClick={() => setPlaying(v => !v)}>{playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}</button><span className="timecode">00:00 <span>/ 00:{String(duration).padStart(2, '0')}</span></span></div><div className="timeline"><div className="timeline-track"><div className="timeline-progress"/><div className="timeline-head"/></div><div className="timeline-ticks"><span>00:00</span><span>00:05</span><span>00:10</span><span>00:15</span><span>00:{String(duration).padStart(2, '0')}</span></div></div><div className="transport-right"><span>9:16</span><span>1080 × 1920</span></div></div>
        <div className="bottom-tabs"><button className="tab-active">TIMELINE</button><button>SCENE GRAPH</button><button>CONSOLE</button><span className="spacer"/><span className="ready-indicator"><span/> {saveError ? "LOCAL SAVE FAILED" : "PROJECT SAVED"}</span></div>
        <div className="timeline-empty"><div className="timeline-ruler"><span>00:00</span><span>00:05</span><span>00:10</span><span>00:15</span><span>00:20</span></div><div className="track-row"><span className="track-label">SCENE 01</span><div className="track-block"><Sparkles size={13}/> Ring Breaker simulation</div></div></div>
      </section>
      <aside className="inspector"><div className="inspector-title"><div><div className="eyebrow">PROPERTIES</div><h2>Scene settings</h2></div><SlidersHorizontal size={17}/></div>
        <div className="panel-section"><div className="panel-heading"><span>SIMULATION</span><span className="tiny-tag">ACTIVE</span></div><div className="select-like"><span className="select-icon">◉</span> Ring Breaker <span className="chevron">⌄</span></div><div className="field-label">RING COUNT <strong>{rings}</strong></div><input type="range" min="3" max="30" value={rings} onChange={e => setRings(Number(e.target.value))}/><div className="range-labels"><span>3 rings</span><span>30 rings</span></div><div className="field-label">RING THICKNESS <strong>{ringThickness.toFixed(3)}</strong></div><input type="range" min="0.025" max="0.12" step="0.005" value={ringThickness} onChange={e => setRingThickness(Number(e.target.value))}/><div className="range-labels"><span>Thin</span><span>Thick</span></div><div className="field-label">GAP WIDTH <strong>{Math.round(gapDegrees)}°</strong></div><input type="range" min="15" max="120" step="1" value={gapDegrees} onChange={e => setGapDegrees(Number(e.target.value))}/><div className="range-labels"><span>Narrow</span><span>Wide</span></div><div className="field-label">RING ROTATION SPEED <strong>{ringRotationSpeed.toFixed(1)}×</strong></div><input type="range" min="0.1" max="3" step="0.1" value={ringRotationSpeed} onChange={e => setRingRotationSpeed(Number(e.target.value))}/><div className="range-labels"><span>Slow</span><span>Fast</span></div><div className="field-label">ROTATION DIRECTION</div><select className="ring-direction-select" value={ringDirection} onChange={e => setRingDirection(e.target.value as RingDirection)}><option value="alternating">Alternating</option><option value="clockwise">Clockwise</option><option value="counterclockwise">Counterclockwise</option></select><div className="ring-custom-panel"><div className="panel-heading">INDIVIDUAL RING</div><div className="field-label">EDIT RING</div><select className="ring-direction-select" value={activeRingIndex} onChange={e => setSelectedRing(Number(e.target.value))}>{Array.from({ length: rings }, (_, index) => <option key={index} value={index}>Ring {index + 1}</option>)}</select><div className="field-label">RADIUS <strong>{(selectedOverride.radius ?? (1.05 + activeRingIndex * 0.58)).toFixed(2)}</strong></div><input type="range" min="0.7" max={Math.max(3, 1.05 + (rings - 1) * 0.58 + 1)} step="0.05" value={selectedOverride.radius ?? (1.05 + activeRingIndex * 0.58)} onChange={e => updateSelectedRing({ radius: Number(e.target.value) })}/><div className="range-labels"><span>Inner</span><span>Outer</span></div><div className="field-label">GAP WIDTH <strong>{Math.round((selectedOverride.gapAngle ?? gapDegrees * Math.PI / 180) * 180 / Math.PI)}°</strong></div><input type="range" min="15" max="120" step="1" value={Math.round((selectedOverride.gapAngle ?? gapDegrees * Math.PI / 180) * 180 / Math.PI)} onChange={e => updateSelectedRing({ gapAngle: Number(e.target.value) * Math.PI / 180 })}/><div className="field-label">THICKNESS <strong>{(selectedOverride.thickness ?? ringThickness).toFixed(3)}</strong></div><input type="range" min="0.025" max="0.12" step="0.005" value={selectedOverride.thickness ?? ringThickness} onChange={e => updateSelectedRing({ thickness: Number(e.target.value) })}/><div className="field-label">SPEED MULTIPLIER <strong>{(selectedOverride.speedMultiplier ?? 1).toFixed(1)}×</strong></div><input type="range" min="0.1" max="3" step="0.1" value={selectedOverride.speedMultiplier ?? 1} onChange={e => updateSelectedRing({ speedMultiplier: Number(e.target.value) })}/><div className="field-label">DIRECTION</div><select className="ring-direction-select" value={selectedOverride.direction ?? 'global'} onChange={e => updateSelectedRing({ direction: e.target.value === 'global' ? undefined : e.target.value as RingDirection })}><option value="global">Use global</option><option value="alternating">Alternating</option><option value="clockwise">Clockwise</option><option value="counterclockwise">Counterclockwise</option></select><div className="field-label">CUSTOM COLOR</div><div className="ring-color-row"><input type="color" aria-label="Ring color" value={selectedOverride.color ?? '#a78bfa'} onChange={e => updateSelectedRing({ color: e.target.value })}/><button type="button" className="ring-reset-btn" onClick={() => updateSelectedRing({ radius: undefined, color: undefined, gapAngle: undefined, thickness: undefined, speedMultiplier: undefined, direction: undefined })}>Reset overrides</button></div></div><div className="field-label speed-label">SIMULATION SPEED <strong>{speed.toFixed(1)}×</strong></div><input type="range" min="0.3" max="2.5" step="0.1" value={speed} onChange={e => setSpeed(Number(e.target.value))}/><div className="range-labels"><span>Slow</span><span>Fast</span></div></div>
        <div className="panel-section"><div className="panel-heading">APPEARANCE</div><div className="field-label">COLOR PRESET</div><div className="swatches"><button aria-label="Violet" title="Violet" onClick={() => setPalette('violet')} className={`swatch ${palette === 'violet' ? 'active-swatch' : ''}`}/><button aria-label="Ice" title="Ice" onClick={() => setPalette('ice')} className={`swatch swatch-cyan ${palette === 'ice' ? 'active-swatch' : ''}`}/><button aria-label="Fire" title="Fire" onClick={() => setPalette('fire')} className={`swatch swatch-fire ${palette === 'fire' ? 'active-swatch' : ''}`}/><button aria-label="Mono" title="Mono" onClick={() => setPalette('mono')} className={`swatch swatch-mono ${palette === 'mono' ? 'active-swatch' : ''}`}/><button aria-label="Pastel" title="Pastel" onClick={() => setPalette('pastel')} className={`swatch swatch-pastel ${palette === 'pastel' ? 'active-swatch' : ''}`}/></div><div className="field-label lighting-label">LIGHTING</div><div className="select-like">Studio · Soft glow <span className="chevron">⌄</span></div></div>
        <div className="panel-section"><div className="panel-heading">OUTPUT SETTINGS</div><div className="field-label">DURATION <strong>{duration} SEC</strong></div><input type="range" min="10" max="60" step="5" value={duration} onChange={e => setDuration(Number(e.target.value))}/><div className="range-labels"><span>10 sec</span><span>60 sec</span></div><div className="output-grid"><div><span>RESOLUTION</span><strong>1080 × 1920</strong></div><div><span>FRAME RATE</span><strong>30 FPS</strong></div></div></div>
        <div className="inspector-footer"><button className="generate-btn" disabled title="MP4 renderer is planned for a later milestone"><WandSparkles size={16}/> Renderer not connected</button><p><Sparkles size={12}/> Live preview · Local autosave enabled</p></div>
      </aside></div>
    </main>
  </div>;
}
export default App;
