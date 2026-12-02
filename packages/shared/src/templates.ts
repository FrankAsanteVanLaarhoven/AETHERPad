import type { RoomState, RoomTemplateId } from './types.js';
import { generateAvatarDataUri } from './avatars.js';

export interface TemplateSummary {
  id: RoomTemplateId;
  name: string;
  tagline: string;
  audience: string;
  defaultSlug: string;
  highlights: string[];
}

export const ROOM_TEMPLATES: TemplateSummary[] = [
  {
    id: 'workshop-studio',
    name: 'Interactive Instructor & Coding Workshop',
    tagline: 'Real-time collaborative notes with structured sign-in, collision-free cohort exercises, tutor reviewers, freehand blackboard, Python/SQL lab, and voice accessibility.',
    audience: 'Educators, Universities, Bootcamps, Learning Cohorts',
    defaultSlug: 'cohort-lab-01',
    highlights: ['Author-color lines & #L deep links', 'Tutor Reviewers & pacing status', '4-Pane Python + SQL + Notebook Lab', 'Blackboard drawing & Voice STT/TTS'],
  },
  {
    id: 'rd-experiment-lab',
    name: 'R&D & Applied Computing Lab',
    tagline: 'Combine structured literature notes, live Python/SQL variable inspection, spatial hypothesis diagrams, and local-only offline tooling.',
    audience: 'R&D Teams, Data Scientists, Research Engineers',
    defaultSlug: 'rd-lab-01',
    highlights: ['Live Variable Explorer & Tables', 'Air-gapped Local-Only privacy lock', 'Freehand blackboard & diagrams', 'Experiment tracker board'],
  },
  {
    id: 'devops-cloudops-warroom',
    name: 'DevOps & CloudOps Operations Room',
    tagline: 'Collaborative runbook pad, live WebRTC voice & PiP screen broadcast, simulated Kubernetes/Terraform/Docker sandbox shell, and postmortem board.',
    audience: 'SRE, DevOps, Platform & CloudOps Teams',
    defaultSlug: 'cloudops-drill-01',
    highlights: ['Interactive DevOps CLI sandbox', 'Dockerfile/K8s/Terraform validator', 'Movable PiP & WebRTC live broadcast', 'Action-item extraction'],
  },
  {
    id: 'product-agile-retro',
    name: 'Product & Agile Team Studio',
    tagline: 'Spatial blackboard & sticky notes with dot-voting, sprint board synced to meeting notes, timed breakouts, and instant mobile QR join.',
    audience: 'Product Owners, Designers, Agile & Cross-Functional Teams',
    defaultSlug: 'team-sprint-01',
    highlights: ['Freehand blackboard + dot voting', 'Synced Sprint Kanban board', 'Timed group activities & breakouts', 'Instant mobile QR join'],
  },
];

export function createRoomFromTemplate(
  slug: string,
  template: RoomTemplateId,
  customTitle?: string
): RoomState {
  const now = new Date().toISOString();

  const baseParticipants = [
    {
      id: 'p-host',
      name: 'Dr. Elena Vance',
      pronouns: 'she/her',
      institution: 'Open Research Lab',
      handle: '@elena.v',
      role: 'host' as const,
      color: '#7c3aed',
      avatarUrl: generateAvatarDataUri('Dr. Elena Vance', '#7c3aed', 5),
      sticky: 'green' as const,
      online: true,
      activeMode: 'pad' as const,
      cursorLine: 1,
      joinedAt: now,
    },
    {
      id: 'p-reviewer',
      name: 'Marcus Chen',
      pronouns: 'he/him',
      institution: 'Data Science Institute',
      handle: '@mchen',
      role: 'tutor-reviewer' as const,
      color: '#0284c7',
      avatarUrl: generateAvatarDataUri('Marcus Chen', '#0284c7', 2),
      sticky: 'green' as const,
      online: true,
      activeMode: 'tutor' as const,
      cursorLine: 6,
      joinedAt: now,
    },
    {
      id: 'p-l1',
      name: 'Amara Okafor',
      pronouns: 'she/her',
      institution: 'Northern Tech University',
      handle: '@amara_o',
      role: 'collaborator' as const,
      color: '#059669',
      avatarUrl: generateAvatarDataUri('Amara Okafor', '#059669', 3),
      sticky: 'yellow' as const,
      stickyNote: 'Checking SQL GROUP BY aggregation error',
      online: true,
      activeMode: 'pad' as const,
      cursorLine: 11,
      joinedAt: now,
    },
    {
      id: 'p-l2',
      name: 'Soren Lindqvist',
      pronouns: 'he/they',
      institution: 'Nordic Computing Hub',
      handle: '@soren.l',
      role: 'collaborator' as const,
      color: '#d97706',
      avatarUrl: generateAvatarDataUri('Soren Lindqvist', '#d97706', 4),
      sticky: 'red' as const,
      stickyNote: 'Need tutor review on array view vs copy mutation',
      online: true,
      activeMode: 'ide' as const,
      cursorLine: 12,
      joinedAt: now,
    },
  ];

  if (template === 'devops-cloudops-warroom') {
    const lines = [
      { id: 'l1', lineNumber: 1, text: customTitle || 'CloudOps & Kubernetes Incident Readiness Lab', kind: 'h1' as const, authorId: 'p-host', authorName: 'Dr. Elena Vance', authorColor: '#7c3aed', updatedAt: now },
      { id: 'l2', lineNumber: 2, text: 'Mission: Triage CrashLoopBackOff on checkout-api, inspect Terraform state drift, and document blameless action items.', kind: 'callout' as const, authorId: 'p-host', authorName: 'Dr. Elena Vance', authorColor: '#7c3aed', updatedAt: now },
      { id: 'l3', lineNumber: 3, text: 'Runbook Verification Checklist', kind: 'h2' as const, authorId: 'p-reviewer', authorName: 'Marcus Chen', authorColor: '#0284c7', updatedAt: now },
      { id: 'l4', lineNumber: 4, text: 'Run `kubectl get pods -n prod` in the built-in DevOps Terminal to identify failing replicas.', kind: 'bullet' as const, authorId: 'p-reviewer', authorName: 'Marcus Chen', authorColor: '#0284c7', updatedAt: now },
      { id: 'l5', lineNumber: 5, text: 'Run `terraform plan` and validate `infra.tf` using the built-in CloudOps Validator.', kind: 'bullet' as const, authorId: 'p-l1', authorName: 'Amara Okafor', authorColor: '#059669', updatedAt: now },
      { id: 'l6', lineNumber: 6, text: 'TODO: @Marcus add readinessProbe & resource limits to deployment.yaml before re-deploying.', kind: 'bullet' as const, authorId: 'p-l2', authorName: 'Soren Lindqvist', authorColor: '#d97706', updatedAt: now },
    ];
    return {
      slug,
      title: customTitle || 'CloudOps & Kubernetes Operations Room',
      subtitle: 'Live runbook, WebRTC voice & PiP broadcast, simulated K8s/Docker/Terraform terminal & postmortem tracker',
      template,
      localOnlyAssistant: true,
      license: 'Internal SRE / CC-BY-4.0',
      createdAt: now,
      updatedAt: now,
      participants: baseParticipants,
      lines,
      attendance: [
        { id: 'att-1', name: 'Dr. Elena Vance', pronouns: 'she/her', institution: 'Platform SRE', role: 'Incident Commander', contact: 'elena@example.org', color: '#7c3aed', checkedInAt: now },
        { id: 'att-2', name: 'Marcus Chen', pronouns: 'he/him', institution: 'Cloud Infrastructure', role: 'Tutor Reviewer / K8s Lead', contact: 'marcus@example.org', color: '#0284c7', checkedInAt: now },
      ],
      exercises: [
        {
          id: 'ex-ops-1',
          title: 'Root Cause Hypotheses (Timeboxed 5m)',
          instructions: 'Post your diagnostic command output and suspected cause without overwriting teammates.',
          lineRef: 4,
          anonymous: false,
          revealed: true,
          responses: [
            { id: 'er-1', authorId: 'p-reviewer', authorName: 'Marcus Chen', authorColor: '#0284c7', promptId: 'ex-ops-1', content: 'checkout-api-7f9b exited with OOMKilled (Exit Code 137) after cache warm-up spike.', category: 'Kubernetes', votes: 4, createdAt: now, reviewStatus: 'approved', reviewNote: 'Verified via pod describe.', reviewedBy: 'Dr. Elena Vance', reviewedAt: now },
            { id: 'er-2', authorId: 'p-l1', authorName: 'Amara Okafor', authorColor: '#059669', promptId: 'ex-ops-1', content: 'Dockerfile uses unpinned `:latest` tag and runs as root user.', category: 'Container Security', votes: 3, createdAt: now, reviewStatus: 'pending' },
          ],
        },
      ],
      tutorReviews: [
        {
          id: 'tr-ops-1',
          targetType: 'exercise',
          targetLabel: 'OOMKilled Exit 137 Hypothesis',
          status: 'approved',
          rubricScore: 'Meets SRE Standard',
          feedback: 'Accurate root-cause isolation. Next step: validate memory limits in k8s-deployment.yaml.',
          reviewerName: 'Dr. Elena Vance',
          createdAt: now,
        },
      ],
      polls: [
        {
          id: 'poll-ops',
          question: 'Which mitigation should we execute first?',
          active: true,
          multiSelect: false,
          options: [
            { id: 'opt-1', label: 'Raise memory limit to 512Mi & roll out canary', voterIds: ['p-host', 'p-reviewer'] },
            { id: 'opt-2', label: 'Roll back deployment to rev 41 immediately', voterIds: ['p-l1'] },
            { id: 'opt-3', label: 'Enable horizontal pod autoscaler first', voterIds: [] },
          ],
          createdAt: now,
        },
      ],
      blackboardSurface: 'blackboard',
      drawingStrokes: [],
      canvasNodes: [
        { id: 'cn-1', type: 'cloud', x: 80, y: 90, width: 190, height: 95, text: 'Ingress Gateway\nTLS 1.3 + Rate Limit', color: '#dbeafe', authorName: 'Marcus Chen', votes: 2, tag: 'Edge' },
        { id: 'cn-2', type: 'cloud', x: 350, y: 90, width: 210, height: 95, text: 'checkout-api (K8s)\nOOMKilled @ 256Mi', color: '#fee2e2', authorName: 'Dr. Elena Vance', votes: 5, tag: 'Incident' },
        { id: 'cn-3', type: 'cloud', x: 640, y: 90, width: 190, height: 95, text: 'Primary PostgreSQL\nRead Replicas OK', color: '#dcfce7', authorName: 'Amara Okafor', votes: 1, tag: 'Data' },
        { id: 'cn-4', type: 'sticky', x: 350, y: 240, width: 210, height: 110, text: 'Fix: Add memory request/limit + readiness probe + Prometheus alert', color: '#fef08a', authorName: 'Soren Lindqvist', votes: 4, tag: 'Action' },
      ],
      canvasEdges: [
        { id: 'ce-1', from: 'cn-1', to: 'cn-2', label: 'HTTPS' },
        { id: 'ce-2', from: 'cn-2', to: 'cn-3', label: 'Pool' },
        { id: 'ce-3', from: 'cn-4', to: 'cn-2', label: 'Mitigates' },
      ],
      notebookCells: defaultNotebookCells(),
      sandboxFiles: defaultSandboxFiles(now),
      kanbanCards: [
        { id: 'kb-1', column: 'in-progress', title: 'Patch checkout-api memory limits', description: 'Increase container limit from 256Mi to 512Mi and add OOM alert rule.', assignee: 'Marcus Chen', priority: 'p0', tags: ['k8s', 'incident'], points: 3, sourceLine: 6 },
        { id: 'kb-2', column: 'backlog', title: 'Harden Dockerfile with non-root user', description: 'Pin base image digest and add `USER appuser`.', assignee: 'Amara Okafor', priority: 'p1', tags: ['security', 'docker'], points: 2 },
        { id: 'kb-3', column: 'done', title: 'Capture live pod logs & heap metrics', description: 'Archived in incident timeline snapshot.', assignee: 'Dr. Elena Vance', priority: 'p0', tags: ['observability'], points: 1 },
      ],
      breakouts: [
        { id: 'br-1', name: 'Breakout A — K8s Runtime', topic: 'Inspect pod probes, HPA, and memory profile', participants: ['Marcus Chen', 'Soren Lindqvist'], summaryNotes: 'Confirmed 256Mi cap triggers exit 137 under burst traffic.', merged: false },
        { id: 'br-2', name: 'Breakout B — Terraform & IaC', topic: 'Audit state drift and VPC egress policies', participants: ['Amara Okafor'], summaryNotes: 'No VPC drift; recommend pinning provider versions.', merged: false },
      ],
      flashcards: [
        { id: 'fc-1', front: 'What does Kubernetes Exit Code 137 indicate?', back: 'SIGKILL (128 + 9), typically caused by the Linux OOMKiller terminating a container that exceeded its memory limit.', tag: 'Kubernetes', sourceLine: 4 },
        { id: 'fc-2', front: 'Why should production Dockerfiles avoid `:latest` tags?', back: 'Unpinned tags break reproducible builds and can silently pull breaking or vulnerable base layers.', tag: 'Docker', sourceLine: 5 },
      ],
      chat: [
        { id: 'ch-1', authorId: 'p-host', authorName: 'Dr. Elena Vance', authorColor: '#7c3aed', text: 'Operations room open — join the WebRTC voice huddle, open movable PiP screen broadcast, or run `kubectl get pods` in the Code Lab.', createdAt: now, channel: 'main' },
      ],
      revisions: [
        { id: 'rev-1', label: 'Initial Operations Brief', authorName: 'Dr. Elena Vance', starred: true, createdAt: now, lineCount: lines.length, lines },
      ],
      timer: { label: 'Triage Timebox', durationSec: 600, remainingSec: 600, running: false, updatedAt: now },
      presenterFocus: { active: false, presenterName: 'Dr. Elena Vance', mode: 'pad', lineNumber: 1 },
    };
  }

  const isWorkshop = template === 'workshop-studio';
  const title =
    customTitle ||
    (isWorkshop
      ? 'Interactive Instructor & Coding Workshop — Live Cohort'
      : template === 'rd-experiment-lab'
        ? 'R&D & Applied Computing Experiment Studio'
        : 'Product Discovery, Sprint Mapping & Team Retro');

  const subtitle = isWorkshop
    ? 'Real-time multi-author pad (#L6), structured attendance, tutor reviewers, freehand blackboard, Python/SQL/DevOps lab, voice STT/TTS & movable PiP recording.'
    : template === 'rd-experiment-lab'
      ? 'Collaborative research pad + live Variable Explorer + SQL workbench + freehand blackboard + local-only privacy mode'
      : 'Unified interactive blackboard, synced Sprint Kanban, collaborative agenda pad, live polls & mobile QR participation';

  const lines = [
    { id: 'l1', lineNumber: 1, text: title, kind: 'h1' as const, authorId: 'p-host', authorName: 'Dr. Elena Vance', authorColor: '#7c3aed', updatedAt: now },
    { id: 'l2', lineNumber: 2, text: 'This workspace synchronizes in real time over WebSocket + WebRTC, works offline as an installable PWA, and supports hands-free Voice Activation (STT/TTS).', kind: 'callout' as const, authorId: 'p-host', authorName: 'Dr. Elena Vance', authorColor: '#7c3aed', updatedAt: now },
    { id: 'l3', lineNumber: 3, text: 'Session Agenda & Learning Objectives', kind: 'h2' as const, authorId: 'p-host', authorName: 'Dr. Elena Vance', authorColor: '#7c3aed', updatedAt: now },
    { id: 'l4', lineNumber: 4, text: '1. Sign in below using the Structured Attendance Card (or scan the mobile QR code).', kind: 'bullet' as const, authorId: 'p-host', authorName: 'Dr. Elena Vance', authorColor: '#7c3aed', updatedAt: now },
    { id: 'l5', lineNumber: 5, text: '2. Use Green / Yellow / Red pacing flags or Voice Commands ("set sticky yellow") so instructors and Tutor Reviewers see progress live.', kind: 'bullet' as const, authorId: 'p-reviewer', authorName: 'Marcus Chen', authorColor: '#0284c7', updatedAt: now },
    { id: 'l6', lineNumber: 6, text: '3. Exercise (#L6): Share a tricky error message you have encountered in Python, R, SQL, Git, or APIs in the Cohort Exercise Grid below for Tutor Review.', kind: 'bullet' as const, authorId: 'p-reviewer', authorName: 'Marcus Chen', authorColor: '#0284c7', updatedAt: now },
    { id: 'l7', lineNumber: 7, text: '4. Open the built-in Code & Data Lab to reproduce the issue live in Python, SQL, or the DevOps shell, or sketch diagrams on the Blackboard.', kind: 'bullet' as const, authorId: 'p-l1', authorName: 'Amara Okafor', authorColor: '#059669', updatedAt: now },
    { id: 'l8', lineNumber: 8, text: 'Live Debugging Takeaways & Teaching Patterns', kind: 'h2' as const, authorId: 'p-l1', authorName: 'Amara Okafor', authorColor: '#059669', updatedAt: now },
    { id: 'l9', lineNumber: 9, text: 'Silent array/tensor view mutation: slicing shares underlying memory unless `.clone()` or `.copy()` is called explicitly.', kind: 'bullet' as const, authorId: 'p-l2', authorName: 'Soren Lindqvist', authorColor: '#d97706', updatedAt: now },
    { id: 'l10', lineNumber: 10, text: 'Smart quotes ("curly quotes") pasted from rich documents trigger syntax errors in R, Python, and SQL — teach learners to check syntax highlighting.', kind: 'bullet' as const, authorId: 'p-reviewer', authorName: 'Marcus Chen', authorColor: '#0284c7', updatedAt: now },
    { id: 'l11', lineNumber: 11, text: 'SQL GROUP BY cardinality errors require aggregating non-grouped columns or adding them to GROUP BY — compare error messages across engines.', kind: 'bullet' as const, authorId: 'p-l1', authorName: 'Amara Okafor', authorColor: '#059669', updatedAt: now },
    { id: 'l12', lineNumber: 12, text: 'TODO: @Elena synthesize cohort debugging reflections into mobile flashcards and post visual clusters to Blackboard.', kind: 'bullet' as const, authorId: 'p-host', authorName: 'Dr. Elena Vance', authorColor: '#7c3aed', updatedAt: now },
  ];

  return {
    slug,
    title,
    subtitle,
    template,
    localOnlyAssistant: false,
    license: 'CC-BY-4.0',
    createdAt: now,
    updatedAt: now,
    participants: baseParticipants,
    lines,
    attendance: [
      { id: 'att-1', name: 'Dr. Elena Vance', pronouns: 'she/her', institution: 'Open Research Lab', role: 'Instructor', contact: 'elena.v@example.edu', color: '#7c3aed', checkedInAt: now },
      { id: 'att-2', name: 'Marcus Chen', pronouns: 'he/him', institution: 'Data Science Institute', role: 'Tutor Reviewer', contact: 'mchen@example.edu', color: '#0284c7', checkedInAt: now },
      { id: 'att-3', name: 'Amara Okafor', pronouns: 'she/her', institution: 'Northern Tech University', role: 'Learner', contact: 'amara@example.edu', color: '#059669', checkedInAt: now },
      { id: 'att-4', name: 'Soren Lindqvist', pronouns: 'he/they', institution: 'Nordic Computing Hub', role: 'Learner', contact: 'soren@example.org', color: '#d97706', checkedInAt: now },
      { id: 'att-5', name: 'Priya Nair', pronouns: 'she/her', institution: 'Cloud Systems Group', role: 'DevOps Mentor', contact: 'priya@example.io', color: '#db2777', checkedInAt: now },
    ],
    exercises: [
      {
        id: 'ex-errors-06',
        title: 'Exercise #L6 — Unpacking Confusing Error Messages for Learners',
        instructions: 'Add a card below (or dictate using Voice STT) with an error message from Python, SQL, R, Git, or APIs and how to explain it clearly.',
        lineRef: 6,
        anonymous: false,
        revealed: true,
        responses: [
          {
            id: 'er-1',
            authorId: 'p-l2',
            authorName: 'Soren Lindqvist',
            authorColor: '#d97706',
            promptId: 'ex-errors-06',
            content: 'Silent in-place mutation in array/tensor slicing: modifying a slice mutates the original buffer because memory is shared. Teach `.clone()` / `.copy()`.',
            category: 'Python / Data',
            votes: 6,
            createdAt: now,
            reviewStatus: 'approved',
            reviewNote: 'Clear mental model — great example for the live Python lab.',
            reviewedBy: 'Marcus Chen',
            reviewedAt: now,
          },
          {
            id: 'er-2',
            authorId: 'p-l1',
            authorName: 'Amara Okafor',
            authorColor: '#059669',
            promptId: 'ex-errors-06',
            content: 'SQL GROUP BY error: selecting a non-aggregated column throws a cardinality error. Explaining aggregation vs grouping prevents guesswork.',
            category: 'SQL',
            votes: 5,
            createdAt: now,
            reviewStatus: 'pending',
          },
          {
            id: 'er-3',
            authorId: 'p-reviewer',
            authorName: 'Marcus Chen',
            authorColor: '#0284c7',
            promptId: 'ex-errors-06',
            content: 'Python `NameError: name "nam" is not defined` or `TypeError` when `input()` returns text — show learners how to read the last line of the traceback first.',
            category: 'Python Basics',
            votes: 4,
            createdAt: now,
            reviewStatus: 'approved',
            reviewNote: 'Solid beginner diagnostic sequence.',
            reviewedBy: 'Dr. Elena Vance',
            reviewedAt: now,
          },
          {
            id: 'er-4',
            authorId: 'p-host',
            authorName: 'Dr. Elena Vance',
            authorColor: '#7c3aed',
            promptId: 'ex-errors-06',
            content: 'HTTP 403 / 404 API errors: check both authentication headers and the exact endpoint path when troubleshooting permission vs route errors.',
            category: 'APIs / Cloud',
            votes: 3,
            createdAt: now,
            reviewStatus: 'needs-revision',
            reviewNote: 'Add a quick curl example showing how to inspect response status headers.',
            reviewedBy: 'Marcus Chen',
            reviewedAt: now,
          },
        ],
      },
    ],
    tutorReviews: [
      {
        id: 'tr-1',
        targetType: 'exercise',
        targetLabel: 'Soren — Array/Tensor Copy vs View',
        status: 'approved',
        rubricScore: 'Exemplary',
        feedback: 'Directly addresses a silent bug novices miss. Recommended for Blackboard walkthrough.',
        reviewerName: 'Marcus Chen',
        createdAt: now,
      },
      {
        id: 'tr-2',
        targetType: 'notebook-cell',
        targetLabel: 'SQL Cohort Attendance Aggregation',
        status: 'pending',
        rubricScore: 'In Review',
        feedback: 'Check edge case when institution field is blank.',
        reviewerName: 'Marcus Chen',
        createdAt: now,
      },
    ],
    polls: [
      {
        id: 'poll-pace',
        question: 'Quick Formative Check: Which lab track should we run next in the Code & Data Lab?',
        active: true,
        multiSelect: false,
        options: [
          { id: 'po-1', label: 'Python Data & Variable Explorer debugging', voterIds: ['p-l1', 'p-l2'] },
          { id: 'po-2', label: 'SQL GROUP BY & Cohort Attendance Analytics', voterIds: ['p-reviewer'] },
          { id: 'po-3', label: 'DevOps Git merge conflicts & Kubernetes drill', voterIds: ['p-host'] },
        ],
        createdAt: now,
      },
    ],
    blackboardSurface: 'blackboard',
    drawingStrokes: [
      {
        id: 'st-demo-1',
        tool: 'chalk',
        color: '#fef08a',
        width: 3,
        authorName: 'Dr. Elena Vance',
        points: [
          { x: 64, y: 315 },
          { x: 140, y: 300 },
          { x: 220, y: 310 },
          { x: 305, y: 295 },
        ],
      },
    ],
    canvasNodes: [
      { id: 'cn-1', type: 'frame', x: 40, y: 35, width: 290, height: 225, text: 'Mental Models & Debugging', color: '#ede9fe', authorName: 'Dr. Elena Vance', votes: 2, tag: 'Pedagogy' },
      { id: 'cn-2', type: 'sticky', x: 65, y: 95, width: 230, height: 115, text: 'Teach reading Python tracebacks from the bottom line up!', color: '#fef08a', authorName: 'Marcus Chen', votes: 5, tag: 'Tip' },
      { id: 'cn-3', type: 'sticky', x: 380, y: 65, width: 230, height: 115, text: 'Live SQL query on Attendance Roster connects theory to real cohort data', color: '#bbf7d0', authorName: 'Amara Okafor', votes: 4, tag: 'SQL' },
      { id: 'cn-4', type: 'cloud', x: 380, y: 215, width: 230, height: 100, text: 'WASM Python + SQL Engine\nZero-install browser lab', color: '#bae6fd', authorName: 'Soren Lindqvist', votes: 6, tag: 'Architecture' },
      { id: 'cn-5', type: 'code-card', x: 670, y: 105, width: 240, height: 120, text: 'SELECT role, COUNT(*)\nFROM attendance\nGROUP BY role;', color: '#e0e7ff', authorName: 'Dr. Elena Vance', votes: 3, tag: 'Live SQL' },
    ],
    canvasEdges: [
      { id: 'ce-1', from: 'cn-2', to: 'cn-4', label: 'practiced in' },
      { id: 'ce-2', from: 'cn-3', to: 'cn-5', label: 'runs query' },
    ],
    notebookCells: defaultNotebookCells(),
    sandboxFiles: defaultSandboxFiles(now),
    kanbanCards: [
      { id: 'kb-1', column: 'in-progress', title: 'Synthesize Exercise #L6 debugging themes', description: 'Cluster learner error reflections and generate review flashcards.', assignee: 'Dr. Elena Vance', priority: 'p0', tags: ['pedagogy', 'review'], points: 2, sourceLine: 12 },
      { id: 'kb-2', column: 'backlog', title: 'Add interactive ordering puzzle for SQL GROUP BY', description: 'Let learners arrange SQL clauses interactively on mobile.', assignee: 'Marcus Chen', priority: 'p1', tags: ['elearning', 'sql'], points: 3 },
      { id: 'kb-3', column: 'review', title: 'Test WebRTC Breakout Audio & Movable PiP Recording', description: 'Verify low-latency peer signaling and screen capture downloads.', assignee: 'Priya Nair', priority: 'p1', tags: ['webrtc', 'pip'], points: 3 },
      { id: 'kb-4', column: 'done', title: 'Configure cohort syllabus & tutor review rubric', description: 'Loaded structured attendance block & interactive lab templates.', assignee: 'Amara Okafor', priority: 'p2', tags: ['workshop'], points: 1 },
    ],
    breakouts: [
      { id: 'br-1', name: 'Room 1 — Python & Data', topic: 'Discuss silent copy/view bugs & type coercion', participants: ['Soren Lindqvist', 'Marcus Chen'], summaryNotes: 'Visualizing variable shapes in the Variable Explorer immediately clarifies slice mutations.', merged: false },
      { id: 'br-2', name: 'Room 2 — SQL & CloudOps', topic: 'Compare SQL engines & API error diagnostics', participants: ['Amara Okafor', 'Priya Nair'], summaryNotes: 'Explicit error hints + runnable sandboxes cut novice debugging time in half.', merged: false },
    ],
    flashcards: [
      { id: 'fc-1', front: 'How do you prevent silent in-place mutation when slicing an array or tensor?', back: 'Create an explicit copy using `.copy()` or `.clone()` so the new variable owns independent memory.', tag: 'Python / Data', sourceLine: 9 },
      { id: 'fc-2', front: 'Why do smart/curly quotes break code pasted from word processors?', back: 'Programming parsers require ASCII straight quotes (`"` or `\'`); Unicode curly quotes are treated as invalid syntax tokens.', tag: 'Debugging', sourceLine: 10 },
      { id: 'fc-3', front: 'In SQL, why does selecting a non-aggregated column with GROUP BY fail?', back: 'Every non-aggregated column in SELECT must appear in GROUP BY or be wrapped in an aggregate function like `COUNT()` or `MAX()`.', tag: 'SQL', sourceLine: 11 },
    ],
    chat: [
      { id: 'ch-1', authorId: 'p-host', authorName: 'Dr. Elena Vance', authorColor: '#7c3aed', text: 'Welcome to E-learningPad! Sign in via Attendance, try Voice Activation (STT/TTS), or open the movable PiP studio.', createdAt: now, channel: 'main' },
      { id: 'ch-2', authorId: 'p-l2', authorName: 'Soren Lindqvist', authorColor: '#d97706', text: 'I set my pacing flag to Red — could a Tutor Reviewer look at my Python copy cell?', createdAt: now, channel: 'help' },
    ],
    revisions: [
      {
        id: 'rev-1',
        label: 'Workshop Kickoff Checkpoint',
        authorName: 'Dr. Elena Vance',
        starred: true,
        createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
        lineCount: 7,
        lines: lines.slice(0, 7),
      },
      {
        id: 'rev-2',
        label: 'After Exercise #L6 Capture',
        authorName: 'Marcus Chen',
        starred: true,
        createdAt: now,
        lineCount: lines.length,
        lines,
      },
    ],
    timer: { label: 'Exercise #L6 Timebox', durationSec: 300, remainingSec: 300, running: false, updatedAt: now },
    presenterFocus: { active: false, presenterName: 'Dr. Elena Vance', mode: 'pad', lineNumber: 6 },
  };
}

function defaultNotebookCells() {
  return [
    {
      id: 'cell-md-1',
      type: 'markdown' as const,
      title: 'Lab 1 — Interactive Scientific & SQL Notebook',
      code: '### Interactive Workshop Notebook\nRun **Python (WASM)**, **SQL**, **JavaScript**, or **DevOps** cells directly in your browser. Every Python variable appears live in the **Variable Explorer** on the right.',
      authorName: 'Dr. Elena Vance',
    },
    {
      id: 'cell-py-1',
      type: 'python' as const,
      title: 'Python — Cohort Metrics & Safe Copy Demo',
      code: `# Runs live in isolated Python WebAssembly Worker
scores = [84, 91, 78, 95, 88, 92]
cohort_stats = {
    "learners": len(scores),
    "mean": round(sum(scores) / len(scores), 2),
    "max": max(scores),
    "min": min(scores),
}

# Demonstrating safe copy vs alias mutation (Exercise #L6)
original = [10, 20, 30]
safe_copy = original.copy()
safe_copy[0] = 999

print("Cohort stats:", cohort_stats)
print("Original preserved:", original, "| Safe copy:", safe_copy)`,
      authorName: 'Soren Lindqvist',
      lastOutput: 'Click Run to execute in the Python WebAssembly runtime.',
    },
    {
      id: 'cell-sql-1',
      type: 'sql' as const,
      title: 'SQL — Query Live Attendance & Lab Scores',
      code: `-- Runs live in the in-browser SQL Workbench
SELECT role,
       COUNT(*) AS participants,
       ROUND(AVG(completion_pct), 1) AS avg_completion
FROM workshop_roster
GROUP BY role
ORDER BY participants DESC;`,
      authorName: 'Amara Okafor',
      lastOutput: 'Click Run to query the live workshop SQL database.',
    },
    {
      id: 'cell-js-1',
      type: 'javascript' as const,
      title: 'JavaScript — Pacing Health Simulation',
      code: `// Isolated JS Worker Sandbox
const stickies = ['green', 'green', 'yellow', 'red', 'green'];
const summary = stickies.reduce((acc, s) => {
  acc[s] = (acc[s] || 0) + 1;
  return acc;
}, {});
return { paceHealth: Math.round((summary.green / stickies.length) * 100) + '%', summary };`,
      authorName: 'Marcus Chen',
    },
    {
      id: 'cell-ops-1',
      type: 'devops' as const,
      title: 'DevOps — Kubernetes & Git Quick Check',
      code: `kubectl get pods -n prod
git status
terraform plan`,
      authorName: 'Priya Nair',
    },
  ];
}

function defaultSandboxFiles(now: string) {
  return [
    {
      path: 'analysis.py',
      language: 'python' as const,
      updatedAt: now,
      content: `import math

# Multi-pane workbench script: inspect variables live in the Variable Explorer
temperatures_c = [19.5, 21.0, 22.8, 24.1, 20.4, 23.2]
temperatures_f = [round((c * 9 / 5) + 32, 1) for c in temperatures_c]
mean_c = round(sum(temperatures_c) / len(temperatures_c), 2)
std_c = round(math.sqrt(sum((x - mean_c) ** 2 for x in temperatures_c) / len(temperatures_c)), 2)

summary_table = [
    {"day": f"Day {i+1}", "celsius": c, "fahrenheit": f}
    for i, (c, f) in enumerate(zip(temperatures_c, temperatures_f))
]

print(f"Mean: {mean_c}°C (SD: {std_c}°C)")
for row in summary_table:
    print(row)
`,
    },
    {
      path: 'queries.sql',
      language: 'sql' as const,
      updatedAt: now,
      content: `-- Explore the preloaded workshop_roster & experiments tables
SELECT institution,
       COUNT(*) AS attendees,
       ROUND(AVG(completion_pct), 1) AS avg_progress
FROM workshop_roster
GROUP BY institution
ORDER BY avg_progress DESC;
`,
    },
    {
      path: 'Dockerfile',
      language: 'dockerfile' as const,
      updatedAt: now,
      content: `FROM node:22-alpine
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
USER node
EXPOSE 4100
CMD ["node", "dist/index.js"]
`,
    },
    {
      path: 'k8s-deployment.yaml',
      language: 'yaml' as const,
      updatedAt: now,
      content: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: elearningpad-sync
  namespace: prod
spec:
  replicas: 3
  selector:
    matchLabels:
      app: elearningpad-sync
  template:
    metadata:
      labels:
        app: elearningpad-sync
    spec:
      containers:
        - name: sync-server
          image: ghcr.io/elearningpad/sync:1.0.0
          ports:
            - containerPort: 4100
          resources:
            requests:
              memory: "256Mi"
              cpu: "250m"
            limits:
              memory: "512Mi"
              cpu: "500m"
`,
    },
    {
      path: 'infra.tf',
      language: 'terraform' as const,
      updatedAt: now,
      content: `terraform {
  required_version = ">= 1.8.0"
}

resource "cloud_service" "elearningpad" {
  name     = "elearningpad-studio"
  location = "europe-west2"
  memory   = "512Mi"
}
`,
    },
  ];
}
