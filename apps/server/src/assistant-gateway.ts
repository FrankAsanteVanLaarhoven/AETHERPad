import { runLocalAssistant, type AssistantRequest, type AssistantResponse } from '@elearningpad/shared';

function buildSystemPrompt(action: AssistantRequest['action']): string {
  switch (action) {
    case 'socratic-debug':
      return 'You are a Socratic programming and CloudOps tutor. Give concise step-by-step hints that help the learner reason through the error. Return short bullet points.';
    case 'synthesize-cohort':
      return 'You are an instructional workshop facilitator. Cluster the learner responses into 3-5 themes, highlight misconceptions, and suggest one live instructor debrief demonstration.';
    case 'devops-lint':
      return 'You are a senior SRE and CloudOps reviewer. Review the Dockerfile, Kubernetes YAML, or Terraform code for security, reliability, and reproducibility issues.';
    case 'pad-to-flashcards':
      return 'Convert the collaborative workshop notes into crisp Q&A flashcards for mobile spaced-repetition learning.';
    case 'pad-to-kanban':
      return 'Extract concrete, assignable sprint tasks from the collaborative notes.';
    default:
      return 'You are the E-learningPad interactive learning, R&D, and engineering assistant. Be concise, accurate, and actionable.';
  }
}

export async function handleAssistantRequest(
  req: AssistantRequest,
  localOnlyRoom: boolean
): Promise<AssistantResponse> {
  if (localOnlyRoom || req.provider === 'local') {
    return runLocalAssistant(req);
  }

  const now = new Date().toISOString();
  const sysPrompt = buildSystemPrompt(req.action);
  const userContent = `${req.prompt}\n\nContext:\n${JSON.stringify(req.context ?? {}, null, 2).slice(0, 6000)}`;

  try {
    if (req.provider === 'cloud-openai-compat') {
      const apiKey = req.apiKey || process.env.MODEL_API_KEY;
      const endpoint = (req.endpointUrl || process.env.MODEL_ENDPOINT_URL || '').trim();
      if (!apiKey || !endpoint) return runLocalAssistant(req);

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: req.model || process.env.MODEL_NAME || 'default',
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: userContent },
          ],
        }),
      });
      if (!resp.ok) throw new Error(`Model API ${resp.status}`);
      const json = (await resp.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return formatLiveResponse('cloud-openai-compat', json.choices?.[0]?.message?.content ?? '', now, req);
    }

    if (req.provider === 'ollama') {
      const baseUrl = (req.ollamaUrl || process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
      const resp = await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: req.model || 'llama3.2',
          prompt: `${sysPrompt}\n\n${userContent}`,
          stream: false,
        }),
      });
      if (!resp.ok) throw new Error(`Ollama ${resp.status}`);
      const json = (await resp.json()) as { response?: string };
      return formatLiveResponse('ollama', json.response ?? '', now, req);
    }
  } catch {
    const fallback = runLocalAssistant(req);
    return {
      ...fallback,
      summary: `${fallback.summary} (External endpoint unreachable — served via Local Offline Engine.)`,
    };
  }

  return runLocalAssistant(req);
}

function formatLiveResponse(
  provider: AssistantResponse['provider'],
  rawText: string,
  generatedAt: string,
  req: AssistantRequest
): AssistantResponse {
  const lines = rawText
    .split('\n')
    .map((l) => l.replace(/^[-*•\s]+/, '').trim())
    .filter(Boolean);
  const localDerived = runLocalAssistant(req);
  return {
    provider,
    mode: 'live',
    summary: lines[0] || localDerived.summary,
    bullets: lines.slice(1, 8).length > 0 ? lines.slice(1, 8) : localDerived.bullets,
    suggestedActions: localDerived.suggestedActions,
    generatedAt,
  };
}
