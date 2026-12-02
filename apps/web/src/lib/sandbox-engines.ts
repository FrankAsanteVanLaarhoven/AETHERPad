import type { AttendanceEntry, KanbanCard, SandboxFile } from '@elearningpad/shared';
import { defaultPluginRegistry } from '@elearningpad/sdk';

export interface WorkspaceVariable {
  name: string;
  type: string;
  size: string;
  preview: string;
}

export interface ExecutionResult {
  engine: string;
  stdout: string;
  error?: string;
  durationMs: number;
  variables?: WorkspaceVariable[];
  table?: { columns: string[]; rows: Array<Record<string, unknown>> };
  plotDataUrl?: string;
}

let pyodideWorker: Worker | null = null;
let pyodideUnavailable = false;

function getPyodideWorker(): Worker | null {
  if (pyodideUnavailable || typeof Worker === 'undefined') return null;
  if (pyodideWorker) return pyodideWorker;

  const workerSrc = `
    let pyodide = null;
    async function ensurePyodide() {
      if (pyodide) return pyodide;
      const mod = await import('https://cdn.jsdelivr.net/pyodide/v0.27.5/full/pyodide.mjs');
      pyodide = await mod.loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/' });
      return pyodide;
    }
    self.onmessage = async (e) => {
      const { id, code } = e.data;
      const t0 = performance.now();
      try {
        const py = await ensurePyodide();
        let stdout = '';
        py.setStdout({ batched: (msg) => { stdout += msg + '\\n'; } });
        py.setStderr({ batched: (msg) => { stdout += '[stderr] ' + msg + '\\n'; } });
        await py.runPythonAsync(code);
        const varsJson = await py.runPythonAsync(\`
import json
_ep_vars = []
for _k, _v in list(globals().items()):
    if _k.startswith('_') or callable(_v) or type(_v).__name__ == 'module':
        continue
    _t = type(_v).__name__
    try:
        _sz = str(len(_v)) if hasattr(_v, '__len__') else '1'
    except Exception:
        _sz = '1'
    _ep_vars.append({"name": _k, "type": _t, "size": _sz, "preview": repr(_v)[:110]})
json.dumps(_ep_vars)
\`);
        self.postMessage({
          id,
          ok: true,
          engine: 'Python 3.12 WebAssembly',
          stdout: stdout.trim() || '(Executed cleanly with no stdout)',
          variables: JSON.parse(varsJson),
          durationMs: Math.round(performance.now() - t0),
        });
      } catch (err) {
        self.postMessage({
          id,
          ok: false,
          engine: 'Python 3.12 WebAssembly',
          error: String(err),
          durationMs: Math.round(performance.now() - t0),
        });
      }
    };
  `;

  try {
    const blob = new Blob([workerSrc], { type: 'application/javascript' });
    pyodideWorker = new Worker(URL.createObjectURL(blob), { type: 'module' });
    return pyodideWorker;
  } catch {
    pyodideUnavailable = true;
    return null;
  }
}

export async function runPythonCode(code: string, preferOffline = false): Promise<ExecutionResult> {
  const t0 = performance.now();

  if (!preferOffline) {
    const worker = getPyodideWorker();
    if (worker) {
      try {
        const result = await new Promise<ExecutionResult>((resolve, reject) => {
          const id = `${Date.now()}-${Math.random()}`;
          const timeout = setTimeout(() => reject(new Error('WASM timeout')), 9000);

          const onMessage = (e: MessageEvent) => {
            if (e.data?.id !== id) return;
            clearTimeout(timeout);
            worker.removeEventListener('message', onMessage);
            if (e.data.ok) {
              resolve({
                engine: e.data.engine,
                stdout: e.data.stdout,
                variables: e.data.variables,
                durationMs: e.data.durationMs,
              });
            } else {
              resolve({
                engine: e.data.engine,
                stdout: '',
                error: e.data.error,
                durationMs: e.data.durationMs,
              });
            }
          };
          const onError = () => {
            clearTimeout(timeout);
            worker.removeEventListener('message', onMessage);
            reject(new Error('Worker unavailable'));
          };
          worker.addEventListener('message', onMessage);
          worker.addEventListener('error', onError, { once: true });
          worker.postMessage({ id, code });
        });
        return result;
      } catch {
        pyodideUnavailable = true;
      }
    }
  }

  return runLocalPythonFallback(code, t0);
}

function runLocalPythonFallback(code: string, t0: number): ExecutionResult {
  const env: Record<string, unknown> = {};
  const out: string[] = [];

  const evalExpr = (raw: string): unknown => {
    const expr = raw.trim();
    if ((expr.startsWith('"') && expr.endsWith('"')) || (expr.startsWith("'") && expr.endsWith("'"))) {
      return expr.slice(1, -1);
    }
    if (expr.startsWith('f"') || expr.startsWith("f'")) {
      const inner = expr.slice(2, -1);
      return inner.replace(/\{([^}]+)\}/g, (_, k) => String(evalExpr(k)));
    }
    if (expr === 'True') return true;
    if (expr === 'False') return false;
    if (expr === 'None') return null;
    if (!Number.isNaN(Number(expr)) && expr !== '') return Number(expr);
    if (expr in env) return env[expr];

    if (expr.endsWith('.copy()')) {
      const target = evalExpr(expr.slice(0, -7));
      if (Array.isArray(target)) return [...target];
      if (target && typeof target === 'object') return { ...(target as Record<string, unknown>) };
      return target;
    }

    if (expr.startsWith('[') && expr.endsWith(']')) {
      const inner = expr.slice(1, -1).trim();
      if (!inner) return [];
      const compMatch = inner.match(/^(.+)\s+for\s+([a-zA-Z_]\w*)\s+in\s+([a-zA-Z_]\w*)$/);
      if (compMatch) {
        const [, bodyExpr, varName, iterName] = compMatch;
        const arr = env[iterName];
        if (Array.isArray(arr)) {
          return arr.map((item) => {
            env[varName] = item;
            return evalExpr(bodyExpr);
          });
        }
      }
      return splitTopLevel(inner).map((item) => evalExpr(item));
    }

    if (expr.startsWith('{') && expr.endsWith('}')) {
      const inner = expr.slice(1, -1).trim();
      const obj: Record<string, unknown> = {};
      if (!inner) return obj;
      for (const pair of splitTopLevel(inner)) {
        const colon = pair.indexOf(':');
        if (colon > 0) {
          const k = String(evalExpr(pair.slice(0, colon)));
          obj[k] = evalExpr(pair.slice(colon + 1));
        }
      }
      return obj;
    }

    const fnMatch = expr.match(/^([a-zA-Z_][\w.]*)\((.*)\)$/);
    if (fnMatch) {
      const [, fnName, argsRaw] = fnMatch;
      const args = argsRaw.trim() ? splitTopLevel(argsRaw).map((a) => evalExpr(a)) : [];
      if (fnName === 'len') {
        const a = args[0];
        return Array.isArray(a) || typeof a === 'string' ? a.length : Object.keys((a as object) || {}).length;
      }
      if (fnName === 'sum' && Array.isArray(args[0])) return (args[0] as number[]).reduce((acc, n) => acc + Number(n), 0);
      if (fnName === 'max' && Array.isArray(args[0])) return Math.max(...(args[0] as number[]));
      if (fnName === 'min' && Array.isArray(args[0])) return Math.min(...(args[0] as number[]));
      if (fnName === 'round') {
        const num = Number(args[0]);
        const factor = 10 ** Number(args[1] ?? 0);
        return Math.round(num * factor) / factor;
      }
      if (fnName === 'math.sqrt') return Math.sqrt(Number(args[0]));
    }

    const substituted = expr.replace(/\b([a-zA-Z_]\w*)\b/g, (m) => {
      if (m in env && typeof env[m] === 'number') return String(env[m]);
      return m;
    });
    if (/^[\d\s+\-*/().]+$/.test(substituted)) {
      return Function(`"use strict"; return (${substituted});`)();
    }

    return expr;
  };

  try {
    const rawLines = code.split('\n');
    const statements: string[] = [];
    let buffer = '';
    let depth = 0;

    for (const rawLine of rawLines) {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('import ') || trimmed.startsWith('from ')) continue;
      buffer += (buffer ? ' ' : '') + trimmed;
      for (const ch of trimmed) {
        if (ch === '[' || ch === '{' || ch === '(') depth++;
        if (ch === ']' || ch === '}' || ch === ')') depth = Math.max(0, depth - 1);
      }
      if (depth === 0) {
        statements.push(buffer);
        buffer = '';
      }
    }
    if (buffer) statements.push(buffer);

    for (const stmt of statements) {
      if (stmt.startsWith('print(') && stmt.endsWith(')')) {
        const inner = stmt.slice(6, -1);
        const parts = splitTopLevel(inner).map((p) => {
          const val = evalExpr(p);
          return typeof val === 'object' && val !== null ? JSON.stringify(val) : String(val);
        });
        out.push(parts.join(' '));
        continue;
      }
      const idxAssign = stmt.match(/^([a-zA-Z_]\w*)\[(\d+)\]\s*=\s*(.+)$/);
      if (idxAssign) {
        const [, arrName, idxStr, rhs] = idxAssign;
        const arr = env[arrName];
        if (Array.isArray(arr)) arr[Number(idxStr)] = evalExpr(rhs);
        continue;
      }
      const assign = stmt.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
      if (assign) {
        env[assign[1]] = evalExpr(assign[2]);
      }
    }

    const variables: WorkspaceVariable[] = Object.entries(env).map(([name, val]) => ({
      name,
      type: Array.isArray(val) ? 'list' : val === null ? 'NoneType' : typeof val === 'object' ? 'dict' : typeof val === 'number' ? (Number.isInteger(val) ? 'int' : 'float') : typeof val,
      size: Array.isArray(val) ? String(val.length) : val && typeof val === 'object' ? String(Object.keys(val).length) : '1',
      preview: JSON.stringify(val).slice(0, 110),
    }));

    return {
      engine: 'Local Python Sandbox (Offline Ready)',
      stdout: out.join('\n') || '(Executed cleanly — inspect variables in the Variable Explorer)',
      variables,
      durationMs: Math.max(1, Math.round(performance.now() - t0)),
    };
  } catch (err) {
    return {
      engine: 'Local Python Sandbox',
      stdout: out.join('\n'),
      error: `RuntimeError: ${String(err)}`,
      durationMs: Math.max(1, Math.round(performance.now() - t0)),
    };
  }
}

function splitTopLevel(input: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      cur += ch;
      if (ch === quote && input[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '[' || ch === '{' || ch === '(') depth++;
    if (ch === ']' || ch === '}' || ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

export function getSQLSchema(attendance: AttendanceEntry[], kanban: KanbanCard[]) {
  return {
    workshop_roster: [
      { id: 1, name: 'Dr. Elena Vance', institution: 'Open Research Lab', role: 'Instructor', completion_pct: 100 },
      { id: 2, name: 'Marcus Chen', institution: 'Data Science Institute', role: 'Tutor Reviewer', completion_pct: 96 },
      { id: 3, name: 'Amara Okafor', institution: 'Northern Tech University', role: 'Learner', completion_pct: 88 },
      { id: 4, name: 'Soren Lindqvist', institution: 'Nordic Computing Hub', role: 'Learner', completion_pct: 79 },
      { id: 5, name: 'Priya Nair', institution: 'Cloud Systems Group', role: 'DevOps Mentor', completion_pct: 94 },
      ...attendance
        .filter((a) => !['Dr. Elena Vance', 'Marcus Chen', 'Amara Okafor', 'Soren Lindqvist', 'Priya Nair'].includes(a.name))
        .map((a, idx) => ({
          id: 6 + idx,
          name: a.name,
          institution: a.institution || 'Community',
          role: a.role || 'Learner',
          completion_pct: 85,
        })),
    ],
    attendance: attendance.map((a, i) => ({
      id: i + 1,
      name: a.name,
      pronouns: a.pronouns,
      institution: a.institution,
      role: a.role,
    })),
    sprint_tasks: kanban.map((k, i) => ({
      id: i + 1,
      title: k.title,
      column_name: k.column,
      assignee: k.assignee,
      priority: k.priority,
      points: k.points ?? 1,
    })),
    experiments: [
      { run_id: 'exp-01', model: 'baseline-small', accuracy: 0.87, latency_ms: 42 },
      { run_id: 'exp-02', model: 'baseline-medium', accuracy: 0.92, latency_ms: 68 },
      { run_id: 'exp-03', model: 'quantized-fast', accuracy: 0.90, latency_ms: 29 },
    ],
  } as Record<string, Array<Record<string, unknown>>>;
}

export function runSQLQuery(
  rawSql: string,
  attendance: AttendanceEntry[],
  kanban: KanbanCard[]
): ExecutionResult {
  const t0 = performance.now();
  const tables = getSQLSchema(attendance, kanban);

  const cleaned = rawSql
    .split('\n')
    .filter((l) => !l.trim().startsWith('--'))
    .join(' ')
    .replace(/;\s*$/, '')
    .trim();

  if (!cleaned) {
    return { engine: 'Workbench SQL Engine', stdout: 'Enter a SQL query to run.', durationMs: 1 };
  }

  if (/^SHOW\s+TABLES/i.test(cleaned)) {
    const rows = Object.entries(tables).map(([table_name, list]) => ({
      table_name,
      row_count: list.length,
      columns: list[0] ? Object.keys(list[0]).join(', ') : '',
    }));
    return {
      engine: 'Workbench SQL Engine',
      stdout: `${rows.length} table(s) available.`,
      table: { columns: ['table_name', 'row_count', 'columns'], rows },
      durationMs: Math.max(1, Math.round(performance.now() - t0)),
    };
  }

  const selectMatch = cleaned.match(
    /^SELECT\s+(.+?)\s+FROM\s+([a-zA-Z_]\w*)(?:\s+WHERE\s+(.+?))?(?:\s+GROUP\s+BY\s+(.+?))?(?:\s+ORDER\s+BY\s+(.+?))?(?:\s+LIMIT\s+(\d+))?$/i
  );

  if (!selectMatch) {
    return {
      engine: 'Workbench SQL Engine',
      stdout: '',
      error: 'SQL Syntax Hint: Supported clauses include SELECT <cols|aggregates> FROM <table> [WHERE ...] [GROUP BY ...] [ORDER BY ...] [LIMIT N], or SHOW TABLES.',
      durationMs: Math.max(1, Math.round(performance.now() - t0)),
    };
  }

  const [, selectClause, tableName, whereClause, groupClause, orderClause, limitStr] = selectMatch;
  const source = tables[tableName.toLowerCase()];
  if (!source) {
    return {
      engine: 'Workbench SQL Engine',
      stdout: '',
      error: `Table "${tableName}" not found. Available tables: ${Object.keys(tables).join(', ')}.`,
      durationMs: Math.max(1, Math.round(performance.now() - t0)),
    };
  }

  let rows = [...source];

  if (whereClause) {
    const cond = whereClause.match(/^([a-zA-Z_]\w*)\s*(=|!=|>|<|>=|<=|LIKE)\s*['"]?([^'"]+)['"]?$/i);
    if (cond) {
      const [, col, op, valRaw] = cond;
      rows = rows.filter((r) => {
        const v = r[col];
        const numV = Number(v);
        const numT = Number(valRaw);
        if (op === '=') return String(v).toLowerCase() === valRaw.toLowerCase();
        if (op === '!=') return String(v).toLowerCase() !== valRaw.toLowerCase();
        if (op === '>') return numV > numT;
        if (op === '<') return numV < numT;
        if (op === '>=') return numV >= numT;
        if (op === '<=') return numV <= numT;
        if (op.toUpperCase() === 'LIKE') return new RegExp(`^${valRaw.replace(/%/g, '.*')}$`, 'i').test(String(v));
        return true;
      });
    }
  }

  const projections = splitTopLevel(selectClause);
  let outputRows: Array<Record<string, unknown>> = [];
  const hasAgg = projections.some((p) => /\b(COUNT|AVG|SUM|MIN|MAX)\s*\(/i.test(p));

  if (groupClause || hasAgg) {
    const groupCols = groupClause ? splitTopLevel(groupClause) : [];
    const groups = new Map<string, Array<Record<string, unknown>>>();
    for (const r of rows) {
      const key = groupCols.length > 0 ? groupCols.map((c) => String(r[c] ?? '')).join('|') : '__all__';
      const arr = groups.get(key) ?? [];
      arr.push(r);
      groups.set(key, arr);
    }
    for (const groupRows of groups.values()) {
      const outRow: Record<string, unknown> = {};
      for (const proj of projections) {
        const aliasMatch = proj.match(/^(.+?)\s+AS\s+([a-zA-Z_]\w*)$/i);
        const expr = aliasMatch ? aliasMatch[1].trim() : proj.trim();
        const alias = aliasMatch ? aliasMatch[2].trim() : expr;
        outRow[alias] = evalSqlAggregate(expr, groupRows);
      }
      outputRows.push(outRow);
    }
  } else {
    outputRows = rows.map((r) => {
      if (selectClause.trim() === '*') return { ...r };
      const outRow: Record<string, unknown> = {};
      for (const proj of projections) {
        const aliasMatch = proj.match(/^(.+?)\s+AS\s+([a-zA-Z_]\w*)$/i);
        const expr = aliasMatch ? aliasMatch[1].trim() : proj.trim();
        const alias = aliasMatch ? aliasMatch[2].trim() : expr;
        outRow[alias] = r[expr];
      }
      return outRow;
    });
  }

  if (orderClause) {
    const [col, dir] = orderClause.trim().split(/\s+/);
    const desc = (dir || 'ASC').toUpperCase() === 'DESC';
    outputRows.sort((a, b) => {
      const av = a[col];
      const bv = b[col];
      if (typeof av === 'number' && typeof bv === 'number') return desc ? bv - av : av - bv;
      return desc ? String(bv).localeCompare(String(av)) : String(av).localeCompare(String(bv));
    });
  }

  if (limitStr) outputRows = outputRows.slice(0, Number(limitStr));

  const columns = outputRows[0] ? Object.keys(outputRows[0]) : [];
  return {
    engine: 'Workbench SQL Engine',
    stdout: `Returned ${outputRows.length} row(s) from ${tableName}.`,
    table: { columns, rows: outputRows },
    durationMs: Math.max(1, Math.round(performance.now() - t0)),
  };
}

function evalSqlAggregate(expr: string, groupRows: Array<Record<string, unknown>>): unknown {
  const roundWrap = expr.match(/^ROUND\((.+),\s*(\d+)\)$/i);
  if (roundWrap) {
    const inner = Number(evalSqlAggregate(roundWrap[1].trim(), groupRows));
    const factor = 10 ** Number(roundWrap[2]);
    return Math.round(inner * factor) / factor;
  }
  const aggMatch = expr.match(/^(COUNT|AVG|SUM|MIN|MAX)\((.+)\)$/i);
  if (aggMatch) {
    const fn = aggMatch[1].toUpperCase();
    const col = aggMatch[2].trim();
    if (fn === 'COUNT') return groupRows.length;
    const nums = groupRows.map((r) => Number(r[col])).filter((n) => !Number.isNaN(n));
    if (nums.length === 0) return 0;
    if (fn === 'SUM') return nums.reduce((a, b) => a + b, 0);
    if (fn === 'AVG') return nums.reduce((a, b) => a + b, 0) / nums.length;
    if (fn === 'MIN') return Math.min(...nums);
    if (fn === 'MAX') return Math.max(...nums);
  }
  return groupRows[0]?.[expr] ?? null;
}

export async function runJavaScriptSandbox(code: string): Promise<ExecutionResult> {
  const t0 = performance.now();
  if (typeof Worker === 'undefined') {
    return { engine: 'JS Worker', stdout: '', error: 'Web Workers unavailable in this runtime.', durationMs: 1 };
  }
  const src = `
    self.onmessage = (e) => {
      const logs = [];
      const console = { log: (...a) => logs.push(a.map((x) => typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')) };
      try {
        const fn = new Function('console', e.data.code);
        const result = fn(console);
        if (result !== undefined) {
          logs.push(typeof result === 'object' ? JSON.stringify(result, null, 2) : String(result));
        }
        self.postMessage({ ok: true, stdout: logs.join('\\n') || '(Executed cleanly)' });
      } catch (err) {
        self.postMessage({ ok: false, error: String(err) });
      }
    };
  `;
  const blob = new Blob([src], { type: 'application/javascript' });
  const worker = new Worker(URL.createObjectURL(blob));

  return new Promise<ExecutionResult>((resolve) => {
    const timer = setTimeout(() => {
      worker.terminate();
      resolve({ engine: 'JS Sandbox Worker', stdout: '', error: 'Execution timed out after 3000ms.', durationMs: 3000 });
    }, 3000);

    worker.onmessage = (e) => {
      clearTimeout(timer);
      worker.terminate();
      const durationMs = Math.max(1, Math.round(performance.now() - t0));
      if (e.data.ok) {
        resolve({ engine: 'JS Sandbox Worker', stdout: e.data.stdout, durationMs });
      } else {
        resolve({ engine: 'JS Sandbox Worker', stdout: '', error: e.data.error, durationMs });
      }
    };
    worker.postMessage({ code });
  });
}

export function runDevOpsCommand(commandLine: string, files: SandboxFile[]): string {
  const lines = commandLine.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  const outputs: string[] = [];

  for (const line of lines) {
    const [cmd, ...args] = line.split(/\s+/);
    const pluginOut = defaultPluginRegistry.runDevOpsCommand(cmd, args);
    if (pluginOut !== null) {
      outputs.push(pluginOut);
      continue;
    }

    switch (cmd) {
      case 'help':
        outputs.push(
          [
            'E-learningPad DevOps & CloudOps Sandbox Terminal (VFS + Dry-Run Simulator):',
            '  ls | cat <file> | pwd                  Inspect workspace files',
            '  git status | git log                   Inspect repo & commit timeline',
            '  kubectl get pods [-n prod]             Inspect cluster pods & status',
            '  kubectl describe pod checkout-api      Inspect OOMKill / readiness diagnostics',
            '  docker ps | docker build .             Inspect container runtime & build stages',
            '  terraform plan | terraform validate    Dry-run IaC plan on infra.tf',
            '  gcloud run services list | aws s3 ls   CloudOps CLI simulation',
            '  helm list                              List deployed Helm charts',
          ].join('\n')
        );
        break;
      case 'pwd':
        outputs.push('/workspace/elearningpad-sandbox');
        break;
      case 'ls':
        outputs.push(files.map((f) => `${f.path}  (${f.language}, ${f.content.length}B)`).join('\n'));
        break;
      case 'cat': {
        const target = files.find((f) => f.path === args[0]);
        outputs.push(target ? target.content : `cat: ${args[0] ?? ''}: No such file in sandbox`);
        break;
      }
      case 'git':
        if (args[0] === 'status') {
          outputs.push('On branch main\nYour branch is up to date with origin/main.\nModified: k8s-deployment.yaml, analysis.py');
        } else if (args[0] === 'log') {
          outputs.push('a1f82c1 (HEAD -> main) Add readiness probe and Python WASM notebook\n7c91b04 Seed interactive cohort workshop template');
        } else {
          outputs.push(`git ${args.join(' ')} — simulated clean exit (0)`);
        }
        break;
      case 'kubectl':
        if (args[0] === 'get' && args[1]?.startsWith('pod')) {
          outputs.push(
            [
              'NAME                               READY   STATUS             RESTARTS   AGE',
              'elearningpad-sync-6d8f9b7c4-kp2x   1/1     Running            0          42m',
              'elearningpad-web-5c7b4d9f8-lm8v1   1/1     Running            0          42m',
              'checkout-api-7f9b8c6d5-q9z4t       0/1     CrashLoopBackOff   4          9m',
            ].join('\n')
          );
        } else if (args[0] === 'describe') {
          outputs.push('Pod: checkout-api-7f9b8c6d5-q9z4t\nLast State: Terminated (Reason: OOMKilled, Exit Code: 137)\nLimits: memory=256Mi -> Recommendation: raise to 512Mi & add readinessProbe.');
        } else {
          outputs.push(`kubectl ${args.join(' ')} -> cluster context "sandbox-prod" OK`);
        }
        break;
      case 'docker':
        if (args[0] === 'ps') {
          outputs.push('CONTAINER ID   IMAGE                       STATUS         PORTS\n9f2e1c8a4b10   elearningpad/sync:1.0.0     Up 28 minutes  0.0.0.0:4100->4100/tcp');
        } else if (args[0] === 'build') {
          outputs.push('[1/5] FROM node:22-alpine (cached)\n[2/5] COPY package.json pnpm-lock.yaml\n[3/5] RUN pnpm install --frozen-lockfile\n[4/5] RUN pnpm build\n[5/5] USER node\nSuccessfully tagged elearningpad/studio:local');
        } else {
          outputs.push(`docker ${args.join(' ')} -> sandbox completed`);
        }
        break;
      case 'terraform':
        if (args[0] === 'plan') {
          outputs.push('Terraform v1.9.0 (Sandbox Dry-Run)\n  # cloud_service.elearningpad will be updated in-place\n  ~ memory = "256Mi" -> "512Mi"\nPlan: 0 to add, 1 to change, 0 to destroy.');
        } else {
          outputs.push('Success! The configuration in infra.tf is valid.');
        }
        break;
      case 'helm':
        outputs.push('NAME                NAMESPACE   REVISION   STATUS     CHART\nelearningpad-core   prod        4          deployed   elearningpad-1.0.0');
        break;
      case 'gcloud':
        outputs.push('SERVICE               REGION         URL                                           LAST DEPLOYED\nelearningpad-studio   europe-west2   https://elearningpad-studio.run.app (dryrun)  just now');
        break;
      case 'aws':
        outputs.push('2026-12-01 23:00:00  elearningpad-workshop-artifacts\n2026-12-01 23:05:00  elearningpad-notebook-exports');
        break;
      default:
        outputs.push(`sh: "${cmd}" not found in sandbox. Type "help" to list supported DevOps/CloudOps commands.`);
    }
  }

  return outputs.join('\n\n');
}
