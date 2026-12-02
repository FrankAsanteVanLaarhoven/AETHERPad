import { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Code2,
  Download,
  Eraser,
  GitBranch,
  Highlighter,
  LayoutGrid,
  MousePointer2,
  PenTool,
  Plus,
  Square,
  StickyNote,
  ThumbsUp,
  Trash2,
  Undo2,
} from 'lucide-react';
import type {
  BlackboardSurface,
  CanvasNode,
  DrawingPoint,
  DrawingStroke,
  Participant,
  RoomState,
} from '@elearningpad/shared';

interface BlackboardCanvasViewProps {
  room: RoomState;
  currentUser: Participant;
  onUpdateRoom: (updater: (prev: RoomState) => RoomState) => void;
  onAnnounce: (msg: string) => void;
}

const CHALK_COLORS = ['#f8fafc', '#fef08a', '#38bdf8', '#4ade80', '#fb7185', '#c084fc', '#1e293b'];
const STICKY_COLORS = ['#fef08a', '#bbf7d0', '#bae6fd', '#fbcfe8', '#ede9fe', '#fed7aa'];

export default function BlackboardCanvasView({
  room,
  currentUser,
  onUpdateRoom,
  onAnnounce,
}: BlackboardCanvasViewProps) {
  const [tool, setTool] = useState<'chalk' | 'pen' | 'highlighter' | 'eraser' | 'select'>('chalk');
  const [inkColor, setInkColor] = useState('#fef08a');
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<DrawingStroke | null>(null);
  const dragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const surface: BlackboardSurface = room.blackboardSurface ?? 'blackboard';
  const strokes = room.drawingStrokes ?? [];

  const redrawCanvas = (previewStroke?: DrawingStroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const all = previewStroke ? [...strokes, previewStroke] : strokes;
    for (const s of all) {
      if (s.points.length < 2) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (s.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = Math.max(14, s.width * 3);
      } else if (s.tool === 'highlighter') {
        ctx.globalAlpha = 0.34;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = Math.max(14, s.width * 3);
      } else if (s.tool === 'chalk') {
        ctx.globalAlpha = 0.92;
        ctx.strokeStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 1.5;
        ctx.lineWidth = s.width;
      } else {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.width;
      }

      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    redrawCanvas(null);
  }, [strokes, surface]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): DrawingPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.round((e.clientX - rect.left) / zoom),
      y: Math.round((e.clientY - rect.top) / zoom),
      pressure: e.pressure || 0.5,
    };
  };

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'select') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    activeStrokeRef.current = {
      id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      tool,
      color: inkColor,
      width: strokeWidth,
      points: [pt],
      authorName: currentUser.name,
    };
  };

  const onCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cur = activeStrokeRef.current;
    if (!cur) return;
    cur.points.push(getCanvasPoint(e));
    redrawCanvas(cur);
  };

  const onCanvasPointerUp = () => {
    const cur = activeStrokeRef.current;
    if (!cur) return;
    activeStrokeRef.current = null;
    if (cur.points.length >= 2) {
      onUpdateRoom((prev) => ({
        ...prev,
        drawingStrokes: [...(prev.drawingStrokes ?? []), cur],
      }));
    }
  };

  const undoStroke = () => {
    onUpdateRoom((prev) => ({
      ...prev,
      drawingStrokes: (prev.drawingStrokes ?? []).slice(0, -1),
    }));
    onAnnounce('Undid last freehand drawing stroke.');
  };

  const clearInk = () => {
    onUpdateRoom((prev) => ({ ...prev, drawingStrokes: [] }));
    onAnnounce('Cleared all freehand ink from the blackboard.');
  };

  const setSurface = (nextSurface: BlackboardSurface) => {
    onUpdateRoom((prev) => ({ ...prev, blackboardSurface: nextSurface }));
    if (nextSurface === 'blackboard' && inkColor === '#1e293b') {
      setInkColor('#f8fafc');
    } else if (nextSurface !== 'blackboard' && inkColor === '#f8fafc') {
      setInkColor('#1e293b');
    }
  };

  const exportBlackboardPNG = () => {
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = 1120;
    exportCanvas.height = 680;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = surface === 'blackboard' ? '#0f241f' : '#ffffff';
    ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

    // Draw cards
    for (const node of room.canvasNodes) {
      ctx.fillStyle = node.color;
      ctx.fillRect(node.x, node.y, node.width, node.height);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(node.text.slice(0, 38), node.x + 10, node.y + 28);
    }

    // Draw ink layer
    if (canvasRef.current) {
      ctx.drawImage(canvasRef.current, 0, 0);
    }

    const a = document.createElement('a');
    a.href = exportCanvas.toDataURL('image/png');
    a.download = `${room.slug}-blackboard.png`;
    a.click();
    onAnnounce('Exported blackboard drawing as PNG.');
  };

  const addNode = (type: CanvasNode['type']) => {
    setTool('select');
    const count = room.canvasNodes.length;
    const defaults: Record<CanvasNode['type'], { text: string; color: string; tag: string; w: number; h: number }> = {
      sticky: { text: 'New idea or workshop note...', color: STICKY_COLORS[count % STICKY_COLORS.length], tag: 'Idea', w: 220, h: 115 },
      cloud: { text: 'Cloud Service / K8s Pod\nPort 443 • Auto-scale', color: '#bae6fd', tag: 'CloudOps', w: 215, h: 98 },
      'code-card': { text: 'SELECT COUNT(*)\nFROM attendance;', color: '#e0e7ff', tag: 'Snippet', w: 230, h: 112 },
      frame: { text: 'Team Cluster Frame', color: '#ede9fe', tag: 'Frame', w: 280, h: 210 },
      shape: { text: 'Decision Gate / Milestone', color: '#fed7aa', tag: 'Flow', w: 200, h: 95 },
    };
    const cfg = defaults[type];
    const node: CanvasNode = {
      id: `cn-${Date.now()}`,
      type,
      x: 70 + ((count * 45) % 520),
      y: 70 + ((count * 38) % 320),
      width: cfg.w,
      height: cfg.h,
      text: cfg.text,
      color: cfg.color,
      authorName: currentUser.name,
      votes: 0,
      tag: cfg.tag,
    };
    onUpdateRoom((prev) => ({ ...prev, canvasNodes: [...prev.canvasNodes, node] }));
    setSelectedId(node.id);
    onAnnounce(`Added ${type} card to Blackboard.`);
  };

  const updateNode = (id: string, patch: Partial<CanvasNode>) => {
    onUpdateRoom((prev) => ({
      ...prev,
      canvasNodes: prev.canvasNodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    }));
  };

  const deleteNode = (id: string) => {
    onUpdateRoom((prev) => ({
      ...prev,
      canvasNodes: prev.canvasNodes.filter((n) => n.id !== id),
      canvasEdges: prev.canvasEdges.filter((e) => e.from !== id && e.to !== id),
    }));
    if (selectedId === id) setSelectedId(null);
  };

  const tidyLayout = () => {
    onUpdateRoom((prev) => ({
      ...prev,
      canvasNodes: prev.canvasNodes.map((n, i) => ({
        ...n,
        x: 48 + (i % 3) * 285,
        y: 48 + Math.floor(i / 3) * 190,
      })),
    }));
    onAnnounce('Organized board cards into a clean grid.');
  };

  const handleNodeClick = (id: string) => {
    if (connectFromId && connectFromId !== id) {
      onUpdateRoom((prev) => ({
        ...prev,
        canvasEdges: [...prev.canvasEdges, { id: `ce-${Date.now()}`, from: connectFromId, to: id, label: 'links to' }],
      }));
      setConnectFromId(null);
      onAnnounce('Connected two board cards.');
      return;
    }
    setSelectedId(id);
  };

  const onPointerDownNode = (e: React.PointerEvent, node: CanvasNode) => {
    if (tool !== 'select') return;
    if ((e.target as HTMLElement).tagName === 'TEXTAREA' || (e.target as HTMLElement).tagName === 'BUTTON') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { id: node.id, startX: e.clientX, startY: e.clientY, origX: node.x, origY: node.y };
  };

  const onPointerMoveNode = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    updateNode(drag.id, {
      x: Math.max(12, Math.round(drag.origX + (e.clientX - drag.startX) / zoom)),
      y: Math.max(12, Math.round(drag.origY + (e.clientY - drag.startY) / zoom)),
    });
  };

  const surfaceStyles: Record<BlackboardSurface, React.CSSProperties> = {
    blackboard: {
      backgroundColor: '#0f241f',
      backgroundImage: 'radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)',
      backgroundSize: '24px 24px',
    },
    whiteboard: {
      backgroundColor: '#ffffff',
      backgroundImage: 'none',
    },
    grid: {
      backgroundColor: 'var(--surface)',
      backgroundImage: 'radial-gradient(var(--border-strong) 1px, transparent 1px)',
      backgroundSize: '20px 20px',
    },
  };

  const isDrawingMode = tool !== 'select';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Freehand Drawing & Surface Toolbar */}
      <div
        className="card"
        style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className={`btn btn-sm ${tool === 'chalk' ? 'btn-primary' : ''}`}
            aria-pressed={tool === 'chalk'}
            onClick={() => setTool('chalk')}
          >
            <PenTool size={14} aria-hidden="true" /> Chalk / Draw
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tool === 'pen' ? 'btn-primary' : ''}`}
            aria-pressed={tool === 'pen'}
            onClick={() => setTool('pen')}
          >
            Pen
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tool === 'highlighter' ? 'btn-primary' : ''}`}
            aria-pressed={tool === 'highlighter'}
            onClick={() => setTool('highlighter')}
          >
            <Highlighter size={14} aria-hidden="true" /> Highlight
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tool === 'eraser' ? 'btn-primary' : ''}`}
            aria-pressed={tool === 'eraser'}
            onClick={() => setTool('eraser')}
          >
            <Eraser size={14} aria-hidden="true" /> Eraser
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tool === 'select' ? 'btn-primary' : ''}`}
            aria-pressed={tool === 'select'}
            onClick={() => setTool('select')}
          >
            <MousePointer2 size={14} aria-hidden="true" /> Move Cards
          </button>

          <div style={{ display: 'flex', gap: 4, alignItems: 'center', paddingLeft: 4 }}>
            {CHALK_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setInkColor(c);
                  if (tool === 'select' || tool === 'eraser') setTool('chalk');
                }}
                aria-label={`Select ink color ${c}`}
                aria-pressed={inkColor === c}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  background: c,
                  border: inkColor === c ? '3px solid var(--accent)' : '1px solid var(--border-strong)',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>

          <label htmlFor="stroke-width" className="visually-hidden">Pen size</label>
          <select
            id="stroke-width"
            className="select"
            style={{ width: 82, padding: '4px 6px' }}
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(Number(e.target.value))}
          >
            <option value={2}>Fine</option>
            <option value={4}>Medium</option>
            <option value={8}>Bold</option>
            <option value={14}>Chalk XL</option>
          </select>

          <button type="button" className="btn btn-sm" onClick={undoStroke} disabled={strokes.length === 0}>
            <Undo2 size={14} aria-hidden="true" /> Undo
          </button>
          <button type="button" className="btn btn-sm" onClick={clearInk} disabled={strokes.length === 0}>
            Clear Ink
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            aria-label="Board surface style"
            className="select"
            style={{ width: 132, padding: '4px 8px' }}
            value={surface}
            onChange={(e) => setSurface(e.target.value as BlackboardSurface)}
          >
            <option value="blackboard">Blackboard</option>
            <option value="whiteboard">Whiteboard</option>
            <option value="grid">Dot Grid</option>
          </select>
          <button type="button" className="btn btn-sm" onClick={exportBlackboardPNG}>
            <Download size={14} aria-hidden="true" /> PNG
          </button>
        </div>
      </div>

      {/* Spatial Cards Toolbar */}
      <div
        className="card"
        style={{ padding: '8px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" className="btn btn-sm" onClick={() => addNode('sticky')}>
            <StickyNote size={14} aria-hidden="true" /> + Sticky
          </button>
          <button type="button" className="btn btn-sm" onClick={() => addNode('cloud')}>
            <Cloud size={14} aria-hidden="true" /> + Cloud Node
          </button>
          <button type="button" className="btn btn-sm" onClick={() => addNode('code-card')}>
            <Code2 size={14} aria-hidden="true" /> + Code Card
          </button>
          <button type="button" className="btn btn-sm" onClick={() => addNode('frame')}>
            <Square size={14} aria-hidden="true" /> + Frame
          </button>
          <button
            type="button"
            className={`btn btn-sm ${connectFromId ? 'btn-primary' : ''}`}
            onClick={() => {
              setTool('select');
              if (connectFromId) {
                setConnectFromId(null);
              } else if (selectedId) {
                setConnectFromId(selectedId);
                onAnnounce('Select a target card to connect.');
              } else if (room.canvasNodes[0]) {
                setConnectFromId(room.canvasNodes[0].id);
              }
            }}
          >
            <GitBranch size={14} aria-hidden="true" /> {connectFromId ? 'Click Target…' : 'Connect'}
          </button>
          <button type="button" className="btn btn-sm" onClick={tidyLayout}>
            <LayoutGrid size={14} aria-hidden="true" /> Auto-Grid
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span className="badge">{strokes.length} stroke(s)</span>
          <button type="button" className="btn btn-sm" onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(1))))}>−</button>
          <span className="badge mono">{Math.round(zoom * 100)}%</span>
          <button type="button" className="btn btn-sm" onClick={() => setZoom((z) => Math.min(1.3, Number((z + 0.1).toFixed(1))))}>
            <Plus size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Interactive Blackboard + Spatial Board Stage */}
      <div className="canvas-viewport" style={surfaceStyles[surface]} role="region" aria-label="Interactive freehand blackboard and spatial canvas">
        <div className="canvas-stage" style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
          {/* SVG Smart Connectors */}
          <svg aria-hidden="true" width="1120" height="680" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 2 }}>
            <defs>
              <marker id="ep-arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
                <path d="M0,0 L0,6 L9,3 z" fill="#38bdf8" />
              </marker>
            </defs>
            {room.canvasEdges.map((edge) => {
              const from = room.canvasNodes.find((n) => n.id === edge.from);
              const to = room.canvasNodes.find((n) => n.id === edge.to);
              if (!from || !to) return null;
              const x1 = from.x + from.width / 2;
              const y1 = from.y + from.height / 2;
              const x2 = to.x + to.width / 2;
              const y2 = to.y + to.height / 2;
              return (
                <g key={edge.id}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#38bdf8" strokeWidth="2.2" strokeDasharray="5 4" markerEnd="url(#ep-arrow)" />
                  {edge.label && (
                    <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} fill={surface === 'blackboard' ? '#e2e8f0' : '#4f46e5'} fontSize="11" fontWeight="700" textAnchor="middle">
                      {edge.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Draggable Spatial Cards */}
          {room.canvasNodes.map((node) => {
            const isSelected = selectedId === node.id;
            return (
              <div
                key={node.id}
                className="canvas-node"
                onClick={() => handleNodeClick(node.id)}
                onPointerDown={(e) => onPointerDownNode(e, node)}
                onPointerMove={onPointerMoveNode}
                onPointerUp={() => { dragRef.current = null; }}
                style={{
                  left: node.x,
                  top: node.y,
                  width: node.width,
                  minHeight: node.height,
                  background: node.color,
                  zIndex: node.type === 'frame' ? 1 : isSelected ? 8 : 4,
                  outline: isSelected ? '3px solid #6366f1' : 'none',
                  cursor: tool === 'select' ? 'grab' : 'crosshair',
                  pointerEvents: isDrawingMode ? 'none' : 'auto',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', opacity: 0.75 }}>
                    {node.tag || node.type}
                  </span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateNode(node.id, { votes: node.votes + 1 });
                      }}
                      aria-label={`Dot vote for ${node.tag || 'card'}`}
                      style={{
                        border: '1px solid rgba(15,23,42,0.18)',
                        borderRadius: 99,
                        background: 'rgba(255,255,255,0.75)',
                        color: '#0f172a',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '1px 7px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                      }}
                    >
                      <ThumbsUp size={11} aria-hidden="true" /> {node.votes}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteNode(node.id);
                      }}
                      aria-label={`Delete ${node.tag || 'card'}`}
                      style={{ border: 0, background: 'transparent', color: '#475569', cursor: 'pointer', padding: 2 }}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <textarea
                  aria-label={`Board card text by ${node.authorName}`}
                  className={node.type === 'code-card' ? 'mono' : undefined}
                  value={node.text}
                  onChange={(e) => updateNode(node.id, { text: e.target.value })}
                  rows={3}
                  style={{ width: '100%', border: 0, background: 'transparent', color: '#0f172a', fontSize: node.type === 'code-card' ? '0.78rem' : '0.86rem', fontWeight: 600, resize: 'none' }}
                />
                <div style={{ fontSize: '0.68rem', opacity: 0.7 }}>by {node.authorName}</div>
              </div>
            );
          })}

          {/* Freehand Chalk / Pen / Highlighter / Eraser Drawing Layer */}
          <canvas
            ref={canvasRef}
            width={1120}
            height={680}
            aria-label="Freehand blackboard drawing surface"
            onPointerDown={onCanvasPointerDown}
            onPointerMove={onCanvasPointerMove}
            onPointerUp={onCanvasPointerUp}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: isDrawingMode ? 20 : 12,
              pointerEvents: isDrawingMode ? 'auto' : 'none',
              cursor: tool === 'eraser' ? 'cell' : 'crosshair',
              touchAction: isDrawingMode ? 'none' : 'auto',
            }}
          />
        </div>
      </div>
    </div>
  );
}
