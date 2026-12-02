import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Code2,
  CopyPlus,
  Download,
  FolderKanban,
  GripVertical,
  Heading2,
  History,
  Link2,
  List,
  Lock,
  MessageSquareQuote,
  Palette,
  Pencil,
  Plus,
  Sparkles,
  Star,
  ThumbsUp,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  Volume2,
} from 'lucide-react';
import {
  AUTHOR_PALETTE,
  ROLE_PERMISSIONS,
  type AttendanceEntry,
  type PadLine,
  type Participant,
  type ReviewStatus,
  type RoomState,
} from '@elearningpad/shared';
import { speakText } from '../../lib/speech-engine';
import { UserAvatar } from '../../components/UserAvatar';

interface PadViewProps {
  room: RoomState;
  currentUser: Participant;
  highlightedLine: number | null;
  speechRate: number;
  onUpdateRoom: (updater: (prev: RoomState) => RoomState) => void;
  onSelectLine: (lineNumber: number) => void;
  onTriggerAssistant: (action: 'synthesize-cohort' | 'pad-to-flashcards' | 'pad-to-kanban' | 'pad-to-canvas') => void;
  onAnnounce: (msg: string) => void;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(99, 102, 241, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function renumberLines(lines: PadLine[]): PadLine[] {
  return lines.map((l, idx) => ({ ...l, lineNumber: idx + 1 }));
}

export function PadView({
  room,
  currentUser,
  highlightedLine,
  speechRate,
  onUpdateRoom,
  onSelectLine,
  onTriggerAssistant,
  onAnnounce,
}: PadViewProps) {
  const [showAuthorColors, setShowAuthorColors] = useState(true);
  const [groupView, setGroupView] = useState(false);
  const [showTimeSlider, setShowTimeSlider] = useState(false);
  const [revisionIdx, setRevisionIdx] = useState(Math.max(0, room.revisions.length - 1));
  const [revisionLabel, setRevisionLabel] = useState('');

  // Line Drag-and-Drop state
  const [dragLineId, setDragLineId] = useState<string | null>(null);
  const [dropTargetLineId, setDropTargetLineId] = useState<string | null>(null);

  // People & Groups CRUD + Drag-and-Drop state
  const [cohortGroups, setCohortGroups] = useState<string[]>([
    'Main Cohort',
    'Group A — Code & Data',
    'Group B — SQL & CloudOps',
    'Tutor Reviewers',
  ]);
  const [newGroupName, setNewGroupName] = useState('');
  const [dragPersonId, setDragPersonId] = useState<string | null>(null);
  const [dropGroupName, setDropGroupName] = useState<string | null>(null);
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);

  const [attName, setAttName] = useState('');
  const [attPronouns, setAttPronouns] = useState('');
  const [attInst, setAttInst] = useState('');
  const [attRole, setAttRole] = useState('Learner');
  const [attGroup, setAttGroup] = useState('Main Cohort');

  const [exerciseDraft, setExerciseDraft] = useState('');
  const [exerciseCategory, setExerciseCategory] = useState('Python / Data');
  const [reviewDrafts, setReviewDrafts] = useState<Record<string, string>>({});

  const perms = ROLE_PERMISSIONS[currentUser.role];
  const canEdit = perms.canEdit;
  const canModerate = perms.canModerate;
  const canReview = perms.canReview;

  const activeRevision = showTimeSlider ? room.revisions[revisionIdx] : null;
  const displayedLines = activeRevision ? activeRevision.lines : room.lines;

  // ==================== PAD LINE CRUD & DRAG-AND-DROP ====================

  const addLine = (kind: PadLine['kind'], initialText = '', group = 'Main') => {
    if (!canEdit) return;
    onUpdateRoom((prev) => {
      const next: PadLine = {
        id: `l-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        lineNumber: prev.lines.length + 1,
        text: initialText,
        kind,
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorColor: currentUser.color,
        group,
        updatedAt: new Date().toISOString(),
      };
      return { ...prev, lines: renumberLines([...prev.lines, next]) };
    });
    onAnnounce(`Added new ${kind} line.`);
  };

  const updateLine = (id: string, patch: Partial<PadLine>) => {
    if (!canEdit) return;
    onUpdateRoom((prev) => ({
      ...prev,
      lines: prev.lines.map((l) =>
        l.id === id
          ? {
              ...l,
              ...patch,
              authorId: patch.text !== undefined ? currentUser.id : l.authorId,
              authorName: patch.text !== undefined ? currentUser.name : l.authorName,
              authorColor: patch.text !== undefined ? currentUser.color : l.authorColor,
              updatedAt: new Date().toISOString(),
            }
          : l
      ),
    }));
  };

  const duplicateLine = (id: string) => {
    if (!canEdit) return;
    onUpdateRoom((prev) => {
      const idx = prev.lines.findIndex((l) => l.id === id);
      if (idx === -1) return prev;
      const src = prev.lines[idx];
      const copy: PadLine = {
        ...src,
        id: `l-copy-${Date.now()}`,
        updatedAt: new Date().toISOString(),
      };
      const next = [...prev.lines];
      next.splice(idx + 1, 0, copy);
      return { ...prev, lines: renumberLines(next) };
    });
    onAnnounce('Duplicated pad line.');
  };

  const deleteLine = (id: string) => {
    if (!canEdit) return;
    onUpdateRoom((prev) => ({
      ...prev,
      lines: renumberLines(prev.lines.filter((l) => l.id !== id)),
    }));
    onAnnounce('Deleted pad line.');
  };

  const moveLineByIndex = (fromIdx: number, toIdx: number) => {
    if (!canEdit || fromIdx === toIdx || toIdx < 0 || toIdx >= room.lines.length) return;
    onUpdateRoom((prev) => {
      const next = [...prev.lines];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, lines: renumberLines(next) };
    });
    onAnnounce(`Moved line to position #L${toIdx + 1}.`);
  };

  const handleDropLine = (targetId: string) => {
    if (!dragLineId || dragLineId === targetId) {
      setDragLineId(null);
      setDropTargetLineId(null);
      return;
    }
    const fromIdx = room.lines.findIndex((l) => l.id === dragLineId);
    const toIdx = room.lines.findIndex((l) => l.id === targetId);
    if (fromIdx !== -1 && toIdx !== -1) {
      moveLineByIndex(fromIdx, toIdx);
    }
    setDragLineId(null);
    setDropTargetLineId(null);
  };

  const toggleLockLine = (id: string) => {
    if (!canModerate) return;
    onUpdateRoom((prev) => ({
      ...prev,
      lines: prev.lines.map((l) =>
        l.id === id ? { ...l, lockedBy: l.lockedBy ? undefined : currentUser.name } : l
      ),
    }));
  };

  const saveRevision = () => {
    const label = revisionLabel.trim() || `Checkpoint (${room.lines.length} lines)`;
    onUpdateRoom((prev) => ({
      ...prev,
      revisions: [
        ...prev.revisions,
        {
          id: `rev-${Date.now()}`,
          label,
          authorName: currentUser.name,
          starred: true,
          createdAt: new Date().toISOString(),
          lineCount: prev.lines.length,
          lines: prev.lines,
        },
      ],
    }));
    setRevisionLabel('');
    onAnnounce(`Saved starred revision "${label}".`);
  };

  const restoreRevision = () => {
    if (!activeRevision || !canModerate) return;
    onUpdateRoom((prev) => ({ ...prev, lines: renumberLines(activeRevision.lines) }));
    setShowTimeSlider(false);
    onAnnounce(`Restored revision "${activeRevision.label}".`);
  };

  // ==================== PEOPLE & GROUPS CRUD + DRAG-AND-DROP ====================

  const addOrUpdatePerson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!attName.trim()) return;
    if (editingPersonId) {
      onUpdateRoom((prev) => ({
        ...prev,
        attendance: prev.attendance.map((a) =>
          a.id === editingPersonId
            ? { ...a, name: attName.trim(), pronouns: attPronouns.trim(), institution: attInst.trim() || 'Independent', role: attRole, group: attGroup }
            : a
        ),
      }));
      setEditingPersonId(null);
      onAnnounce(`Updated ${attName.trim()}.`);
    } else {
      const color = AUTHOR_PALETTE[room.attendance.length % AUTHOR_PALETTE.length];
      onUpdateRoom((prev) => ({
        ...prev,
        attendance: [
          ...prev.attendance,
          {
            id: `att-${Date.now()}`,
            name: attName.trim(),
            pronouns: attPronouns.trim(),
            institution: attInst.trim() || 'Independent',
            role: attRole,
            contact: '',
            color,
            group: attGroup,
            checkedInAt: new Date().toISOString(),
          },
        ],
      }));
      onAnnounce(`Added ${attName.trim()} to ${attGroup}.`);
    }
    setAttName('');
    setAttPronouns('');
    setAttInst('');
  };

  const startEditPerson = (entry: AttendanceEntry) => {
    setEditingPersonId(entry.id);
    setAttName(entry.name);
    setAttPronouns(entry.pronouns);
    setAttInst(entry.institution);
    setAttRole(entry.role);
    setAttGroup(entry.group || 'Main Cohort');
  };

  const deletePerson = (id: string) => {
    onUpdateRoom((prev) => ({
      ...prev,
      attendance: prev.attendance.filter((a) => a.id !== id),
    }));
    if (editingPersonId === id) setEditingPersonId(null);
    onAnnounce('Removed participant from cohort roster.');
  };

  const assignPersonToGroup = (personId: string, groupName: string) => {
    onUpdateRoom((prev) => ({
      ...prev,
      attendance: prev.attendance.map((a) => (a.id === personId ? { ...a, group: groupName } : a)),
    }));
    onAnnounce(`Moved participant into ${groupName}.`);
  };

  const addCohortGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newGroupName.trim();
    if (!cleaned || cohortGroups.includes(cleaned)) return;
    setCohortGroups((prev) => [...prev, cleaned]);
    setNewGroupName('');
    onAnnounce(`Created group "${cleaned}".`);
  };

  const deleteCohortGroup = (name: string) => {
    if (cohortGroups.length <= 1) return;
    const fallback = cohortGroups.find((g) => g !== name) ?? 'Main Cohort';
    setCohortGroups((prev) => prev.filter((g) => g !== name));
    onUpdateRoom((prev) => ({
      ...prev,
      attendance: prev.attendance.map((a) => ((a.group || 'Main Cohort') === name ? { ...a, group: fallback } : a)),
    }));
  };

  const exportAttendanceCSV = () => {
    const header = 'Name,Pronouns,Institution,Role,Group,CheckedInAt';
    const rows = room.attendance.map((a) =>
      [a.name, a.pronouns, a.institution, a.role, a.group || 'Main Cohort', a.checkedInAt]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${room.slug}-people-groups.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ==================== EXERCISES & TUTOR REVIEWS ====================

  const submitExercise = (promptId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!exerciseDraft.trim()) return;
    onUpdateRoom((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) =>
        ex.id === promptId
          ? {
              ...ex,
              responses: [
                {
                  id: `er-${Date.now()}`,
                  authorId: currentUser.id,
                  authorName: currentUser.name,
                  authorColor: currentUser.color,
                  promptId,
                  content: exerciseDraft.trim(),
                  category: exerciseCategory,
                  votes: 1,
                  reviewStatus: 'pending',
                  createdAt: new Date().toISOString(),
                },
                ...ex.responses,
              ],
            }
          : ex
      ),
    }));
    setExerciseDraft('');
    onAnnounce('Submitted response for Tutor Review.');
  };

  const submitTutorReview = (promptId: string, responseId: string, status: ReviewStatus) => {
    if (!canReview) return;
    const note = (reviewDrafts[responseId] ?? '').trim();
    onUpdateRoom((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) =>
        ex.id === promptId
          ? {
              ...ex,
              responses: ex.responses.map((r) =>
                r.id === responseId
                  ? {
                      ...r,
                      reviewStatus: status,
                      reviewNote: note || r.reviewNote,
                      reviewedBy: currentUser.name,
                      reviewedAt: new Date().toISOString(),
                    }
                  : r
              ),
            }
          : ex
      ),
    }));
    onAnnounce(`Tutor Reviewer marked submission as ${status}.`);
  };

  const upvoteResponse = (promptId: string, responseId: string) => {
    onUpdateRoom((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) =>
        ex.id === promptId
          ? {
              ...ex,
              responses: ex.responses.map((r) => (r.id === responseId ? { ...r, votes: r.votes + 1 } : r)),
            }
          : ex
      ),
    }));
  };

  const exportMarkdown = () => {
    const md = [
      `# ${room.title}`,
      `> ${room.subtitle}`,
      '',
      ...room.lines.map((l) => `[L${l.lineNumber}] (${l.authorName}) ${l.text}`),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${room.slug}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderLineRow = (line: PadLine, index: number) => {
    const lineNum = line.lineNumber || index + 1;
    const isHighlighted = highlightedLine === lineNum;
    const tintBg = showAuthorColors ? hexToRgba(line.authorColor, 0.14) : 'transparent';
    const isLocked = Boolean(line.lockedBy) && !canModerate;
    const isDropOver = dropTargetLineId === line.id;

    return (
      <div
        key={line.id}
        id={`L${lineNum}`}
        draggable={!showTimeSlider && canEdit && !isLocked}
        onDragStart={() => setDragLineId(line.id)}
        onDragOver={(e) => {
          e.preventDefault();
          if (dropTargetLineId !== line.id) setDropTargetLineId(line.id);
        }}
        onDragLeave={() => {
          if (dropTargetLineId === line.id) setDropTargetLineId(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          handleDropLine(line.id);
        }}
        onDragEnd={() => {
          setDragLineId(null);
          setDropTargetLineId(null);
        }}
        className={`pad-line-row ${isHighlighted ? 'highlighted-line' : ''} ${isDropOver ? 'drop-target-active' : ''}`}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {!showTimeSlider && canEdit && (
            <span className="drag-handle" title="Drag to reorder line" aria-hidden="true">
              <GripVertical size={14} />
            </span>
          )}
          <button
            type="button"
            className="line-num-btn"
            style={{ paddingTop: 0 }}
            onClick={() => onSelectLine(lineNum)}
            aria-label={`Copy deep link to line ${lineNum}`}
            title={`Click to link #L${lineNum}`}
          >
            L{lineNum}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, minWidth: 0 }}>
          {line.kind === 'bullet' && (
            <span aria-hidden="true" style={{ paddingTop: 6, color: line.authorColor, fontWeight: 800 }}>•</span>
          )}
          <textarea
            aria-label={`Pad line ${lineNum} authored by ${line.authorName}`}
            className={`line-editor kind-${line.kind}`}
            rows={Math.max(1, Math.ceil(line.text.length / 78))}
            value={line.text}
            readOnly={showTimeSlider || !canEdit || isLocked}
            style={{
              background: line.kind === 'callout' ? undefined : tintBg,
              borderLeft: showAuthorColors ? `3px solid ${line.authorColor}` : '3px solid transparent',
            }}
            onChange={(e) => updateLine(line.id, { text: e.target.value })}
          />
        </div>

        <div className="line-meta-col" style={{ display: 'flex', alignItems: 'center', gap: 3, paddingTop: 4, flexWrap: 'wrap' }}>
          <span
            className="badge"
            style={{ borderColor: hexToRgba(line.authorColor, 0.45), color: 'var(--text)', fontSize: '0.7rem', paddingLeft: 3 }}
          >
            <UserAvatar name={line.authorName} color={line.authorColor} avatarUrl={line.authorAvatarUrl} size={18} />
            {line.authorName.split(' ')[0]}
          </span>
          {!showTimeSlider && canEdit && (
            <>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 4px', minHeight: 24 }}
                onClick={() => moveLineByIndex(index, index - 1)}
                disabled={index === 0}
                aria-label={`Move line ${lineNum} up`}
              >
                <ArrowUp size={12} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 4px', minHeight: 24 }}
                onClick={() => moveLineByIndex(index, index + 1)}
                disabled={index === displayedLines.length - 1}
                aria-label={`Move line ${lineNum} down`}
              >
                <ArrowDown size={12} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 4px', minHeight: 24 }}
                onClick={() => duplicateLine(line.id)}
                aria-label={`Duplicate line ${lineNum}`}
              >
                <CopyPlus size={12} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 4px', minHeight: 24 }}
                onClick={() => deleteLine(line.id)}
                aria-label={`Delete line ${lineNum}`}
              >
                <Trash2 size={12} aria-hidden="true" />
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '2px 4px', minHeight: 24 }}
            onClick={() => speakText(line.text, { rate: speechRate })}
            aria-label={`Read line ${lineNum} aloud`}
          >
            <Volume2 size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '2px 4px', minHeight: 24 }}
            onClick={() => onSelectLine(lineNum)}
            aria-label={`Link to line ${lineNum}`}
          >
            <Link2 size={12} aria-hidden="true" />
          </button>
          {canModerate && !showTimeSlider && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '2px 4px', minHeight: 24 }}
              onClick={() => toggleLockLine(line.id)}
              aria-label={line.lockedBy ? `Unlock line ${lineNum}` : `Lock line ${lineNum}`}
            >
              {line.lockedBy ? <Lock size={12} aria-hidden="true" /> : <Unlock size={12} aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>
    );
  };

  // Group lines by author when Group View is active
  const authorGroups = Array.from(new Set(displayedLines.map((l) => l.authorName)));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      {/* Collaborative Document Pad with Drag-and-Drop Reorder & CRUD */}
      <section aria-label="Collaborative Document Pad" className="pad-paper">
        <div className="pad-toolbar">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <button type="button" className="btn btn-sm" onClick={() => addLine('h2', 'New Section Heading')} disabled={!canEdit}>
              <Heading2 size={14} aria-hidden="true" /> Heading
            </button>
            <button type="button" className="btn btn-sm" onClick={() => addLine('bullet', '')} disabled={!canEdit}>
              <List size={14} aria-hidden="true" /> Bullet
            </button>
            <button type="button" className="btn btn-sm" onClick={() => addLine('callout', 'Tip: ')} disabled={!canEdit}>
              <MessageSquareQuote size={14} aria-hidden="true" /> Callout
            </button>
            <button type="button" className="btn btn-sm" onClick={() => addLine('code', '# runnable snippet')} disabled={!canEdit}>
              <Code2 size={14} aria-hidden="true" /> Code Line
            </button>
            <button
              type="button"
              className={`btn btn-sm ${showAuthorColors ? 'btn-primary' : ''}`}
              aria-pressed={showAuthorColors}
              onClick={() => setShowAuthorColors((v) => !v)}
            >
              <Palette size={14} aria-hidden="true" /> Author Colors
            </button>
            <button
              type="button"
              className={`btn btn-sm ${groupView ? 'btn-primary' : ''}`}
              aria-pressed={groupView}
              onClick={() => setGroupView((v) => !v)}
            >
              <FolderKanban size={14} aria-hidden="true" /> {groupView ? 'Grouped by Author' : 'Group Lines'}
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <button
              type="button"
              className={`btn btn-sm ${showTimeSlider ? 'btn-primary' : ''}`}
              aria-pressed={showTimeSlider}
              onClick={() => {
                setRevisionIdx(Math.max(0, room.revisions.length - 1));
                setShowTimeSlider((v) => !v);
              }}
            >
              <History size={14} aria-hidden="true" /> Time Slider ({room.revisions.length})
            </button>
            <button type="button" className="btn btn-sm" onClick={exportMarkdown}>
              <Download size={14} aria-hidden="true" /> Export MD
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => onTriggerAssistant('pad-to-flashcards')}>
              <Sparkles size={14} aria-hidden="true" /> Study Cards
            </button>
          </div>
        </div>

        {showTimeSlider && (
          <div style={{ padding: '12px 16px', background: 'var(--accent-soft)', borderBottom: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong>
                <Clock size={14} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Time Slider Replay: {activeRevision?.label ?? 'Live'} ({activeRevision?.lineCount ?? room.lines.length} lines)
              </strong>
              <div style={{ display: 'flex', gap: 6 }}>
                {canModerate && activeRevision && (
                  <button type="button" className="btn btn-sm btn-primary" onClick={restoreRevision}>
                    Restore This Revision
                  </button>
                )}
                <button type="button" className="btn btn-sm" onClick={() => setShowTimeSlider(false)}>
                  Return to Live
                </button>
              </div>
            </div>
            <label htmlFor="time-slider-range" className="visually-hidden">Scrub saved revisions</label>
            <input id="time-slider-range" type="range" min={0} max={Math.max(0, room.revisions.length - 1)} value={revisionIdx} onChange={(e) => setRevisionIdx(Number(e.target.value))} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <label htmlFor="rev-label-input" className="visually-hidden">New checkpoint label</label>
              <input id="rev-label-input" className="input" style={{ maxWidth: 260 }} value={revisionLabel} onChange={(e) => setRevisionLabel(e.target.value)} placeholder="Save new starred checkpoint..." />
              <button type="button" className="btn btn-sm" onClick={saveRevision}>
                <Star size={14} aria-hidden="true" /> Star Current State
              </button>
            </div>
          </div>
        )}

        <div style={{ padding: '6px 14px', fontSize: '0.76rem', color: 'var(--text-muted)', borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}>
          Drag any line via the <strong>⋮⋮</strong> handle (or use ↑/↓ buttons) to rearrange lines in real time. Full create, edit, duplicate &amp; delete supported.
        </div>

        <div style={{ padding: '10px 0' }}>
          {!groupView
            ? displayedLines.map((line, idx) => renderLineRow(line, idx))
            : authorGroups.map((author) => (
                <div key={author} style={{ marginBottom: 12, padding: '0 10px' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, padding: '6px 10px', borderRadius: 8, background: 'var(--surface-2)', marginBottom: 4 }}>
                    Author Group: {author} ({displayedLines.filter((l) => l.authorName === author).length} lines)
                  </div>
                  {displayedLines
                    .map((line, idx) => ({ line, idx }))
                    .filter((x) => x.line.authorName === author)
                    .map(({ line, idx }) => renderLineRow(line, idx))}
                </div>
              ))}
        </div>

        {!showTimeSlider && canEdit && (
          <div style={{ padding: '10px 16px 14px', borderTop: '1px solid var(--border)', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={() => addLine('paragraph', '')}>
              <Plus size={14} aria-hidden="true" /> Add Line
            </button>
            <button type="button" className="btn btn-sm" onClick={() => onTriggerAssistant('pad-to-kanban')}>
              <Sparkles size={14} aria-hidden="true" /> Extract Action Items → PM Board
            </button>
            <button type="button" className="btn btn-sm" onClick={() => onTriggerAssistant('pad-to-canvas')}>
              <Sparkles size={14} aria-hidden="true" /> Send Notes → Blackboard
            </button>
          </div>
        )}
      </section>

      {/* People & Cohort Groups CRUD + Drag-and-Drop Organizer */}
      <section className="card" style={{ padding: 'var(--space-5)', maxWidth: 920, width: '100%', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
              <Users size={18} aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: 8, color: 'var(--accent)' }} />
              People, Attendance &amp; Drag-and-Drop Group Organizer ({room.attendance.length})
            </h2>
            <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              Create, edit, remove, and drag-and-drop people between cohort groups or teams (synced live to SQL Workbench).
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={exportAttendanceCSV}>
            <Download size={14} aria-hidden="true" /> Export CSV
          </button>
        </div>

        {/* Person CRUD Form */}
        <form
          onSubmit={addOrUpdatePerson}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8, marginBottom: 14 }}
        >
          <div>
            <label htmlFor="att-name" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Full Name</label>
            <input id="att-name" className="input" value={attName} onChange={(e) => setAttName(e.target.value)} placeholder="Add or edit person..." required autoComplete="name" />
          </div>
          <div>
            <label htmlFor="att-pronouns" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Pronouns</label>
            <input id="att-pronouns" className="input" value={attPronouns} onChange={(e) => setAttPronouns(e.target.value)} placeholder="she/her, he/him, they/them" />
          </div>
          <div>
            <label htmlFor="att-inst" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Team / Org</label>
            <input id="att-inst" className="input" value={attInst} onChange={(e) => setAttInst(e.target.value)} placeholder="University or Squad" />
          </div>
          <div>
            <label htmlFor="att-role" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Role</label>
            <select id="att-role" className="select" value={attRole} onChange={(e) => setAttRole(e.target.value)}>
              <option value="Learner">Learner</option>
              <option value="Instructor">Instructor</option>
              <option value="Tutor Reviewer">Tutor Reviewer</option>
              <option value="DevOps / R&D">DevOps / R&amp;D</option>
              <option value="Product Owner">Product Owner</option>
            </select>
          </div>
          <div>
            <label htmlFor="att-group" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Group</label>
            <select id="att-group" className="select" value={attGroup} onChange={(e) => setAttGroup(e.target.value)}>
              {cohortGroups.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4 }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
              <UserPlus size={15} aria-hidden="true" /> {editingPersonId ? 'Save' : 'Add'}
            </button>
            {editingPersonId && (
              <button type="button" className="btn" onClick={() => { setEditingPersonId(null); setAttName(''); setAttPronouns(''); setAttInst(''); }}>
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Create Group Bar */}
        <form onSubmit={addCohortGroup} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          <label htmlFor="new-cohort-group" className="visually-hidden">Create new people group</label>
          <input
            id="new-cohort-group"
            className="input"
            style={{ maxWidth: 260 }}
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            placeholder="New team or breakout group..."
          />
          <button type="submit" className="btn btn-sm">
            <Plus size={14} aria-hidden="true" /> Add Group
          </button>
        </form>

        {/* Drag-and-Drop Group Buckets */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          {cohortGroups.map((groupName) => {
            const members = room.attendance.filter((a) => (a.group || 'Main Cohort') === groupName);
            const isOver = dropGroupName === groupName;
            return (
              <div
                key={groupName}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dropGroupName !== groupName) setDropGroupName(groupName);
                }}
                onDragLeave={() => {
                  if (dropGroupName === groupName) setDropGroupName(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragPersonId) assignPersonToGroup(dragPersonId, groupName);
                  setDragPersonId(null);
                  setDropGroupName(null);
                }}
                className={isOver ? 'drop-target-active' : undefined}
                style={{
                  border: '1px solid var(--border-strong)',
                  borderRadius: 12,
                  padding: 10,
                  background: 'var(--surface-2)',
                  minHeight: 140,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <strong style={{ fontSize: '0.84rem' }}>{groupName} ({members.length})</strong>
                  {cohortGroups.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ minHeight: 22, padding: '2px 4px' }}
                      onClick={() => deleteCohortGroup(groupName)}
                      aria-label={`Remove group ${groupName}`}
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  )}
                </div>

                {members.length === 0 ? (
                  <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    Drag people here to assign…
                  </p>
                ) : (
                  members.map((person) => (
                    <div
                      key={person.id}
                      draggable
                      onDragStart={() => setDragPersonId(person.id)}
                      onDragEnd={() => {
                        setDragPersonId(null);
                        setDropGroupName(null);
                      }}
                      style={{
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        borderLeft: `4px solid ${person.color}`,
                        borderRadius: 8,
                        padding: '7px 9px',
                        cursor: 'grab',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.82rem' }}>
                          <GripVertical size={12} aria-hidden="true" style={{ opacity: 0.6 }} />
                          <UserAvatar name={person.name} color={person.color} avatarUrl={person.avatarUrl} size={22} />
                          {person.name}
                        </span>
                        <div style={{ display: 'flex', gap: 2 }}>
                          <button type="button" className="btn btn-ghost btn-sm" style={{ minHeight: 22, padding: 2 }} onClick={() => startEditPerson(person)} aria-label={`Edit ${person.name}`}>
                            <Pencil size={11} aria-hidden="true" />
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm" style={{ minHeight: 22, padding: 2 }} onClick={() => deletePerson(person.id)} aria-label={`Delete ${person.name}`}>
                            <Trash2 size={11} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        {person.role}{person.institution ? ` • ${person.institution}` : ''}
                      </div>
                      <select
                        aria-label={`Move ${person.name} to group`}
                        className="select"
                        style={{ padding: '2px 6px', fontSize: '0.72rem' }}
                        value={person.group || 'Main Cohort'}
                        onChange={(e) => assignPersonToGroup(person.id, e.target.value)}
                      >
                        {cohortGroups.map((g) => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Cohort Exercise Grid + Inline Tutor Reviewer Controls */}
      {room.exercises.map((ex) => (
        <section key={ex.id} className="card" style={{ padding: 'var(--space-5)', maxWidth: 920, width: '100%', margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ex.title}</h2>
              <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.86rem' }}>{ex.instructions}</p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onTriggerAssistant('synthesize-cohort')}>
              <Sparkles size={14} aria-hidden="true" /> Cluster Cohort ({ex.responses.length})
            </button>
          </div>

          <form onSubmit={(e) => submitExercise(ex.id, e)} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <label htmlFor={`ex-cat-${ex.id}`} className="visually-hidden">Category</label>
              <select id={`ex-cat-${ex.id}`} className="select" style={{ maxWidth: 190 }} value={exerciseCategory} onChange={(e) => setExerciseCategory(e.target.value)}>
                <option value="Python / Data">Python / Data</option>
                <option value="SQL">SQL</option>
                <option value="DevOps / K8s">DevOps / K8s</option>
                <option value="Git / APIs">Git / APIs</option>
                <option value="R / Stats">R / Stats</option>
              </select>
              <label htmlFor={`ex-input-${ex.id}`} className="visually-hidden">Your exercise response</label>
              <input id={`ex-input-${ex.id}`} className="input" style={{ flex: 1, minWidth: 220 }} value={exerciseDraft} onChange={(e) => setExerciseDraft(e.target.value)} placeholder="Post an error message & novice explanation (or use Voice STT)..." />
              <button type="submit" className="btn btn-primary">Post Card</button>
            </div>
          </form>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(275px, 1fr))', gap: 12 }}>
            {ex.responses.map((resp) => {
              const reviewBadgeClass =
                resp.reviewStatus === 'approved' ? 'badge-green' : resp.reviewStatus === 'needs-revision' ? 'badge-yellow' : '';
              return (
                <article
                  key={resp.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderLeft: `4px solid ${resp.authorColor}`,
                    borderRadius: 'var(--radius-md)',
                    padding: '10px 12px',
                    background: 'var(--surface-2)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, marginBottom: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                      <strong style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        {!ex.anonymous && (
                          <UserAvatar name={resp.authorName} color={resp.authorColor} avatarUrl={resp.authorAvatarUrl} size={20} />
                        )}
                        {ex.anonymous ? 'Anonymous Learner' : resp.authorName}
                      </strong>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {resp.category && <span className="badge">{resp.category}</span>}
                        <span className={`badge ${reviewBadgeClass}`}>
                          <ClipboardCheck size={11} aria-hidden="true" /> {resp.reviewStatus ?? 'pending'}
                        </span>
                      </div>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.86rem' }}>{resp.content}</p>
                    {resp.reviewNote && (
                      <div style={{ marginTop: 8, padding: '6px 8px', borderRadius: 6, background: 'var(--surface)', fontSize: '0.78rem', borderLeft: '3px solid var(--accent)' }}>
                        <strong>Tutor Review ({resp.reviewedBy ?? 'Reviewer'}):</strong> {resp.reviewNote}
                      </div>
                    )}
                  </div>

                  {canReview && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                      <label htmlFor={`rev-note-${resp.id}`} className="visually-hidden">Tutor reviewer feedback</label>
                      <input
                        id={`rev-note-${resp.id}`}
                        className="input"
                        style={{ fontSize: '0.78rem', padding: '5px 8px' }}
                        value={reviewDrafts[resp.id] ?? ''}
                        onChange={(e) => setReviewDrafts((d) => ({ ...d, [resp.id]: e.target.value }))}
                        placeholder="Add tutor review feedback..."
                      />
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button type="button" className="btn btn-sm" onClick={() => submitTutorReview(ex.id, resp.id, 'approved')}>
                            <CheckCircle2 size={12} aria-hidden="true" /> Approve
                          </button>
                          <button type="button" className="btn btn-sm" onClick={() => submitTutorReview(ex.id, resp.id, 'needs-revision')}>
                            Revise
                          </button>
                        </div>
                        <button type="button" className="btn btn-sm btn-ghost" onClick={() => upvoteResponse(ex.id, resp.id)} aria-label={`Upvote response by ${resp.authorName}`}>
                          <ThumbsUp size={13} aria-hidden="true" /> {resp.votes}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
