import { useState } from 'react';
import { Bot, CheckCircle2, Lock, Send, ShieldCheck, Sparkles, Volume2 } from 'lucide-react';
import {
  runLocalAssistant,
  type AssistantActionType,
  type AssistantProviderId,
  type AssistantResponse,
  type RoomState,
} from '@elearningpad/shared';
import type { ElearningPadClient } from '@elearningpad/sdk';
import { speakText } from '../../lib/speech-engine';

interface AssistantPanelProps {
  room: RoomState;
  client: ElearningPadClient;
  latestResponse: AssistantResponse | null;
  speechToSpeech: boolean;
  speechRate: number;
  onResponse: (res: AssistantResponse) => void;
  onUpdateRoom: (updater: (prev: RoomState) => RoomState) => void;
  onAnnounce: (msg: string) => void;
}

export function AssistantPanel({
  room,
  client,
  latestResponse,
  speechToSpeech,
  speechRate,
  onResponse,
  onUpdateRoom,
  onAnnounce,
}: AssistantPanelProps) {
  const [provider, setProvider] = useState<AssistantProviderId>('local');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);

  const deliverResponse = (res: AssistantResponse, action: string) => {
    onResponse(res);
    onAnnounce(`Workshop Assistant finished ${action}.`);
    if (speechToSpeech) {
      speakText(`${res.summary} ${res.bullets.slice(0, 2).join('. ')}`, { rate: speechRate });
    }
  };

  const executeAssistant = async (action: AssistantActionType, customPrompt?: string) => {
    setLoading(true);
    const req = {
      provider: room.localOnlyAssistant ? ('local' as const) : provider,
      action,
      prompt: customPrompt ?? (prompt.trim() || `Run ${action} for ${room.title}`),
      endpointUrl: endpointUrl.trim() || undefined,
      apiKey: apiKey.trim() || undefined,
      roomSlug: room.slug,
      context: {
        roomTitle: room.title,
        padLines: room.lines.map((l) => l.text),
        exerciseResponses: room.exercises.flatMap((e) =>
          e.responses.map((r) => ({ authorName: r.authorName, content: r.content }))
        ),
        code: room.sandboxFiles.map((f) => `# ${f.path}\n${f.content}`).join('\n\n').slice(0, 2500),
      },
    };

    try {
      const res = await client.runAssistant(req);
      deliverResponse(res, action);
    } catch {
      deliverResponse(runLocalAssistant(req), action);
    } finally {
      setLoading(false);
    }
  };

  const applySuggestedAction = (action: NonNullable<AssistantResponse['suggestedActions']>[number]) => {
    if (action.type === 'flashcards' && Array.isArray(action.payload)) {
      onUpdateRoom((prev) => ({
        ...prev,
        flashcards: [...(action.payload as RoomState['flashcards']), ...prev.flashcards],
      }));
      onAnnounce('Added generated flashcards to Study Deck.');
    } else if (action.type === 'kanban' && Array.isArray(action.payload)) {
      onUpdateRoom((prev) => ({
        ...prev,
        kanbanCards: [...(action.payload as RoomState['kanbanCards']), ...prev.kanbanCards],
      }));
      onAnnounce('Pushed extracted tasks to PM Board.');
    } else if (action.type === 'canvas' && Array.isArray(action.payload)) {
      const incoming = (action.payload as Array<Record<string, unknown>>).map((n, i) => ({
        id: `cn-gen-${Date.now()}-${i}`,
        type: 'sticky' as const,
        x: Number(n.x ?? 100 + i * 240),
        y: Number(n.y ?? 360),
        width: Number(n.width ?? 230),
        height: Number(n.height ?? 115),
        text: String(n.text ?? ''),
        color: String(n.color ?? '#fef08a'),
        authorName: 'Workshop Assistant',
        votes: 0,
        tag: String(n.tag ?? 'Cluster'),
      }));
      onUpdateRoom((prev) => ({ ...prev, canvasNodes: [...prev.canvasNodes, ...incoming] }));
      onAnnounce(`Added ${incoming.length} sticky notes to Blackboard.`);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: '0.9rem' }}>
          <Bot size={15} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6, color: 'var(--accent)' }} />
          Interactive Study Assistant
        </strong>
        <button
          type="button"
          className={`btn btn-sm ${room.localOnlyAssistant ? 'btn-primary' : ''}`}
          aria-pressed={room.localOnlyAssistant}
          onClick={() => onUpdateRoom((prev) => ({ ...prev, localOnlyAssistant: !prev.localOnlyAssistant }))}
          title="Keep all prompts local without external requests"
        >
          {room.localOnlyAssistant ? <Lock size={12} aria-hidden="true" /> : <ShieldCheck size={12} aria-hidden="true" />}
          {room.localOnlyAssistant ? 'Local-Only' : 'Hybrid'}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 6 }}>
        <label htmlFor="assistant-provider-select" className="visually-hidden">Assistant Engine</label>
        <select
          id="assistant-provider-select"
          className="select"
          disabled={room.localOnlyAssistant}
          value={room.localOnlyAssistant ? 'local' : provider}
          onChange={(e) => setProvider(e.target.value as AssistantProviderId)}
        >
          <option value="local">Built-in Offline Engine (Zero Key)</option>
          <option value="ollama">Local Ollama Server (127.0.0.1:11434)</option>
          <option value="cloud-openai-compat">Custom OpenAI-Compatible Endpoint (BYOK)</option>
        </select>

        {!room.localOnlyAssistant && provider === 'cloud-openai-compat' && (
          <>
            <label htmlFor="custom-endpoint" className="visually-hidden">Custom model endpoint URL</label>
            <input
              id="custom-endpoint"
              className="input"
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              placeholder="https://your-endpoint/v1/chat/completions"
            />
            <label htmlFor="custom-api-key" className="visually-hidden">Session API key</label>
            <input
              id="custom-api-key"
              type="password"
              className="input"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Optional API key (session only)"
              autoComplete="off"
            />
          </>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <button type="button" className="btn btn-sm" disabled={loading} onClick={() => void executeAssistant('synthesize-cohort')}>
          <Sparkles size={12} aria-hidden="true" /> Cluster Cohort
        </button>
        <button type="button" className="btn btn-sm" disabled={loading} onClick={() => void executeAssistant('socratic-debug', 'Explain silent array copy mutation and SQL GROUP BY errors')}>
          Socratic Debug
        </button>
        <button type="button" className="btn btn-sm" disabled={loading} onClick={() => void executeAssistant('pad-to-flashcards')}>
          → Flashcards
        </button>
        <button type="button" className="btn btn-sm" disabled={loading} onClick={() => void executeAssistant('pad-to-kanban')}>
          → PM Board
        </button>
        <button type="button" className="btn btn-sm" disabled={loading} onClick={() => void executeAssistant('devops-lint')}>
          DevOps Lint
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (prompt.trim()) void executeAssistant('ask', prompt.trim());
        }}
        style={{ display: 'flex', gap: 6 }}
      >
        <label htmlFor="assistant-prompt-input" className="visually-hidden">Ask Socratic tutor</label>
        <input
          id="assistant-prompt-input"
          className="input"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask tutor or paste traceback..."
        />
        <button type="submit" className="btn btn-primary btn-sm" disabled={loading} aria-label="Send prompt">
          <Send size={13} aria-hidden="true" />
        </button>
      </form>

      {loading && <progress aria-label="Running study assistant" style={{ width: '100%' }} />}

      {latestResponse && (
        <div style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, padding: 10, fontSize: '0.82rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span className="badge badge-accent">{latestResponse.mode}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ minHeight: 24, padding: '2px 6px' }}
              onClick={() => speakText(`${latestResponse.summary}. ${latestResponse.bullets.join('. ')}`, { rate: speechRate })}
              aria-label="Read reply aloud"
            >
              <Volume2 size={13} aria-hidden="true" /> Speak
            </button>
          </div>
          <p style={{ margin: '0 0 8px', fontWeight: 600 }}>{latestResponse.summary}</p>
          <ul style={{ margin: 0, paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {latestResponse.bullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
          {latestResponse.suggestedActions && latestResponse.suggestedActions.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
              {latestResponse.suggestedActions.map((act, idx) => (
                <button key={idx} type="button" className="btn btn-sm btn-primary" onClick={() => applySuggestedAction(act)}>
                  <CheckCircle2 size={13} aria-hidden="true" /> {act.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
