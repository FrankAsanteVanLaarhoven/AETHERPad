import { useState } from 'react';
import { ArrowLeft, ArrowRight, GripVertical, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { KanbanCard, KanbanColumnId, Participant, RoomState } from '@elearningpad/shared';

interface PMBoardViewProps {
  room: RoomState;
  currentUser: Participant;
  onUpdateRoom: (updater: (prev: RoomState) => RoomState) => void;
  onJumpToLine: (line: number) => void;
  onTriggerAssistant: (action: 'pad-to-kanban') => void;
  onAnnounce: (msg: string) => void;
}

const COLUMNS: Array<{ id: KanbanColumnId; title: string }> = [
  { id: 'backlog', title: 'Backlog / Discovery' },
  { id: 'in-progress', title: 'In Progress' },
  { id: 'review', title: 'Review / QA' },
  { id: 'done', title: 'Done / Shipped' },
];

export default function PMBoardView({
  room,
  currentUser,
  onUpdateRoom,
  onJumpToLine,
  onTriggerAssistant,
  onAnnounce,
}: PMBoardViewProps) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<'p0' | 'p1' | 'p2'>('p1');
  const [assignee, setAssignee] = useState(currentUser.name);
  const [dragCardId, setDragCardId] = useState<string | null>(null);
  const [dropCol, setDropCol] = useState<KanbanColumnId | null>(null);

  const addCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const card: KanbanCard = {
      id: `kb-${Date.now()}`,
      column: 'backlog',
      title: title.trim(),
      description: 'Created in Product & Team Sprint Board.',
      assignee: assignee.trim() || currentUser.name,
      priority,
      tags: ['sprint'],
      points: 2,
    };
    onUpdateRoom((prev) => ({ ...prev, kanbanCards: [card, ...prev.kanbanCards] }));
    setTitle('');
    onAnnounce(`Added task "${card.title}" to Backlog.`);
  };

  const moveCard = (cardId: string, dir: -1 | 1) => {
    const order: KanbanColumnId[] = ['backlog', 'in-progress', 'review', 'done'];
    onUpdateRoom((prev) => ({
      ...prev,
      kanbanCards: prev.kanbanCards.map((c) => {
        if (c.id !== cardId) return c;
        const idx = order.indexOf(c.column);
        const nextIdx = Math.min(order.length - 1, Math.max(0, idx + dir));
        return { ...c, column: order[nextIdx] };
      }),
    }));
  };

  const moveCardToColumn = (cardId: string, column: KanbanColumnId) => {
    onUpdateRoom((prev) => ({
      ...prev,
      kanbanCards: prev.kanbanCards.map((c) => (c.id === cardId ? { ...c, column } : c)),
    }));
    onAnnounce(`Moved card to ${column}.`);
  };

  const removeCard = (cardId: string) => {
    onUpdateRoom((prev) => ({
      ...prev,
      kanbanCards: prev.kanbanCards.filter((c) => c.id !== cardId),
    }));
  };

  const totalPoints = room.kanbanCards.reduce((sum, c) => sum + (c.points ?? 1), 0);
  const donePoints = room.kanbanCards.filter((c) => c.column === 'done').reduce((sum, c) => sum + (c.points ?? 1), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card" style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Product Owner, R&amp;D &amp; Agile Sprint Board</h2>
          <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Drag cards across columns or use arrow controls • Velocity: {donePoints}/{totalPoints} pts completed
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onTriggerAssistant('pad-to-kanban')}>
          <Sparkles size={14} aria-hidden="true" /> Extract Tasks from Pad
        </button>
      </div>

      <form onSubmit={addCard} className="card" style={{ padding: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <label htmlFor="kb-title" className="visually-hidden">New sprint task title</label>
        <input id="kb-title" className="input" style={{ flex: 2, minWidth: 220 }} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add user story, R&D experiment, or CloudOps action item..." />
        <label htmlFor="kb-assignee" className="visually-hidden">Assignee</label>
        <input id="kb-assignee" className="input" style={{ flex: 1, minWidth: 140 }} value={assignee} onChange={(e) => setAssignee(e.target.value)} placeholder="Assignee" />
        <label htmlFor="kb-prio" className="visually-hidden">Priority</label>
        <select id="kb-prio" className="select" style={{ width: 110 }} value={priority} onChange={(e) => setPriority(e.target.value as 'p0' | 'p1' | 'p2')}>
          <option value="p0">P0 Critical</option>
          <option value="p1">P1 High</option>
          <option value="p2">P2 Normal</option>
        </select>
        <button type="submit" className="btn btn-primary">
          <Plus size={15} aria-hidden="true" /> Add Card
        </button>
      </form>

      <div className="kanban-grid">
        {COLUMNS.map((col, colIdx) => {
          const cards = room.kanbanCards.filter((c) => c.column === col.id);
          return (
            <section
              key={col.id}
              className={`kanban-col ${dropCol === col.id ? 'drop-target-active' : ''}`}
              aria-label={col.title}
              onDragOver={(e) => {
                e.preventDefault();
                if (dropCol !== col.id) setDropCol(col.id);
              }}
              onDragLeave={() => {
                if (dropCol === col.id) setDropCol(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragCardId) moveCardToColumn(dragCardId, col.id);
                setDragCardId(null);
                setDropCol(null);
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '0.9rem' }}>{col.title}</h3>
                <span className="badge">{cards.length}</span>
              </div>
              {cards.map((card) => (
                <article
                  key={card.id}
                  draggable
                  onDragStart={() => setDragCardId(card.id)}
                  onDragEnd={() => {
                    setDragCardId(null);
                    setDropCol(null);
                  }}
                  className="card"
                  style={{ padding: 11, display: 'flex', flexDirection: 'column', gap: 8, cursor: 'grab' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <GripVertical size={13} aria-hidden="true" style={{ opacity: 0.55 }} />
                      <span className={`badge ${card.priority === 'p0' ? 'badge-red' : card.priority === 'p1' ? 'badge-yellow' : 'badge-accent'}`}>
                        {card.priority.toUpperCase()}
                      </span>
                    </span>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{card.points ?? 1} pts</span>
                  </div>
                  <strong style={{ fontSize: '0.88rem' }}>{card.title}</strong>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>{card.description}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                    <span className="badge">{card.assignee}</span>
                    {card.sourceLine && (
                      <button type="button" className="btn btn-ghost btn-sm" style={{ padding: '2px 6px', minHeight: 24 }} onClick={() => onJumpToLine(card.sourceLine!)}>
                        #L{card.sourceLine}
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 4, borderTop: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button type="button" className="btn btn-sm" disabled={colIdx === 0} onClick={() => moveCard(card.id, -1)} aria-label={`Move "${card.title}" left`}>
                        <ArrowLeft size={13} aria-hidden="true" />
                      </button>
                      <button type="button" className="btn btn-sm" disabled={colIdx === COLUMNS.length - 1} onClick={() => moveCard(card.id, 1)} aria-label={`Move "${card.title}" right`}>
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    </div>
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => removeCard(card.id)} aria-label={`Delete "${card.title}"`}>
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
