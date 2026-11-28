import { useEffect, useRef, useState } from 'react';
import { Aperture, AudioLines, CirclePlay, Clapperboard, Download, FolderOpen, Gauge, Layers3, Pause, Play, Plus, RotateCcw, Settings2, SlidersHorizontal, Sparkles, WandSparkles, Save, Upload, Copy, Trash2, X, FolderPlus, Search, CalendarClock, ArrowUpDown, LayoutGrid, Pencil, Check, Ban } from 'lucide-react';
import { SceneViewport } from './components/SceneViewport';
import { DominoViewport } from './components/DominoViewport';
import { StringBattleViewport } from './components/StringBattleViewport';
import type { RingPalette, RingDirection, RingOverride } from '@satisfy/simulations';

const simulations = [
  { id: 'rings', name: 'Ring Breaker', category: 'PHYSICS', icon: '◉', ready: true },
  { id: 'balls', name: 'Ball Physics', category: 'PHYSICS', icon: '●', ready: false },
  { id: 'string', name: 'String Battle', category: 'PHYSICS', icon: '⌁', ready: true },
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
        if (value.format === 'satisfy-lab-project' && value.version === 1 && ['ring-breaker', 'rings', 'string', 'domino'].includes(value.simulation) && s &&
            typeof value.name === 'string' && Number.isFinite(s.duration) && Number.isFinite(s.rings) && Number.isFinite(s.speed) &&
            ['violet', 'ice', 'fire', 'mono', 'pastel'].includes(s.palette)) return value;
      }
    } catch { /* Start with a clean project when local data is invalid. */ }
    return { name: 'Untitled project', simulation: 'rings', settings: { duration: 20, rings: 7, speed: 1, palette: 'violet', ringThickness: 0.045, gapDegrees: 56.25, ringRotationSpeed: 1, ringDirection: 'alternating' } };
  });
  const [activeProjectId, setActiveProjectId] = useState(() => {
    try { return localStorage.getItem('satisfy-lab:active-project:v1') || 'project-default'; } catch { return 'project-default'; }
  });
  const [projectLibrary, setProjectLibrary] = useState<any[]>(() => {
    try {
      const raw = localStorage.getItem('satisfy-lab:projects:v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch { /* Fall back to the previous single-project format. */ }
    return [{ id: 'project-default', format: 'satisfy-lab-project', version: 1, name: projectSeed.name, simulation: 'ring-breaker', settings: projectSeed.settings, updatedAt: Date.now() }];
  });
  const [projectManagerOpen, setProjectManagerOpen] = useState(false);
  const [workspaceView, setWorkspaceView] = useState<'studio' | 'projects' | 'settings'>('studio');
  const [compactUi, setCompactUi] = useState(() => localStorage.getItem('satisfy-lab:compact-ui:v1') === 'true');
  const [shortcutsEnabled, setShortcutsEnabled] = useState(() => localStorage.getItem('satisfy-lab:shortcuts:v1') !== 'false');
  const [defaultDuration, setDefaultDuration] = useState(() => Number(localStorage.getItem('satisfy-lab:default-duration:v1')) || 20);
  const [defaultPalette, setDefaultPalette] = useState<RingPalette>(() => (localStorage.getItem('satisfy-lab:default-palette:v1') as RingPalette) || 'violet');
  const [projectSearch, setProjectSearch] = useState('');
  const [projectSort, setProjectSort] = useState<'recent' | 'name'>('recent');
  const [projectToDelete, setProjectToDelete] = useState<any>(null);
  const [renamingProjectId, setRenamingProjectId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [newProjectSimulation, setNewProjectSimulation] = useState<'rings' | 'string' | 'domino'>('rings');
  const [playing, setPlaying] = useState(true);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [previewCanvas, setPreviewCanvas] = useState<HTMLCanvasElement | null>(null);
  const [exportFps, setExportFps] = useState(30);
  const [exportBitrate, setExportBitrate] = useState(12_000_000);
  const [exportAspect, setExportAspect] = useState<'portrait' | 'landscape' | 'square'>('portrait');
  const [outputSize, setOutputSize] = useState<{ width: number; height: number } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportMessage, setExportMessage] = useState('');
  const [resetToken, setResetToken] = useState(0);
  const [active, setActive] = useState(projectSeed.simulation === 'string' || projectSeed.simulation === 'domino' ? projectSeed.simulation : 'rings');
  const [dominoCount, setDominoCount] = useState(projectSeed.settings.dominoCount ?? 28);
  const [dominoSpacing, setDominoSpacing] = useState(projectSeed.settings.dominoSpacing ?? 0.34);
  const [dominoForce, setDominoForce] = useState(projectSeed.settings.dominoForce ?? 1.25);
  const [threadsPerBall, setThreadsPerBall] = useState(projectSeed.settings.threadsPerBall ?? 4);
  const [battleSpeed, setBattleSpeed] = useState(projectSeed.settings.battleSpeed ?? 1);
  const [battleBallCount, setBattleBallCount] = useState(projectSeed.settings.battleBallCount ?? 3);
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
  const exportTimer = useRef<number | null>(null);
  const exportProgressTimer = useRef<number | null>(null);
  const project = { id: activeProjectId, format: 'satisfy-lab-project', version: 1, name: projectName, simulation: active, settings: { duration, rings, speed, palette, ringThickness, gapDegrees, ringRotationSpeed, ringDirection, ringOverrides, threadsPerBall, battleSpeed, battleBallCount, dominoCount, dominoSpacing, dominoForce }, updatedAt: Date.now() };
  const createProject = (simulation: 'rings' | 'string' | 'domino' = 'rings') => {
    const id = `project-${Date.now()}`;
    const fresh = { id, format: 'satisfy-lab-project', version: 1, name: 'Untitled project', simulation, settings: { duration: defaultDuration, rings: 7, speed: 1, palette: defaultPalette, ringThickness: 0.045, gapDegrees: 56.25, ringRotationSpeed: 1, ringDirection: 'alternating', ringOverrides: [], threadsPerBall: 4, battleSpeed: 1, battleBallCount: 3, dominoCount: 28, dominoSpacing: 0.34, dominoForce: 1.25 }, updatedAt: Date.now() };
    setProjectLibrary(current => [fresh, ...current]);
    setActiveProjectId(id); setProjectName(fresh.name); setElapsedTime(0); setDuration(defaultDuration); setRings(7); setSpeed(1); setPalette(defaultPalette); setRingThickness(0.045); setGapDegrees(56.25); setRingRotationSpeed(1); setRingDirection('alternating'); setRingOverrides([]); setSelectedRing(0); setActive(simulation); setPlaying(true); setResetToken(value => value + 1); setProjectManagerOpen(false); setWorkspaceView('studio');
  };
  const loadProject = (item: any) => {
    const settings = item.settings || {};
    setActiveProjectId(item.id); setProjectName(item.name || 'Untitled project');
    setDuration(settings.duration ?? 20); setRings(settings.rings ?? 7); setSpeed(settings.speed ?? 1); setPalette(settings.palette ?? 'violet');
    setRingThickness(settings.ringThickness ?? 0.045); setGapDegrees(settings.gapDegrees ?? 56.25); setRingRotationSpeed(settings.ringRotationSpeed ?? 1);
    setRingDirection(settings.ringDirection ?? 'alternating'); setRingOverrides(Array.isArray(settings.ringOverrides) ? settings.ringOverrides : []);
    setThreadsPerBall(settings.threadsPerBall ?? 4); setBattleSpeed(settings.battleSpeed ?? 1); setBattleBallCount(settings.battleBallCount ?? 3);
    setDominoCount(settings.dominoCount ?? 28); setDominoSpacing(settings.dominoSpacing ?? 0.34); setDominoForce(settings.dominoForce ?? 1.25);
    setSelectedRing(0); setElapsedTime(0); setActive(['rings', 'string', 'domino'].includes(item.simulation) ? item.simulation : 'rings'); setPlaying(true); setResetToken(value => value + 1); setProjectManagerOpen(false); setWorkspaceView('studio');
  };
  const duplicateProject = (item: any) => {
    const copy = { ...item, id: `project-${Date.now()}`, name: `${item.name || 'Untitled project'} copy`, updatedAt: Date.now(), settings: { ...item.settings, ringOverrides: [...(item.settings.ringOverrides || [])] } };
    setProjectLibrary(current => [copy, ...current]); loadProject(copy);
  };
  const renameProject = (item: any) => { const name = renameValue.trim().slice(0, 80); if (!name) return; setProjectLibrary(current => current.map(entry => entry.id === item.id ? { ...entry, name, updatedAt: Date.now() } : entry)); if (item.id === activeProjectId) setProjectName(name); setRenamingProjectId(null); };
  const deleteProject = (item: any) => {
    if (projectLibrary.length <= 1) return;
    const remaining = projectLibrary.filter(projectItem => projectItem.id !== item.id);
    setProjectLibrary(remaining); setProjectToDelete(null);
    if (item.id === activeProjectId) loadProject(remaining[0]);
  };
  const updateSelectedRing = (patch: RingOverride) => setRingOverrides(current => { const next = [...current]; next[activeRingIndex] = { ...next[activeRingIndex], ...patch }; return next; });
  useEffect(() => {
    if (!playing) return;
    const interval = window.setInterval(() => {
      setElapsedTime(current => {
        if (current >= duration - 0.1) {
          setPlaying(false);
          return duration;
        }
        return Math.min(duration, current + 0.1);
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [playing, duration]);
  useEffect(() => {
    localStorage.setItem('satisfy-lab:compact-ui:v1', String(compactUi));
    localStorage.setItem('satisfy-lab:shortcuts:v1', String(shortcutsEnabled));
    localStorage.setItem('satisfy-lab:default-duration:v1', String(defaultDuration));
    localStorage.setItem('satisfy-lab:default-palette:v1', defaultPalette);
  }, [compactUi, shortcutsEnabled, defaultDuration, defaultPalette]);
  useEffect(() => {
    if (!shortcutsEnabled) return;
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.tagName === 'SELECT' || target?.isContentEditable;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        createProject();
      } else if (!typing && event.code === 'Space') {
        event.preventDefault();
        setPlaying(value => !value);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [shortcutsEnabled, defaultDuration, defaultPalette]);
  useEffect(() => {
    try {
      localStorage.setItem('satisfy-lab:project:v1', JSON.stringify(project));
      localStorage.setItem('satisfy-lab:active-project:v1', activeProjectId);
      setProjectLibrary(current => {
        const exists = current.some(item => item.id === activeProjectId);
        return exists ? current.map(item => item.id === activeProjectId ? project : item) : [project, ...current];
      });
      setSaveError(false);
    } catch { setSaveError(true); }
  }, [activeProjectId, active, projectName, duration, rings, speed, palette, ringThickness, gapDegrees, ringRotationSpeed, ringDirection, ringOverrides, threadsPerBall, battleSpeed, battleBallCount, dominoCount, dominoSpacing, dominoForce]);
  useEffect(() => {
    try { localStorage.setItem('satisfy-lab:projects:v1', JSON.stringify(projectLibrary)); }
    catch { setSaveError(true); }
  }, [projectLibrary]);
  const saveProjectFile = () => { const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'satisfy-lab-project.satisfy.json'; link.click(); URL.revokeObjectURL(url); };
  const openProjectFile = async (file?: File) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.format !== 'satisfy-lab-project' || data.version !== 1 || !data.settings || !['ring-breaker', 'rings', 'string', 'domino'].includes(data.simulation)) throw new Error('Неподдерживаемый формат проекта.');
      const imported = { ...data, id: `project-${Date.now()}`, simulation: data.simulation === 'ring-breaker' ? 'rings' : data.simulation, name: typeof data.name === 'string' ? data.name.slice(0, 80) : 'Imported project', updatedAt: Date.now() };
      setProjectLibrary(current => [imported, ...current]);
      loadProject(imported);
    } catch (error) { alert(error instanceof Error ? error.message : 'Не удалось открыть проект.'); }
    finally { if (fileInput.current) fileInput.current.value = ''; }
  };
  const startVideoExport = (canvasPrepared = false) => {
    if (!previewCanvas || exporting) return;
    const targetSize = exportAspect === 'portrait' ? { width: 1080, height: 1920 } : exportAspect === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1080 };
    if (!canvasPrepared && (previewCanvas.width !== targetSize.width || previewCanvas.height !== targetSize.height)) {
      setOutputSize(targetSize);
      window.setTimeout(() => startVideoExport(true), 180);
      return;
    }
    if (typeof MediaRecorder === 'undefined' || typeof previewCanvas.captureStream !== 'function') {
      setExportMessage('Этот браузер не поддерживает запись canvas. Попробуй актуальную версию Chrome или Edge.');
      return;
    }
    const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type));
    if (!mimeType) { setExportMessage('Браузер не нашёл поддерживаемый WebM-кодек.'); return; }
    try {
      const stream = previewCanvas.captureStream(exportFps);
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: exportBitrate });
      const chunks: BlobPart[] = [];
      const exportDuration = duration;
      const startedAt = Date.now();
      setExportMessage(''); setExportProgress(0); setExporting(true); setElapsedTime(0); setResetToken(value => value + 1); setPlaying(true);
      recorder.ondataavailable = event => { if (event.data.size > 0) chunks.push(event.data); };
      recorder.onerror = () => {
        stream.getTracks().forEach(track => track.stop());
        if (exportTimer.current !== null) window.clearTimeout(exportTimer.current);
        if (exportProgressTimer.current !== null) window.clearInterval(exportProgressTimer.current);
        setExporting(false); setExportMessage('Не удалось записать видео. Попробуй уменьшить нагрузку на сцену.');
      };
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        if (exportProgressTimer.current !== null) window.clearInterval(exportProgressTimer.current);
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          const safeName = (projectName || 'satisfy-lab').trim().replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '') || 'satisfy-lab';
          link.href = url; link.download = safeName + '.webm'; link.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          setExportMessage('Готово · ' + (blob.size / 1024 / 1024).toFixed(1) + ' MB · WebM');
        } else setExportMessage('Запись завершилась без данных. Попробуй ещё раз.');
        setExporting(false); setExportProgress(100); setPlaying(false); setOutputSize(null);
      };
      recorder.start(250);
      exportProgressTimer.current = window.setInterval(() => setExportProgress(Math.min(99, ((Date.now() - startedAt) / (exportDuration * 1000)) * 100)), 100);
      exportTimer.current = window.setTimeout(() => { if (recorder.state !== 'inactive') recorder.stop(); }, exportDuration * 1000);
    } catch (error) {
      setExporting(false); setOutputSize(null); setExportMessage(error instanceof Error ? error.message : 'Не удалось начать экспорт.');
    }
  };
  useEffect(() => () => {
    if (exportTimer.current !== null) window.clearTimeout(exportTimer.current);
    if (exportProgressTimer.current !== null) window.clearInterval(exportProgressTimer.current);
  }, []);
  return <div className={`app-shell ${compactUi ? "compact-ui" : ""}`}>
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Aperture size={21}/></div><div><div className="brand-name">SATISFY<span>LAB</span></div><div className="brand-sub">PROCEDURAL VIDEO STUDIO</div></div></div>
      <button className="new-project" onClick={() => createProject()}><Plus size={16}/> New project <span>Ctrl N</span></button>
      <div className="nav-caption">WORKSPACE</div><button className={`nav-item ${workspaceView === 'studio' ? 'active' : ''}`} onClick={() => setWorkspaceView('studio')}><Clapperboard size={16}/> Studio</button><button className={`nav-item ${workspaceView === 'projects' ? 'active' : ''}`} onClick={() => setWorkspaceView('projects')}><FolderOpen size={16}/> Projects <span className="nav-count">{projectLibrary.length}</span></button><button className="nav-item" onClick={() => fileInput.current?.click()}><Upload size={16}/> Import project</button><button className="nav-item" onClick={saveProjectFile}><Layers3 size={16}/> Export project</button><input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={event => void openProjectFile(event.target.files?.[0])}/>
      <div className="nav-caption sim-caption">SIMULATION LIBRARY <span>06</span></div>
      <div className="simulation-list">{simulations.map(s => <button key={s.id} onClick={() => s.ready && setActive(s.id)} className={`simulation-item ${active === s.id ? 'selected' : ''} ${!s.ready ? 'locked' : ''}`}><span className="sim-icon">{s.icon}</span><span className="sim-name">{s.name}</span>{s.ready ? <span className="sim-status"/> : <span className="soon">SOON</span>}</button>)}</div>
      <div className="sidebar-bottom"><div className="gpu-card"><div className="gpu-icon"><Gauge size={17}/></div><div><strong>LOCAL ENGINE</strong><span>WebGL · AMD GPU</span></div><span className="online-dot"/></div><button className={`nav-item ${workspaceView === "settings" ? "active" : ""}`} onClick={() => setWorkspaceView("settings")}><Settings2 size={16}/> Settings</button><div className="version">SATISFY LAB <span>v0.2.0 ALPHA</span></div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="breadcrumbs">Projects <span>/</span> <input className="project-name-input" aria-label="Project name" value={projectName} maxLength={80} onChange={event => setProjectName(event.target.value)}/><span className="save-state">{saveError ? "SAVE ERROR" : "SAVED LOCALLY"}</span></div><div className="top-actions"><button className="icon-btn" title="Save project file" onClick={saveProjectFile}><Save size={16}/></button><button className="icon-btn" title="Open project file" onClick={() => fileInput.current?.click()}><Upload size={16}/></button><button className="icon-btn" title="Audio (coming soon)" disabled><AudioLines size={17}/></button><button className="icon-btn" title="Settings" onClick={() => setWorkspaceView("settings")}><SlidersHorizontal size={17}/></button><button className="export-btn" onClick={() => startVideoExport()} disabled={!previewCanvas || exporting || workspaceView !== 'studio'} title="Записать текущую сцену в WebM"><Download size={15}/> {exporting ? 'Exporting…' : 'Render video'}</button></div></header>
      {workspaceView === 'projects' ? <section className="projects-page">
        <div className="projects-page-heading"><div><div className="eyebrow">WORKSPACE / LIBRARY</div><h1>Projects</h1><p>Your creative work, saved locally on this device.</p></div><div className="projects-create-group"><select value={newProjectSimulation} onChange={event => setNewProjectSimulation(event.target.value as 'rings' | 'string' | 'domino')} aria-label="New project simulation"><option value="rings">Ring Breaker</option><option value="string">String Battle</option><option value="domino">Domino Effect</option></select><button className="new-project projects-create" onClick={() => createProject(newProjectSimulation)}><Plus size={16}/> New project</button></div></div>
        <div className="projects-toolbar"><label className="projects-search"><Search size={16}/><input value={projectSearch} onChange={event => setProjectSearch(event.target.value)} placeholder="Search projects..." aria-label="Search projects"/></label><label className="projects-sort"><ArrowUpDown size={14}/><select value={projectSort} onChange={event => setProjectSort(event.target.value as 'recent' | 'name')} aria-label="Sort projects"><option value="recent">Last modified</option><option value="name">Name A–Z</option></select></label><span className="projects-total">{projectLibrary.length} PROJECTS</span></div>
        <div className="projects-grid">{projectLibrary.filter(item => (item.name || 'Untitled project').toLowerCase().includes(projectSearch.toLowerCase())).sort((a,b) => projectSort === 'name' ? (a.name || '').localeCompare(b.name || '') : (b.updatedAt || 0) - (a.updatedAt || 0)).map(item => <article className={item.id === activeProjectId ? 'project-tile is-current' : 'project-tile'} key={item.id}>
          <button className="project-tile-preview" onClick={() => loadProject(item)}><span className={`project-tile-art art-${item.simulation}`}>{item.simulation === 'string' ? '⌁' : item.simulation === 'domino' ? '▥' : <Aperture size={34}/>}</span><span className="project-tile-open">OPEN PROJECT <span>→</span></span>{item.id === activeProjectId && <span className="project-tile-badge">CURRENT</span>}</button>
          <div className="project-tile-info"><div className="project-tile-title">{renamingProjectId === item.id ? <input className="project-rename-input" autoFocus maxLength={80} value={renameValue} onChange={event => setRenameValue(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') renameProject(item); if (event.key === 'Escape') setRenamingProjectId(null); }} aria-label="Project name"/> : <strong>{item.name || 'Untitled project'}</strong>}<span className="project-tile-menu">{item.simulation === 'string' ? 'STRING BATTLE' : item.simulation === 'domino' ? 'DOMINO EFFECT' : 'RING BREAKER'}</span></div><div className="project-tile-meta"><span><CalendarClock size={12}/>{item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : 'Recently'}</span><span>{item.settings?.duration ?? 20}s</span></div><div className="project-tile-actions">{renamingProjectId === item.id ? <><button onClick={() => renameProject(item)}><Check size={14}/> Save name</button><button onClick={() => setRenamingProjectId(null)}><Ban size={14}/> Cancel</button></> : <><button onClick={() => loadProject(item)}>Open</button><button title="Rename project" onClick={() => { setRenameValue(item.name || 'Untitled project'); setRenamingProjectId(item.id); }}><Pencil size={14}/> Rename</button><button title="Duplicate project" onClick={() => duplicateProject(item)}><Copy size={14}/></button><button className="project-delete" title="Delete project" disabled={projectLibrary.length <= 1} onClick={() => setProjectToDelete(item)}><Trash2 size={14}/></button></>}</div></div>
        </article>)}</div>
        {projectLibrary.filter(item => (item.name || 'Untitled project').toLowerCase().includes(projectSearch.toLowerCase())).length === 0 && <div className="projects-empty"><FolderOpen size={28}/><strong>No projects found</strong><span>Try another search or create a new project.</span><button className="new-project" onClick={() => createProject()}><Plus size={15}/> New project</button></div>}
        <div className="projects-storage-note"><span className="live-dot"/> Projects are stored in this browser. Export important projects to keep a backup.</div>
      </section> : workspaceView === 'settings' ? <section className="settings-page">
        <div className="settings-heading"><div><div className="eyebrow">WORKSPACE / PREFERENCES</div><h1>Settings</h1><p>Настрой поведение студии и параметры новых проектов.</p></div></div>
        <div className="settings-layout">
          <section className="settings-card">
            <div className="settings-card-heading"><div className="settings-card-icon"><SlidersHorizontal size={17}/></div><div><h2>Interface</h2><p>Внешний вид и управление рабочим пространством.</p></div></div>
            <label className="settings-toggle"><span><strong>Compact interface</strong><small>Уменьшить отступы в интерфейсе студии.</small></span><input type="checkbox" checked={compactUi} onChange={event => setCompactUi(event.target.checked)}/></label>
            <label className="settings-toggle"><span><strong>Keyboard shortcuts</strong><small>Включить быстрые команды для основных действий.</small></span><input type="checkbox" checked={shortcutsEnabled} onChange={event => setShortcutsEnabled(event.target.checked)}/></label>
          </section>
          <section className="settings-card">
            <div className="settings-card-heading"><div className="settings-card-icon"><Clapperboard size={17}/></div><div><h2>New project defaults</h2><p>Эти параметры будут применяться при создании нового проекта.</p></div></div>
            <div className="settings-field"><label htmlFor="default-duration">Default duration <strong>{defaultDuration} sec</strong></label><input id="default-duration" type="range" min="10" max="60" step="5" value={defaultDuration} onChange={event => setDefaultDuration(Number(event.target.value))}/><div className="settings-range-labels"><span>10 sec</span><span>60 sec</span></div></div>
            <div className="settings-field"><label htmlFor="default-palette">Default color preset</label><select id="default-palette" value={defaultPalette} onChange={event => setDefaultPalette(event.target.value as RingPalette)}><option value="violet">Violet</option><option value="ice">Ice</option><option value="fire">Fire</option><option value="mono">Mono</option><option value="pastel">Pastel</option></select></div>
          </section>
          <section className="settings-card settings-shortcuts">
            <div className="settings-card-heading"><div className="settings-card-icon"><Gauge size={17}/></div><div><h2>Shortcuts</h2><p>Сочетания клавиш студии.</p></div></div>
            <div className="shortcut-row"><span>New project</span><kbd>Ctrl</kbd><b>+</b><kbd>N</kbd></div>
            <div className="shortcut-row"><span>Play / pause preview</span><kbd>Space</kbd></div>
            <p className="settings-note">На macOS также поддерживается Cmd + N. Горячие клавиши не срабатывают при вводе текста в поля.</p>
          </section>
        </div>
        <div className="settings-footer"><span>Настройки сохраняются автоматически в этом браузере.</span><button className="fit-btn" onClick={() => { setCompactUi(false); setShortcutsEnabled(true); setDefaultDuration(20); setDefaultPalette('violet'); }}>Reset to defaults</button></div>
      </section> : <div className="workspace"><section className="center-column"><div className="section-heading"><div><div className="eyebrow">SCENE EDITOR / 001</div><h1>{active === "string" ? "String Battle" : active === "domino" ? "Domino Effect" : "Ring Breaker"} <span className="status-pill">EXPERIMENTAL</span></h1><p>{active === "string" ? "Elastic tether combat · Physics simulation" : active === "domino" ? "Chain reaction · Rigid body simulation" : "Procedural ring destruction · Physics simulation"}</p></div><button className="more-btn">···</button></div>
        <div className="preview-toolbar"><div><CirclePlay size={15}/><span>SCENE PREVIEW</span><span className="preview-quality">DRAFT · 30 FPS</span></div><button className="fit-btn">FIT <span>⌄</span></button></div>
        {active === "string" ? <StringBattleViewport playing={playing} resetToken={resetToken} threadsPerBall={threadsPerBall} ballSpeed={battleSpeed} ballCount={battleBallCount} onCanvasReady={setPreviewCanvas} outputSize={outputSize}/> : active === "domino" ? <DominoViewport playing={playing} resetToken={resetToken} count={dominoCount} spacing={dominoSpacing} force={dominoForce} onCanvasReady={setPreviewCanvas} outputSize={outputSize}/> : <SceneViewport playing={playing} resetToken={resetToken} ringCount={rings} speed={speed} palette={palette} ringThickness={ringThickness} gapAngle={gapDegrees * Math.PI / 180} ringRotationSpeed={ringRotationSpeed} ringDirection={ringDirection} ringOverrides={ringOverrides} onCanvasReady={setPreviewCanvas} outputSize={outputSize}/>}
        <div className="transport"><div className="transport-left"><button className="transport-btn" onClick={() => { setElapsedTime(0); setResetToken(v => v + 1); setPlaying(true); }} title="Restart preview"><RotateCcw size={16}/></button><button className="play-btn" onClick={() => { if (elapsedTime >= duration) { setElapsedTime(0); setResetToken(v => v + 1); } setPlaying(v => !v); }}>{playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}</button><span className="timecode">00:{String(Math.floor(elapsedTime)).padStart(2, '0')} <span>/ 00:{String(duration).padStart(2, '0')}</span></span></div><div className="timeline"><div className="timeline-track"><div className="timeline-progress" style={{ width: (Math.min(100, elapsedTime / duration * 100)) + '%' }}/><div className="timeline-head" style={{ left: (Math.min(100, elapsedTime / duration * 100)) + '%' }}/></div><div className="timeline-ticks"><span>00:00</span><span>00:{String(Math.round(duration * 0.25)).padStart(2, '0')}</span><span>00:{String(Math.round(duration * 0.5)).padStart(2, '0')}</span><span>00:{String(Math.round(duration * 0.75)).padStart(2, '0')}</span><span>00:{String(duration).padStart(2, '0')}</span></div></div><div className="transport-right"><span>{exportAspect === 'portrait' ? '9:16' : exportAspect === 'landscape' ? '16:9' : '1:1'}</span><span>{exportAspect === 'portrait' ? '1080 × 1920' : exportAspect === 'landscape' ? '1920 × 1080' : '1080 × 1080'}</span></div></div>
        <div className="bottom-tabs"><button className="tab-active">TIMELINE</button><button>SCENE GRAPH</button><button>CONSOLE</button><span className="spacer"/><span className="ready-indicator"><span/> {saveError ? "LOCAL SAVE FAILED" : "PROJECT SAVED"}</span></div>
        <div className="timeline-empty"><div className="timeline-ruler"><span>00:00</span><span>00:05</span><span>00:10</span><span>00:15</span><span>00:20</span></div><div className="track-row"><span className="track-label">SCENE 01</span><div className="track-block"><Sparkles size={13}/> Ring Breaker simulation</div></div></div>
      </section>
      <aside className="inspector"><div className="inspector-title"><div><div className="eyebrow">PROPERTIES</div><h2>Scene settings</h2></div><SlidersHorizontal size={17}/></div>
        {active === "string" && <div className="panel-section"><div className="panel-heading"><span>SIMULATION</span><span className="tiny-tag">ACTIVE</span></div><div className="select-like"><span className="select-icon">⌁</span> String Battle</div><div className="field-label">BALL COUNT <strong>{battleBallCount}</strong></div><input type="range" min="2" max="6" step="1" value={battleBallCount} onChange={e => setBattleBallCount(Number(e.target.value))}/><div className="range-labels"><span>2 balls</span><span>6 balls</span></div><div className="field-label">THREADS PER BALL <strong>{threadsPerBall}</strong></div><input type="range" min="2" max="8" step="1" value={threadsPerBall} onChange={e => setThreadsPerBall(Number(e.target.value))}/><div className="range-labels"><span>2 threads</span><span>8 threads</span></div><div className="field-label">BALL SPEED <strong>{battleSpeed.toFixed(1)}×</strong></div><input type="range" min="0.4" max="2" step="0.1" value={battleSpeed} onChange={e => setBattleSpeed(Number(e.target.value))}/><div className="range-labels"><span>Slow</span><span>Fast</span></div><p className="field-help">Шарики движутся свободно с одинаковой постоянной скоростью. Нити не влияют на движение. Захват происходит только при пересечении линии шариком.</p></div>}
        {active === "domino" && <div className="panel-section"><div className="panel-heading"><span>SIMULATION</span><span className="tiny-tag">ACTIVE</span></div><div className="select-like"><span className="select-icon">▥</span> Domino Effect</div><div className="field-label">DOMINO COUNT <strong>{dominoCount}</strong></div><input type="range" min="8" max="48" step="1" value={dominoCount} onChange={e => setDominoCount(Number(e.target.value))}/><div className="range-labels"><span>8 pieces</span><span>48 pieces</span></div><div className="field-label">SPACING <strong>{dominoSpacing.toFixed(2)}</strong></div><input type="range" min="0.24" max="0.5" step="0.01" value={dominoSpacing} onChange={e => setDominoSpacing(Number(e.target.value))}/><div className="range-labels"><span>Close</span><span>Wide</span></div><div className="field-label">TOPPLE FORCE <strong>{dominoForce.toFixed(2)}×</strong></div><input type="range" min="0.7" max="2.5" step="0.05" value={dominoForce} onChange={e => setDominoForce(Number(e.target.value))}/><div className="range-labels"><span>Gentle</span><span>Powerful</span></div></div>}
        <div className="panel-section" style={{ display: active === "rings" ? undefined : "none" }}><div className="panel-heading"><span>SIMULATION</span><span className="tiny-tag">ACTIVE</span></div><div className="select-like"><span className="select-icon">◉</span> Ring Breaker <span className="chevron">⌄</span></div><div className="field-label">RING COUNT <strong>{rings}</strong></div><input type="range" min="3" max="30" value={rings} onChange={e => setRings(Number(e.target.value))}/><div className="range-labels"><span>3 rings</span><span>30 rings</span></div><div className="field-label">RING THICKNESS <strong>{ringThickness.toFixed(3)}</strong></div><input type="range" min="0.025" max="0.12" step="0.005" value={ringThickness} onChange={e => setRingThickness(Number(e.target.value))}/><div className="range-labels"><span>Thin</span><span>Thick</span></div><div className="field-label">GAP WIDTH <strong>{Math.round(gapDegrees)}°</strong></div><input type="range" min="15" max="120" step="1" value={gapDegrees} onChange={e => setGapDegrees(Number(e.target.value))}/><div className="range-labels"><span>Narrow</span><span>Wide</span></div><div className="field-label">RING ROTATION SPEED <strong>{ringRotationSpeed.toFixed(1)}×</strong></div><input type="range" min="0.1" max="3" step="0.1" value={ringRotationSpeed} onChange={e => setRingRotationSpeed(Number(e.target.value))}/><div className="range-labels"><span>Slow</span><span>Fast</span></div><div className="field-label">ROTATION DIRECTION</div><select className="ring-direction-select" value={ringDirection} onChange={e => setRingDirection(e.target.value as RingDirection)}><option value="alternating">Alternating</option><option value="clockwise">Clockwise</option><option value="counterclockwise">Counterclockwise</option></select><div className="ring-custom-panel"><div className="panel-heading">INDIVIDUAL RING</div><div className="field-label">EDIT RING</div><select className="ring-direction-select" value={activeRingIndex} onChange={e => setSelectedRing(Number(e.target.value))}>{Array.from({ length: rings }, (_, index) => <option key={index} value={index}>Ring {index + 1}</option>)}</select><div className="field-label">RADIUS <strong>{(selectedOverride.radius ?? (1.05 + activeRingIndex * 0.58)).toFixed(2)}</strong></div><input type="range" min="0.7" max={Math.max(3, 1.05 + (rings - 1) * 0.58 + 1)} step="0.05" value={selectedOverride.radius ?? (1.05 + activeRingIndex * 0.58)} onChange={e => updateSelectedRing({ radius: Number(e.target.value) })}/><div className="range-labels"><span>Inner</span><span>Outer</span></div><div className="field-label">GAP WIDTH <strong>{Math.round((selectedOverride.gapAngle ?? gapDegrees * Math.PI / 180) * 180 / Math.PI)}°</strong></div><input type="range" min="15" max="120" step="1" value={Math.round((selectedOverride.gapAngle ?? gapDegrees * Math.PI / 180) * 180 / Math.PI)} onChange={e => updateSelectedRing({ gapAngle: Number(e.target.value) * Math.PI / 180 })}/><div className="field-label">THICKNESS <strong>{(selectedOverride.thickness ?? ringThickness).toFixed(3)}</strong></div><input type="range" min="0.025" max="0.12" step="0.005" value={selectedOverride.thickness ?? ringThickness} onChange={e => updateSelectedRing({ thickness: Number(e.target.value) })}/><div className="field-label">SPEED MULTIPLIER <strong>{(selectedOverride.speedMultiplier ?? 1).toFixed(1)}×</strong></div><input type="range" min="0.1" max="3" step="0.1" value={selectedOverride.speedMultiplier ?? 1} onChange={e => updateSelectedRing({ speedMultiplier: Number(e.target.value) })}/><div className="field-label">DIRECTION</div><select className="ring-direction-select" value={selectedOverride.direction ?? 'global'} onChange={e => updateSelectedRing({ direction: e.target.value === 'global' ? undefined : e.target.value as RingDirection })}><option value="global">Use global</option><option value="alternating">Alternating</option><option value="clockwise">Clockwise</option><option value="counterclockwise">Counterclockwise</option></select><div className="field-label">CUSTOM COLOR</div><div className="ring-color-row"><input type="color" aria-label="Ring color" value={selectedOverride.color ?? '#a78bfa'} onChange={e => updateSelectedRing({ color: e.target.value })}/><button type="button" className="ring-reset-btn" onClick={() => updateSelectedRing({ radius: undefined, color: undefined, gapAngle: undefined, thickness: undefined, speedMultiplier: undefined, direction: undefined })}>Reset overrides</button></div></div><div className="field-label speed-label">SIMULATION SPEED <strong>{speed.toFixed(1)}×</strong></div><input type="range" min="0.3" max="2.5" step="0.1" value={speed} onChange={e => setSpeed(Number(e.target.value))}/><div className="range-labels"><span>Slow</span><span>Fast</span></div></div>
        <div className="panel-section" style={{ display: active === "rings" ? undefined : "none" }}><div className="panel-heading">APPEARANCE</div><div className="field-label">COLOR PRESET</div><div className="swatches"><button aria-label="Violet" title="Violet" onClick={() => setPalette('violet')} className={`swatch ${palette === 'violet' ? 'active-swatch' : ''}`}/><button aria-label="Ice" title="Ice" onClick={() => setPalette('ice')} className={`swatch swatch-cyan ${palette === 'ice' ? 'active-swatch' : ''}`}/><button aria-label="Fire" title="Fire" onClick={() => setPalette('fire')} className={`swatch swatch-fire ${palette === 'fire' ? 'active-swatch' : ''}`}/><button aria-label="Mono" title="Mono" onClick={() => setPalette('mono')} className={`swatch swatch-mono ${palette === 'mono' ? 'active-swatch' : ''}`}/><button aria-label="Pastel" title="Pastel" onClick={() => setPalette('pastel')} className={`swatch swatch-pastel ${palette === 'pastel' ? 'active-swatch' : ''}`}/></div><div className="field-label lighting-label">LIGHTING</div><div className="select-like">Studio · Soft glow <span className="chevron">⌄</span></div></div>
        <div className="panel-section"><div className="panel-heading">OUTPUT SETTINGS</div><div className="field-label">DURATION <strong>{duration} SEC</strong></div><input type="range" min="10" max="60" step="5" value={duration} onChange={e => setDuration(Number(e.target.value))}/><div className="range-labels"><span>10 sec</span><span>60 sec</span></div><div className="export-options"><label>ASPECT RATIO<select value={exportAspect} onChange={e => setExportAspect(e.target.value as 'portrait' | 'landscape' | 'square')} disabled={exporting}><option value="portrait">9:16 · Portrait</option><option value="landscape">16:9 · Landscape</option><option value="square">1:1 · Square</option></select></label><label>FRAME RATE<select value={exportFps} onChange={e => setExportFps(Number(e.target.value))} disabled={exporting}><option value={30}>30 FPS</option><option value={60}>60 FPS</option></select></label><label>VIDEO BITRATE<select value={exportBitrate} onChange={e => setExportBitrate(Number(e.target.value))} disabled={exporting}><option value={6_000_000}>6 Mbps · Compact</option><option value={12_000_000}>12 Mbps · Balanced</option><option value={20_000_000}>20 Mbps · High quality</option></select></label><div><span>OUTPUT RESOLUTION</span><strong>{exportAspect === 'portrait' ? '1080 × 1920' : exportAspect === 'landscape' ? '1920 × 1080' : '1080 × 1080'}</strong></div><div><span>FORMAT</span><strong>WEBM</strong></div></div>{exporting && <div className="export-progress"><div><span>RECORDING VIDEO</span><strong>{Math.round(exportProgress)}%</strong></div><div className="export-progress-track"><span style={{ width: exportProgress + "%" }}/></div></div>}{exportMessage && <p className={exportMessage.startsWith("Готово") ? "export-message success" : "export-message"}>{exportMessage}</p>}</div>
        <div className="inspector-footer"><button className="generate-btn" onClick={() => startVideoExport()} disabled={!previewCanvas || exporting}><WandSparkles size={16}/>{exporting ? "Recording scene…" : "Export WebM video"}</button><p><Sparkles size={12}/> {exporting ? "Recording the live canvas" : "Browser-based export · Local processing"}</p></div>
      </aside></div>}
    </main>
    {projectToDelete && <div className="project-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setProjectToDelete(null); }}><section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-title"><div className="confirm-icon"><Trash2 size={20}/></div><h2 id="delete-title">Delete project?</h2><p>“{projectToDelete.name || 'Untitled project'}” will be removed from this browser. This action cannot be undone.</p><div className="confirm-actions"><button className="fit-btn" onClick={() => setProjectToDelete(null)}>Cancel</button><button className="confirm-delete-btn" onClick={() => deleteProject(projectToDelete)}>Delete project</button></div></section></div>}
    {projectManagerOpen && <div className="project-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setProjectManagerOpen(false); }}>
      <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="project-modal-title">
        <header className="project-modal-header"><div><div className="eyebrow">WORKSPACE</div><h2 id="project-modal-title">Your projects</h2><p>Manage locally saved Satisfy Lab projects.</p></div><button className="icon-btn" onClick={() => setProjectManagerOpen(false)} aria-label="Close"><X size={17}/></button></header>
        <div className="project-modal-toolbar"><span>{projectLibrary.length} PROJECT{projectLibrary.length === 1 ? '' : 'S'}</span><button className="new-project" onClick={() => createProject()}><FolderPlus size={15}/> New project</button></div>
        <div className="project-list">{projectLibrary.slice().sort((a,b) => (b.updatedAt || 0) - (a.updatedAt || 0)).map(item => <article className={item.id === activeProjectId ? 'project-card current' : 'project-card'} key={item.id}>
          <button className="project-card-main" onClick={() => loadProject(item)}><span className="project-card-icon"><Clapperboard size={18}/></span><span className="project-card-copy"><strong>{item.name || 'Untitled project'}</strong><small>{item.simulation === 'string' ? 'String Battle' : item.simulation === 'domino' ? 'Domino Effect' : 'Ring Breaker'} · {item.settings?.duration ?? 20}s · updated locally</small></span>{item.id === activeProjectId && <span className="project-current-tag">OPEN</span>}</button>
          <div className="project-card-actions"><button title="Duplicate project" aria-label="Duplicate project" onClick={() => duplicateProject(item)}><Copy size={15}/></button><button title="Delete project" aria-label="Delete project" disabled={projectLibrary.length <= 1} onClick={() => deleteProject(item)}><Trash2 size={15}/></button></div>
        </article>)}</div>
        <footer className="project-modal-footer"><span><span className="live-dot"/> Autosaved locally</span><button className="fit-btn" onClick={() => setProjectManagerOpen(false)}>Done</button></footer>
      </section>
    </div>}
  </div>;
}
export default App;
