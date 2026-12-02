import { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  GitMerge,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Users,
  Volume2,
} from 'lucide-react';
import { ROLE_PERMISSIONS, type Participant, type ReviewStatus, type RoomState, type StickyStatus } from '@elearningpad/shared';
import { speakText } from '../../lib/speech-engine';
import { UserAvatar } from '../../components/UserAvatar';
import { TutorTeleprompter } from './TutorTeleprompter';

interface TutorCockpitViewProps {
  room: RoomState;
  currentUser: Participant;
  speechRate: number;
  onUpdateRoom: (updater: (prev: RoomState) => RoomState) => void;
  onSetSticky: (status: StickyStatus, note?: string) => void;
  onTriggerAssistant: (action: 'pad-to-flashcards') => void;
  onAnnounce: (msg: string) => void;
}

export function TutorCockpitView({
  room,
  currentUser,
  speechRate,
  onUpdateRoom,
  onSetSticky,
  onTriggerAssistant,
  onAnnounce,
}: TutorCockpitViewProps) {
  const [stickyNote, setStickyNote] = useState('');
  const [newPollQ, setNewPollQ] = useState('');
  const [newPollOpts, setNewPollOpts] = useState('Ready to move on, Need 5 more mins, Review example together');
  const [flippedCardId, setFlippedCardId] = useState<string | null>(null);
  const [newBreakoutName, setNewBreakoutName] = useState('');
  const [newBreakoutTopic, setNewBreakoutTopic] = useState('');

  // Tutor Reviewer Log Form
  const [revTarget, setRevTarget] = useState('');
  const [revScore, setRevScore] = useState('Meets Rubric');
  const [revStatus, setRevStatus] = useState<ReviewStatus>('approved');
  const [revFeedback, setRevFeedback] = useState('');

  const canReview = ROLE_PERMISSIONS[currentUser.role].canReview;

  useEffect(() => {
    if (!room.timer.running) return;
    const id = setInterval(() => {
      onUpdateRoom((prev) => {
        if (!prev.timer.running) return prev;
        if (prev.timer.remainingSec <= 1) {
          onAnnounce(`Workshop timer "${prev.timer.label}" finished!`);
          return { ...prev, timer: { ...prev.timer, remainingSec: 0, running: false } };
        }
        return { ...prev, timer: { ...prev.timer, remainingSec: prev.timer.remainingSec - 1 } };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [room.timer.running, onUpdateRoom, onAnnounce]);

  const greenCount = room.participants.filter((p) => p.sticky === 'green').length;
  const yellowCount = room.participants.filter((p) => p.sticky === 'yellow').length;
  const redCount = room.participants.filter((p) => p.sticky === 'red').length;
  const helpQueue = room.participants.filter((p) => p.sticky === 'red' || p.sticky === 'yellow');

  const formatSec = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const setTimerPreset = (sec: number, label: string) => {
    onUpdateRoom((prev) => ({
      ...prev,
      timer: { label, durationSec: sec, remainingSec: sec, running: false, updatedAt: new Date().toISOString() },
    }));
  };

  const toggleTimer = () => {
    onUpdateRoom((prev) => ({
      ...prev,
      timer: { ...prev.timer, running: !prev.timer.running, updatedAt: new Date().toISOString() },
    }));
  };

  const addTutorReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canReview || !revTarget.trim() || !revFeedback.trim()) return;
    onUpdateRoom((prev) => ({
      ...prev,
      tutorReviews: [
        {
          id: `tr-${Date.now()}`,
          targetType: 'exercise',
          targetLabel: revTarget.trim(),
          status: revStatus,
          rubricScore: revScore,
          feedback: revFeedback.trim(),
          reviewerName: currentUser.name,
          createdAt: new Date().toISOString(),
        },
        ...prev.tutorReviews,
      ],
    }));
    setRevTarget('');
    setRevFeedback('');
    onAnnounce(`Tutor Reviewer logged ${revStatus} review.`);
  };

  const votePoll = (pollId: string, optionId: string) => {
    onUpdateRoom((prev) => ({
      ...prev,
      polls: prev.polls.map((poll) => {
        if (poll.id !== pollId) return poll;
        return {
          ...poll,
          options: poll.options.map((opt) => {
            const without = opt.voterIds.filter((v) => v !== currentUser.id);
            if (opt.id !== optionId) return poll.multiSelect ? opt : { ...opt, voterIds: without };
            const already = opt.voterIds.includes(currentUser.id);
            return { ...opt, voterIds: already ? without : [...without, currentUser.id] };
          }),
        };
      }),
    }));
    onAnnounce('Recorded live poll vote.');
  };

  const createPoll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPollQ.trim()) return;
    const opts = newPollOpts.split(',').map((o) => o.trim()).filter(Boolean);
    if (opts.length < 2) return;
    onUpdateRoom((prev) => ({
      ...prev,
      polls: [
        {
          id: `poll-${Date.now()}`,
          question: newPollQ.trim(),
          active: true,
          multiSelect: false,
          options: opts.map((label, idx) => ({ id: `po-${Date.now()}-${idx}`, label, voterIds: [] })),
          createdAt: new Date().toISOString(),
        },
        ...prev.polls,
      ],
    }));
    setNewPollQ('');
    onAnnounce('Launched new live poll.');
  };

  const mergeBreakoutToPad = (breakoutId: string) => {
    const br = room.breakouts.find((b) => b.id === breakoutId);
    if (!br) return;
    onUpdateRoom((prev) => ({
      ...prev,
      breakouts: prev.breakouts.map((b) => (b.id === breakoutId ? { ...b, merged: true } : b)),
      lines: [
        ...prev.lines,
        {
          id: `l-br-${Date.now()}`,
          lineNumber: prev.lines.length + 1,
          text: `[${br.name} Summary] ${br.summaryNotes}`,
          kind: 'callout',
          authorId: currentUser.id,
          authorName: currentUser.name,
          authorColor: currentUser.color,
          updatedAt: new Date().toISOString(),
        },
      ],
    }));
    onAnnounce(`Merged ${br.name} takeaways into the main Pad.`);
  };

  const addBreakout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBreakoutName.trim()) return;
    onUpdateRoom((prev) => ({
      ...prev,
      breakouts: [
        ...prev.breakouts,
        {
          id: `br-${Date.now()}`,
          name: newBreakoutName.trim(),
          topic: newBreakoutTopic.trim() || 'Collaborative group activity',
          participants: [currentUser.name],
          summaryNotes: 'Key takeaways from this breakout group...',
          merged: false,
        },
      ],
    }));
    setNewBreakoutName('');
    setNewBreakoutTopic('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)', maxWidth: 1080, margin: '0 auto' }}>
      {/* Private Instructor Teleprompter + Live Student Monitor (Hidden from Learners) */}
      <TutorTeleprompter
        roomSlug={room.slug}
        currentUser={currentUser}
        participants={room.participants}
        speechRate={speechRate}
        onAnnounce={onAnnounce}
      />

      {/* Top Row: Pacing Flags + Synchronized Timer */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-4)' }}>
        <section className="card" style={{ padding: 'var(--space-4)' }}>
          <h2 style={{ margin: '0 0 8px', fontSize: '1.05rem' }}>
            Live Pacing Flags &amp; Learner Help Queue
          </h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <span className="badge badge-green">Green (On Track): {greenCount}</span>
            <span className="badge badge-yellow">Yellow (Slow Down): {yellowCount}</span>
            <span className="badge badge-red">Red (Need Help): {redCount}</span>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            <button type="button" className="btn btn-sm" onClick={() => onSetSticky('green', '')}>
              <span className="badge badge-green">Green</span> On Track
            </button>
            <button type="button" className="btn btn-sm" onClick={() => onSetSticky('yellow', stickyNote || 'Question / slow down')}>
              <span className="badge badge-yellow">Yellow</span> Slow Down
            </button>
            <button type="button" className="btn btn-sm" onClick={() => onSetSticky('red', stickyNote || 'Need hands-on help')}>
              <span className="badge badge-red">Red</span> Need Help
            </button>
          </div>
          <label htmlFor="sticky-note-input" className="visually-hidden">Optional help note</label>
          <input
            id="sticky-note-input"
            className="input"
            value={stickyNote}
            onChange={(e) => setStickyNote(e.target.value)}
            placeholder="Optional note for TAs & Tutor Reviewers..."
          />

          <div style={{ marginTop: 14 }}>
            <h3 style={{ margin: '0 0 6px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              Active Help Queue ({helpQueue.length})
            </h3>
            {helpQueue.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Everyone is on track — no open help flags.
              </p>
            ) : (
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {helpQueue.map((p) => (
                  <li
                    key={p.id}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 8, background: 'var(--surface-2)' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <UserAvatar name={p.name} color={p.color} avatarUrl={p.avatarUrl} size={26} online={p.online} sticky={p.sticky} />
                      <div>
                        <span className={`badge ${p.sticky === 'red' ? 'badge-red' : 'badge-yellow'}`} style={{ marginRight: 6 }}>
                          {p.sticky.toUpperCase()}
                        </span>
                        <strong style={{ fontSize: '0.86rem' }}>{p.name}</strong>
                        {p.stickyNote && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{p.stickyNote}</div>}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        onUpdateRoom((prev) => ({
                          ...prev,
                          participants: prev.participants.map((x) =>
                            x.id === p.id ? { ...x, sticky: 'green', stickyNote: '' } : x
                          ),
                        }))
                      }
                    >
                      <CheckCircle2 size={13} aria-hidden="true" /> Resolve
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="card" style={{ padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>
              <Timer size={17} aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: 6, color: 'var(--accent)' }} />
              Synchronized Session Timer
            </h2>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>{room.timer.label}</p>
            <div className="mono" style={{ fontSize: '2.8rem', fontWeight: 800, margin: '12px 0', letterSpacing: '0.04em' }}>
              {formatSec(room.timer.remainingSec)}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={toggleTimer}>
                {room.timer.running ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
                {room.timer.running ? 'Pause' : 'Start Timer'}
              </button>
              <button type="button" className="btn" onClick={() => setTimerPreset(room.timer.durationSec, room.timer.label)}>
                <RotateCcw size={15} aria-hidden="true" /> Reset
              </button>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-sm" onClick={() => setTimerPreset(180, '3m Quick Reflection')}>3m Quick</button>
              <button type="button" className="btn btn-sm" onClick={() => setTimerPreset(300, '5m Exercise Sprint')}>5m Exercise</button>
              <button type="button" className="btn btn-sm" onClick={() => setTimerPreset(600, '10m Breakout Lab')}>10m Breakout</button>
              <button type="button" className="btn btn-sm" onClick={() => setTimerPreset(900, '15m Break')}>15m Break</button>
            </div>
          </div>
        </section>
      </div>

      {/* Dedicated Tutor Reviewers & Rubric Evaluation Suite */}
      <section className="card" style={{ padding: 'var(--space-4)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
              <ClipboardCheck size={17} aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: 6, color: 'var(--accent)' }} />
              Tutor Reviewers &amp; Rubric Evaluation Queue ({room.tutorReviews.length})
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Dedicated Tutor Reviewers can evaluate learner submissions, notebook cells, and blackboard diagrams with spoken TTS feedback.
            </p>
          </div>
          <span className="badge badge-accent">{canReview ? 'Review Access Enabled' : 'Learner View'}</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 10, marginBottom: 14 }}>
          {room.tutorReviews.map((item) => (
            <article key={item.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, background: 'var(--surface-2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <strong style={{ fontSize: '0.88rem' }}>{item.targetLabel}</strong>
                <span className={`badge ${item.status === 'approved' ? 'badge-green' : item.status === 'needs-revision' ? 'badge-yellow' : ''}`}>
                  {item.status}
                </span>
              </div>
              <p style={{ margin: '0 0 8px', fontSize: '0.84rem' }}>{item.feedback}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                <span>By {item.reviewerName} • {item.rubricScore ?? 'Reviewed'}</span>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => speakText(`Tutor review for ${item.targetLabel}: ${item.status}. ${item.feedback}`, { rate: speechRate })}
                  aria-label={`Read review for ${item.targetLabel} aloud`}
                >
                  <Volume2 size={13} aria-hidden="true" /> Speak
                </button>
              </div>
            </article>
          ))}
        </div>

        {canReview && (
          <form onSubmit={addTutorReview} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8 }}>
            <div>
              <label htmlFor="tr-target" className="visually-hidden">Submission or learner name</label>
              <input id="tr-target" className="input" value={revTarget} onChange={(e) => setRevTarget(e.target.value)} placeholder="Learner / Cell / Pad Line" required />
            </div>
            <div>
              <label htmlFor="tr-status" className="visually-hidden">Review status</label>
              <select id="tr-status" className="select" value={revStatus} onChange={(e) => setRevStatus(e.target.value as ReviewStatus)}>
                <option value="approved">Approved</option>
                <option value="needs-revision">Needs Revision</option>
                <option value="pending">Pending Follow-Up</option>
              </select>
            </div>
            <div>
              <label htmlFor="tr-score" className="visually-hidden">Rubric level</label>
              <select id="tr-score" className="select" value={revScore} onChange={(e) => setRevScore(e.target.value)}>
                <option value="Exemplary">Exemplary</option>
                <option value="Meets Rubric">Meets Rubric</option>
                <option value="Developing">Developing</option>
              </select>
            </div>
            <div style={{ gridColumn: 'span 2' }}>
              <label htmlFor="tr-feedback" className="visually-hidden">Detailed tutor review feedback</label>
              <input id="tr-feedback" className="input" value={revFeedback} onChange={(e) => setRevFeedback(e.target.value)} placeholder="Write actionable tutor reviewer feedback..." required />
            </div>
            <button type="submit" className="btn btn-primary">
              <Plus size={14} aria-hidden="true" /> Log Review
            </button>
          </form>
        )}
      </section>

      {/* Live Formative Polls */}
      <section className="card" style={{ padding: 'var(--space-4)' }}>
        <h2 style={{ margin: '0 0 12px', fontSize: '1.05rem' }}>
          <BarChart3 size={17} aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: 6, color: 'var(--accent)' }} />
          Live Formative Polls &amp; Quizzes
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14, marginBottom: 16 }}>
          {room.polls.map((poll) => {
            const totalVotes = poll.options.reduce((sum, o) => sum + o.voterIds.length, 0);
            return (
              <div key={poll.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}>
                <strong style={{ display: 'block', marginBottom: 10 }}>{poll.question}</strong>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {poll.options.map((opt) => {
                    const pct = totalVotes > 0 ? Math.round((opt.voterIds.length / totalVotes) * 100) : 0;
                    const voted = opt.voterIds.includes(currentUser.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => votePoll(poll.id, opt.id)}
                        aria-pressed={voted}
                        style={{
                          textAlign: 'left',
                          border: voted ? '2px solid var(--accent)' : '1px solid var(--border)',
                          borderRadius: 8,
                          padding: '8px 10px',
                          background: 'var(--surface-2)',
                          color: 'var(--text)',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', fontWeight: 600 }}>
                          <span>{opt.label}</span>
                          <span>{opt.voterIds.length} ({pct}%)</span>
                        </div>
                        <div style={{ height: 6, borderRadius: 99, background: 'var(--border)', marginTop: 6, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${pct}%`, background: 'var(--accent)' }} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={createPoll} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label htmlFor="new-poll-q" className="visually-hidden">New poll question</label>
          <input id="new-poll-q" className="input" style={{ flex: 1, minWidth: 220 }} value={newPollQ} onChange={(e) => setNewPollQ(e.target.value)} placeholder="Launch a new formative check question..." />
          <label htmlFor="new-poll-opts" className="visually-hidden">Comma-separated poll options</label>
          <input id="new-poll-opts" className="input" style={{ flex: 1, minWidth: 220 }} value={newPollOpts} onChange={(e) => setNewPollOpts(e.target.value)} placeholder="Option A, Option B, Option C" />
          <button type="submit" className="btn btn-primary">
            <Plus size={14} aria-hidden="true" /> Launch Poll
          </button>
        </form>
      </section>

      {/* Breakout Sub-Pads */}
      <section className="card" style={{ padding: 'var(--space-4)' }}>
        <h2 style={{ margin: '0 0 10px', fontSize: '1.05rem' }}>
          <Users size={17} aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: 6, color: 'var(--accent)' }} />
          Breakout Room Sub-Pads (Auto-Merge to Main Pad)
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12, marginBottom: 14 }}>
          {room.breakouts.map((br) => (
            <div key={br.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, background: 'var(--surface-2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <strong>{br.name}</strong>
                {br.merged ? <span className="badge badge-green">Merged</span> : <span className="badge">Active</span>}
              </div>
              <p style={{ margin: '0 0 8px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>{br.topic}</p>
              <label htmlFor={`br-notes-${br.id}`} className="visually-hidden">Summary notes for {br.name}</label>
              <textarea
                id={`br-notes-${br.id}`}
                className="textarea"
                value={br.summaryNotes}
                onChange={(e) =>
                  onUpdateRoom((prev) => ({
                    ...prev,
                    breakouts: prev.breakouts.map((b) =>
                      b.id === br.id ? { ...b, summaryNotes: e.target.value } : b
                    ),
                  }))
                }
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{br.participants.join(', ')}</span>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => mergeBreakoutToPad(br.id)}>
                  <GitMerge size={13} aria-hidden="true" /> Merge to Pad
                </button>
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={addBreakout} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label htmlFor="br-name-in" className="visually-hidden">Breakout room name</label>
          <input id="br-name-in" className="input" style={{ maxWidth: 220 }} value={newBreakoutName} onChange={(e) => setNewBreakoutName(e.target.value)} placeholder="Room 3 — CloudOps" />
          <label htmlFor="br-topic-in" className="visually-hidden">Breakout room topic</label>
          <input id="br-topic-in" className="input" style={{ flex: 1, minWidth: 200 }} value={newBreakoutTopic} onChange={(e) => setNewBreakoutTopic(e.target.value)} placeholder="Group discussion prompt..." />
          <button type="submit" className="btn">
            <Plus size={14} aria-hidden="true" /> Spawn Breakout
          </button>
        </form>
      </section>

      {/* Spaced-Repetition Study Flashcards with TTS */}
      <section className="card" style={{ padding: 'var(--space-4)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
            <BookOpen size={17} aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: 6, color: 'var(--accent)' }} />
            Spaced-Repetition Flashcards ({room.flashcards.length}) — Synced to Mobile
          </h2>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => onTriggerAssistant('pad-to-flashcards')}>
            <Sparkles size={14} aria-hidden="true" /> Generate from Pad
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
          {room.flashcards.map((card) => {
            const flipped = flippedCardId === card.id;
            return (
              <div
                key={card.id}
                style={{
                  padding: 14,
                  borderRadius: 12,
                  border: '1px solid var(--border-strong)',
                  background: flipped ? 'var(--accent-soft)' : 'var(--surface-2)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: 138,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span className="badge badge-accent">{flipped ? 'Answer' : 'Question'}</span>
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    <span className="badge">{card.tag}</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ minHeight: 24, padding: '2px 5px' }}
                      onClick={() => speakText(flipped ? card.back : card.front, { rate: speechRate })}
                      aria-label="Read flashcard aloud"
                    >
                      <Volume2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <p style={{ margin: '10px 0', fontWeight: flipped ? 500 : 700, fontSize: '0.88rem' }}>
                  {flipped ? card.back : card.front}
                </p>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setFlippedCardId(flipped ? null : card.id)}
                >
                  {flipped ? 'Show Question' : 'Flip for Answer'}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
