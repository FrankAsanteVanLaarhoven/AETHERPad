import type { AssistantRequest, AssistantResponse } from './types.js';

/**
 * Deterministic, zero-dependency local workshop & engineering assistant.
 * Guarantees every analysis and tutoring workflow works offline or in air-gapped rooms.
 */
export function runLocalAssistant(req: AssistantRequest): AssistantResponse {
  const now = new Date().toISOString();

  if (req.action === 'synthesize-cohort') {
    const responses = req.context?.exerciseResponses ?? [];
    if (responses.length === 0) {
      return {
        provider: 'local',
        mode: 'local-offline',
        summary: 'No cohort responses submitted yet. Invite learners to post in the Exercise Grid, then click Synthesize.',
        bullets: ['Tip: Start a 3-minute timer in the Tutor Cockpit to encourage rapid parallel contributions.'],
        generatedAt: now,
      };
    }

    const buckets: Record<string, string[]> = {
      'Memory, Copying & Mutation': [],
      'SQL Aggregation & Schema': [],
      'Syntax, Typos & Quotes': [],
      'Types & Parsing': [],
      'Auth, Networking & APIs': [],
      'DevOps, Containers & Git': [],
      'General Concepts': [],
    };

    for (const item of responses) {
      const lower = item.content.toLowerCase();
      if (/clone|copy|mutat|tensor|slice|memory|oom/.test(lower)) {
        buckets['Memory, Copying & Mutation'].push(`${item.authorName}: ${item.content}`);
      } else if (/sql|group by|cardinality|table|query|select/.test(lower)) {
        buckets['SQL Aggregation & Schema'].push(`${item.authorName}: ${item.content}`);
      } else if (/quote|typo|spell|syntax|nameerror|object not found/.test(lower)) {
        buckets['Syntax, Typos & Quotes'].push(`${item.authorName}: ${item.content}`);
      } else if (/type|string|date|format|cast|int/.test(lower)) {
        buckets['Types & Parsing'].push(`${item.authorName}: ${item.content}`);
      } else if (/404|403|401|auth|api|header|endpoint|http/.test(lower)) {
        buckets['Auth, Networking & APIs'].push(`${item.authorName}: ${item.content}`);
      } else if (/git|merge|docker|k8s|kubectl|terraform|pod|exit 137/.test(lower)) {
        buckets['DevOps, Containers & Git'].push(`${item.authorName}: ${item.content}`);
      } else {
        buckets['General Concepts'].push(`${item.authorName}: ${item.content}`);
      }
    }

    const activeThemes = Object.entries(buckets)
      .filter(([, list]) => list.length > 0)
      .sort((a, b) => b[1].length - a[1].length);

    const bullets = activeThemes.map(
      ([theme, list]) => `${theme} (${list.length} learner${list.length > 1 ? 's' : ''}): ${list[0].slice(0, 140)}${list[0].length > 140 ? '…' : ''}`
    );

    const canvasPayload = activeThemes.map(([theme, list], i) => ({
      type: 'sticky',
      x: 80 + (i % 3) * 260,
      y: 360 + Math.floor(i / 3) * 150,
      width: 235,
      height: 120,
      text: `${theme} (${list.length})\n${list.map((x) => '• ' + x.split(':')[0]).join(', ')}`,
      color: ['#fef08a', '#bbf7d0', '#bae6fd', '#fbcfe8'][i % 4],
      tag: 'Theme Cluster',
    }));

    return {
      provider: 'local',
      mode: 'local-offline',
      summary: `Synthesized ${responses.length} cohort submissions into ${activeThemes.length} core theme(s). Top cluster: ${activeThemes[0]?.[0] ?? 'General'}.`,
      bullets: [
        ...bullets,
        'Suggested Instructor Debrief: Demonstrate one live example in the Code & Data Lab and check learner pacing flags.',
      ],
      suggestedActions: [
        { type: 'canvas', label: 'Send Clusters to Blackboard', payload: canvasPayload },
      ],
      generatedAt: now,
    };
  }

  if (req.action === 'socratic-debug') {
    const raw = `${req.prompt}\n${req.context?.code ?? ''}\n${req.context?.errorOutput ?? ''}`.toLowerCase();
    const hints: string[] = [];

    if (/nameerror|not defined|object not found/.test(raw)) {
      hints.push('Hint 1: Check the exact spelling and capitalization of the variable on the last line of the traceback.');
      hints.push('Hint 2: Confirm the cell defining that variable was executed in the current session.');
    }
    if (/group by|aggregate|cardinality/.test(raw)) {
      hints.push('SQL Hint: Every non-aggregated column in `SELECT` must either appear in `GROUP BY` or be wrapped in an aggregate function like `COUNT()`, `AVG()`, or `MAX()`.');
    }
    if (/typeerror|str.*int|cannot concatenate|unsupported operand/.test(raw)) {
      hints.push('Type Hint: Inspect the variable type in the Variable Explorer — user input or CSV values often arrive as `str` and need `int()` or `float()`.');
    }
    if (/clone|copy|inplace|view|mutat/.test(raw)) {
      hints.push('Memory Hint: Slices and views share underlying buffers. Call `.copy()` or `.clone()` before mutating.');
    }
    if (/403|401|404|unauthorized|not found/.test(raw)) {
      hints.push('API Hint: 401/403 indicates missing/expired credentials or role permissions; 404 means the route path or resource ID does not match the server.');
    }
    if (/oom|137|crashloop|kubectl|pod/.test(raw)) {
      hints.push('CloudOps Hint: Check `kubectl describe pod` and container memory limits; Exit Code 137 is typically an OOMKill.');
    }
    if (hints.length === 0) {
      hints.push('Step 1: Read the bottom line of the error message first — it names the exception type and exact failure.');
      hints.push('Step 2: Check the line number immediately above it and inspect live values in the Variable Explorer.');
      hints.push('Step 3: Reduce the problem to a 3-line minimal reproducible cell and test one assumption at a time.');
    }

    return {
      provider: 'local',
      mode: 'local-offline',
      summary: 'Guided Socratic Debugging Steps (read aloud with TTS if needed):',
      bullets: hints,
      generatedAt: now,
    };
  }

  if (req.action === 'pad-to-flashcards') {
    const lines = req.context?.padLines ?? [];
    const cards = lines
      .filter((l) => l.trim().length > 24 && !l.startsWith('http'))
      .slice(0, 6)
      .map((line, idx) => {
        const splitIdx = line.indexOf(':');
        if (splitIdx > 6 && splitIdx < 70) {
          return {
            id: `fc-gen-${Date.now()}-${idx}`,
            front: `Explain: ${line.slice(0, splitIdx).replace(/^[\d.\-*•\s]+/, '')}?`,
            back: line.slice(splitIdx + 1).trim(),
            tag: 'Pad Study Card',
            sourceLine: idx + 1,
          };
        }
        return {
          id: `fc-gen-${Date.now()}-${idx}`,
          front: `Key takeaway from line #${idx + 1}: What is the core principle?`,
          back: line.trim(),
          tag: 'Workshop Review',
          sourceLine: idx + 1,
        };
      });

    return {
      provider: 'local',
      mode: 'local-offline',
      summary: `Generated ${cards.length} study flashcard(s) from the collaborative pad for mobile review and read-aloud study.`,
      bullets: cards.map((c) => `Q: ${c.front}`),
      suggestedActions: [
        { type: 'flashcards', label: `Add ${cards.length} Flashcards to Study Deck`, payload: cards },
      ],
      generatedAt: now,
    };
  }

  if (req.action === 'pad-to-kanban') {
    const lines = req.context?.padLines ?? [];
    const todos = lines
      .map((text, idx) => ({ text, line: idx + 1 }))
      .filter((item) => /\b(todo|action|fix|next|add|verify|build|test)\b/i.test(item.text))
      .slice(0, 6);

    const cards = (todos.length > 0 ? todos : lines.slice(0, 3).map((text, idx) => ({ text, line: idx + 1 }))).map(
      (item, idx) => {
        const mention = item.text.match(/@([A-Za-z0-9_.-]+)/)?.[1] ?? 'Unassigned';
        return {
          id: `kb-gen-${Date.now()}-${idx}`,
          column: 'backlog',
          title: item.text.replace(/^todo:\s*/i, '').slice(0, 72),
          description: `Extracted from Pad line #L${item.line}: ${item.text}`,
          assignee: mention,
          priority: /p0|urgent|critical|oom|fix/i.test(item.text) ? 'p0' : 'p1',
          tags: ['pad-sync', 'action-item'],
          points: 2,
          sourceLine: item.line,
        };
      }
    );

    return {
      provider: 'local',
      mode: 'local-offline',
      summary: `Extracted ${cards.length} actionable task card(s) from the Pad into Sprint Backlog format.`,
      bullets: cards.map((c) => `[${c.priority.toUpperCase()}] ${c.title} (${c.assignee})`),
      suggestedActions: [
        { type: 'kanban', label: `Push ${cards.length} Cards to PM Board`, payload: cards },
      ],
      generatedAt: now,
    };
  }

  if (req.action === 'pad-to-canvas') {
    const lines = (req.context?.padLines ?? []).filter((l) => l.trim().length > 12).slice(0, 6);
    const nodes = lines.map((line, i) => ({
      type: 'sticky',
      x: 90 + (i % 3) * 255,
      y: 350 + Math.floor(i / 3) * 145,
      width: 230,
      height: 115,
      text: line.slice(0, 140),
      color: ['#fef08a', '#bae6fd', '#bbf7d0', '#ede9fe'][i % 4],
      tag: `Pad #L${i + 1}`,
    }));
    return {
      provider: 'local',
      mode: 'local-offline',
      summary: `Prepared ${nodes.length} spatial sticky notes for the Blackboard.`,
      bullets: nodes.map((n) => `${n.tag}: ${n.text.slice(0, 80)}`),
      suggestedActions: [
        { type: 'canvas', label: `Place ${nodes.length} Stickies on Blackboard`, payload: nodes },
      ],
      generatedAt: now,
    };
  }

  if (req.action === 'devops-lint') {
    const code = req.context?.code ?? req.prompt;
    const findings: string[] = [];
    if (/FROM\s+[^\s]+:latest/i.test(code)) {
      findings.push('WARNING (Dockerfile): Avoid `:latest` base tags — pin an explicit version or SHA256 digest.');
    }
    if (/FROM\s+/i.test(code) && !/USER\s+/i.test(code)) {
      findings.push('SECURITY (Dockerfile): No `USER` instruction found — container will execute as `root`.');
    }
    if (/kind:\s*Deployment/i.test(code) && !/limits:/i.test(code)) {
      findings.push('RELIABILITY (Kubernetes): Missing `resources.limits` — pods can starve nodes or trigger OOMKills.');
    }
    if (/kind:\s*Deployment/i.test(code) && !/readinessProbe:/i.test(code)) {
      findings.push('AVAILABILITY (Kubernetes): Add a `readinessProbe` so traffic routes only to healthy containers.');
    }
    if (/resource\s+"[^"]+"/i.test(code) && !/required_version/i.test(code)) {
      findings.push('GOVERNANCE (Terraform): Pin `required_version` inside a `terraform {}` block.');
    }
    if (/(api_key|secret|password)\s*[:=]\s*["'][^"']+["']/i.test(code)) {
      findings.push('CRITICAL (Secrets): Possible hardcoded secret detected — move credentials to a runtime vault.');
    }
    if (findings.length === 0) {
      findings.push('PASS: No Dockerfile, Kubernetes, Terraform, or secret-hygiene anti-patterns detected.');
      findings.push('Best Practice: Run `terraform plan` and container vulnerability scans in CI before promotion.');
    }
    return {
      provider: 'local',
      mode: 'local-offline',
      summary: `DevOps & CloudOps static review completed (${findings.length} note${findings.length === 1 ? '' : 's'}).`,
      bullets: findings,
      generatedAt: now,
    };
  }

  return {
    provider: 'local',
    mode: 'local-offline',
    summary: `Local Workshop Assistant processed your input ("${req.prompt.slice(0, 90)}"). You can connect a custom endpoint or local Ollama in Assistant Settings for open-ended generation.`,
    bullets: [
      'Use "Cluster Cohort" to group learner exercise submissions into instructor debrief themes.',
      'Use "Socratic Debug" on any Python, SQL, or DevOps traceback for guided hints.',
      'Enable Voice Speech-to-Speech (STT + TTS) for hands-free conversational learning.',
    ],
    generatedAt: now,
  };
}
