import { useState } from 'react';
import {
  BookOpen,
  Code2,
  Database,
  Download,
  FileCode2,
  Play,
  Plus,
  ShieldAlert,
  Sparkles,
  Terminal,
  Variable,
} from 'lucide-react';
import type { NotebookCellType, Participant, RoomState, SandboxFile } from '@elearningpad/shared';
import {
  getSQLSchema,
  runDevOpsCommand,
  runJavaScriptSandbox,
  runPythonCode,
  runSQLQuery,
  type ExecutionResult,
  type WorkspaceVariable,
} from '../../lib/sandbox-engines';

interface LabWorkbenchViewProps {
  room: RoomState;
  currentUser: Participant;
  compact?: boolean;
  onUpdateRoom: (updater: (prev: RoomState) => RoomState) => void;
  onAskAssistant: (action: 'socratic-debug' | 'devops-lint', code: string, error?: string) => void;
  onAnnounce: (msg: string) => void;
}

export default function LabWorkbenchView({
  room,
  currentUser,
  compact = false,
  onUpdateRoom,
  onAskAssistant,
  onAnnounce,
}: LabWorkbenchViewProps) {
  const [ideMode, setIdeMode] = useState<'workbench' | 'notebook'>('workbench');
  const [activeFilePath, setActiveFilePath] = useState(room.sandboxFiles[0]?.path ?? 'analysis.py');
  const [inspectorTab, setInspectorTab] = useState<'variables' | 'sql-schema'>('variables');
  const [consoleTab, setConsoleTab] = useState<'output' | 'devops'>('output');
  const [running, setRunning] = useState(false);
  const [lastResult, setLastResult] = useState<ExecutionResult | null>(null);
  const [variables, setVariables] = useState<WorkspaceVariable[]>([]);
  const [terminalInput, setTerminalInput] = useState('');
  const [terminalHistory, setTerminalHistory] = useState<Array<{ cmd: string; out: string }>>([
    {
      cmd: 'help',
      out: 'Welcome to E-learningPad DevOps & CloudOps Terminal! Try: kubectl get pods, terraform plan, docker ps, git status, ls',
    },
  ]);

  const activeFile = room.sandboxFiles.find((f) => f.path === activeFilePath) ?? room.sandboxFiles[0];
  const sqlSchema = getSQLSchema(room.attendance, room.kanbanCards);

  const updateFileContent = (path: string, content: string) => {
    onUpdateRoom((prev) => ({
      ...prev,
      sandboxFiles: prev.sandboxFiles.map((f) =>
        f.path === path ? { ...f, content, updatedAt: new Date().toISOString() } : f
      ),
    }));
  };

  const createNewFile = () => {
    const idx = room.sandboxFiles.length + 1;
    const newFile: SandboxFile = {
      path: `experiment_${idx}.py`,
      language: 'python',
      content: `# New collaborative Python script\ndata = [12, 18, 25, 31, 40]\ntotal = sum(data)\nprint("Sum:", total, "Count:", len(data))\n`,
      updatedAt: new Date().toISOString(),
    };
    onUpdateRoom((prev) => ({ ...prev, sandboxFiles: [...prev.sandboxFiles, newFile] }));
    setActiveFilePath(newFile.path);
  };

  const executeActiveFile = async () => {
    if (!activeFile) return;
    setRunning(true);
    setConsoleTab('output');
    try {
      let res: ExecutionResult;
      if (activeFile.language === 'python') {
        res = await runPythonCode(activeFile.content);
        if (res.variables) setVariables(res.variables);
      } else if (activeFile.language === 'sql') {
        res = runSQLQuery(activeFile.content, room.attendance, room.kanbanCards);
      } else if (activeFile.language === 'javascript') {
        res = await runJavaScriptSandbox(activeFile.content);
      } else {
        onAskAssistant('devops-lint', activeFile.content);
        res = {
          engine: 'DevOps Config Inspector',
          stdout: `Sent ${activeFile.path} to the CloudOps Static Validator. Inspect findings in the Assistant panel.`,
          durationMs: 2,
        };
      }
      setLastResult(res);
      onAnnounce(`Ran ${activeFile.path} in ${res.durationMs}ms.`);
    } finally {
      setRunning(false);
    }
  };

  const runNotebookCell = async (cellId: string) => {
    const cell = room.notebookCells.find((c) => c.id === cellId);
    if (!cell || cell.type === 'markdown') return;
    setRunning(true);
    try {
      let res: ExecutionResult;
      if (cell.type === 'python') {
        res = await runPythonCode(cell.code);
        if (res.variables) setVariables(res.variables);
      } else if (cell.type === 'sql') {
        res = runSQLQuery(cell.code, room.attendance, room.kanbanCards);
      } else if (cell.type === 'javascript') {
        res = await runJavaScriptSandbox(cell.code);
      } else {
        const out = runDevOpsCommand(cell.code, room.sandboxFiles);
        res = { engine: 'DevOps Sandbox CLI', stdout: out, durationMs: 2 };
      }

      setLastResult(res);
      const formattedOut = res.table
        ? `${res.stdout}\n${res.table.rows.map((r) => JSON.stringify(r)).join('\n')}`
        : res.stdout;

      onUpdateRoom((prev) => ({
        ...prev,
        notebookCells: prev.notebookCells.map((c) =>
          c.id === cellId
            ? { ...c, lastOutput: formattedOut, lastError: res.error, lastRunMs: res.durationMs }
            : c
        ),
      }));
      onAnnounce(`Executed ${cell.type} notebook cell "${cell.title}".`);
    } finally {
      setRunning(false);
    }
  };

  const addNotebookCell = (type: NotebookCellType) => {
    const starter: Record<NotebookCellType, string> = {
      markdown: '### Experiment Notes\nDocument hypothesis and observations here.',
      python: 'values = [10, 20, 35, 50]\navg_val = round(sum(values) / len(values), 2)\nprint("Average:", avg_val)',
      sql: 'SELECT * FROM experiments ORDER BY accuracy DESC;',
      javascript: 'return { timestamp: new Date().toISOString(), status: "ok" };',
      devops: 'kubectl get pods -n prod\ndocker ps',
    };
    onUpdateRoom((prev) => ({
      ...prev,
      notebookCells: [
        ...prev.notebookCells,
        {
          id: `cell-${Date.now()}`,
          type,
          title: `New ${type.toUpperCase()} Cell`,
          code: starter[type],
          authorName: currentUser.name,
        },
      ],
    }));
  };

  const exportNotebookIpynb = () => {
    const nb = {
      nbformat: 4,
      nbformat_minor: 5,
      metadata: {
        kernelspec: { display_name: 'Python 3 (WASM)', language: 'python', name: 'python3' },
        elearningpad_room: room.slug,
      },
      cells: room.notebookCells.map((cell) => ({
        cell_type: cell.type === 'markdown' ? 'markdown' : 'code',
        metadata: { cell_runtime: cell.type, title: cell.title },
        source: cell.code.split('\n').map((l, i, arr) => (i < arr.length - 1 ? `${l}\n` : l)),
        outputs: cell.lastOutput
          ? [{ output_type: 'stream', name: 'stdout', text: [cell.lastOutput] }]
          : [],
        execution_count: null,
      })),
    };
    const blob = new Blob([JSON.stringify(nb, null, 2)], { type: 'application/x-ipynb+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${room.slug}.ipynb`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const submitTerminal = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = terminalInput.trim();
    if (!cmd) return;
    if (cmd === 'clear') {
      setTerminalHistory([]);
      setTerminalInput('');
      return;
    }
    const out = runDevOpsCommand(cmd, room.sandboxFiles);
    setTerminalHistory((prev) => [...prev, { cmd, out }]);
    setTerminalInput('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        className="card"
        style={{ padding: '8px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="mode-tabs" role="tablist" aria-label="Workbench Mode">
            <button
              type="button"
              role="tab"
              className="tab-btn"
              aria-selected={ideMode === 'workbench'}
              onClick={() => setIdeMode('workbench')}
            >
              <Code2 size={14} aria-hidden="true" /> 4-Pane Code Lab
            </button>
            <button
              type="button"
              role="tab"
              className="tab-btn"
              aria-selected={ideMode === 'notebook'}
              onClick={() => setIdeMode('notebook')}
            >
              <BookOpen size={14} aria-hidden="true" /> Interactive Notebook ({room.notebookCells.length})
            </button>
          </div>
          {ideMode === 'workbench' && activeFile && (
            <button type="button" className="btn btn-primary btn-sm" disabled={running} onClick={() => void executeActiveFile()}>
              <Play size={14} aria-hidden="true" /> {running ? 'Running…' : `Run ${activeFile.path}`}
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {activeFile && (
            <button type="button" className="btn btn-sm" onClick={() => onAskAssistant('socratic-debug', activeFile.content, lastResult?.error)}>
              <Sparkles size={14} aria-hidden="true" /> Socratic Debug
            </button>
          )}
          {activeFile && ['dockerfile', 'yaml', 'terraform'].includes(activeFile.language) && (
            <button type="button" className="btn btn-sm" onClick={() => onAskAssistant('devops-lint', activeFile.content)}>
              <ShieldAlert size={14} aria-hidden="true" /> Lint CloudOps Config
            </button>
          )}
          <button type="button" className="btn btn-sm" onClick={exportNotebookIpynb}>
            <Download size={14} aria-hidden="true" /> Export .ipynb
          </button>
        </div>
      </div>

      <div className={`workbench-grid ${compact ? 'compact' : ''}`}>
        <aside className="workbench-pane" aria-label="Workspace Files">
          <div className="workbench-pane-head">
            <span>Files &amp; Configs</span>
            <button type="button" className="btn btn-ghost btn-sm" style={{ minHeight: 24, padding: '2px 6px' }} onClick={createNewFile} aria-label="Create new Python file">
              <Plus size={14} aria-hidden="true" />
            </button>
          </div>
          <div style={{ padding: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {room.sandboxFiles.map((file) => (
              <button
                key={file.path}
                type="button"
                onClick={() => {
                  setActiveFilePath(file.path);
                  setIdeMode('workbench');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  padding: '7px 9px',
                  borderRadius: 7,
                  border: 0,
                  textAlign: 'left',
                  cursor: 'pointer',
                  background: activeFilePath === file.path && ideMode === 'workbench' ? 'var(--accent-soft)' : 'transparent',
                  color: 'var(--text)',
                  fontWeight: activeFilePath === file.path ? 700 : 500,
                  fontSize: '0.82rem',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  <FileCode2 size={14} aria-hidden="true" />
                  {file.path}
                </span>
                <span className="badge" style={{ fontSize: '0.66rem' }}>{file.language}</span>
              </button>
            ))}
          </div>
        </aside>

        <section className="workbench-pane" aria-label={ideMode === 'workbench' ? 'Code Editor' : 'Interactive Notebook'}>
          {ideMode === 'workbench' && activeFile ? (
            <>
              <div className="workbench-pane-head">
                <span className="mono">{activeFile.path}</span>
                <span className="badge badge-accent">{activeFile.language.toUpperCase()}</span>
              </div>
              <label htmlFor="workbench-code-editor" className="visually-hidden">Code editor for {activeFile.path}</label>
              <textarea
                id="workbench-code-editor"
                className="code-area"
                style={{ flex: 1, minHeight: 520 }}
                value={activeFile.content}
                onChange={(e) => updateFileContent(activeFile.path, e.target.value)}
                spellCheck={false}
              />
            </>
          ) : (
            <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-sm" onClick={() => addNotebookCell('python')}>+ Python Cell</button>
                <button type="button" className="btn btn-sm" onClick={() => addNotebookCell('sql')}>+ SQL Cell</button>
                <button type="button" className="btn btn-sm" onClick={() => addNotebookCell('javascript')}>+ JS Cell</button>
                <button type="button" className="btn btn-sm" onClick={() => addNotebookCell('devops')}>+ DevOps Cell</button>
                <button type="button" className="btn btn-sm" onClick={() => addNotebookCell('markdown')}>+ Markdown</button>
              </div>
              {room.notebookCells.map((cell, idx) => (
                <article key={cell.id} style={{ border: '1px solid var(--border-strong)', borderRadius: 10, overflow: 'hidden' }}>
                  <div className="workbench-pane-head">
                    <span>
                      [{idx + 1}] {cell.title}{' '}
                      <span className="badge badge-accent" style={{ marginLeft: 4 }}>{cell.type}</span>
                    </span>
                    {cell.type !== 'markdown' && (
                      <button type="button" className="btn btn-sm btn-primary" disabled={running} onClick={() => void runNotebookCell(cell.id)}>
                        <Play size={12} aria-hidden="true" /> Run
                      </button>
                    )}
                  </div>
                  <label htmlFor={`nb-cell-${cell.id}`} className="visually-hidden">{cell.title}</label>
                  <textarea
                    id={`nb-cell-${cell.id}`}
                    className="code-area"
                    style={{ minHeight: cell.type === 'markdown' ? 88 : 130 }}
                    value={cell.code}
                    spellCheck={cell.type === 'markdown'}
                    onChange={(e) =>
                      onUpdateRoom((prev) => ({
                        ...prev,
                        notebookCells: prev.notebookCells.map((c) =>
                          c.id === cell.id ? { ...c, code: e.target.value } : c
                        ),
                      }))
                    }
                  />
                  {(cell.lastOutput || cell.lastError) && (
                    <div
                      className="mono"
                      style={{
                        padding: '8px 12px',
                        fontSize: '0.78rem',
                        borderTop: '1px solid var(--border)',
                        background: cell.lastError ? 'var(--red-soft)' : 'var(--surface-2)',
                        color: cell.lastError ? 'var(--red)' : 'var(--text)',
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {cell.lastError ? `Error: ${cell.lastError}` : cell.lastOutput}
                      {cell.lastRunMs !== undefined && (
                        <div style={{ marginTop: 4, fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          Executed in {cell.lastRunMs} ms
                        </div>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
          <section className="workbench-pane" style={{ flex: 1 }} aria-label="Variable Explorer and SQL Schema">
            <div className="workbench-pane-head">
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${inspectorTab === 'variables' ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setInspectorTab('variables')}
                >
                  <Variable size={13} aria-hidden="true" /> Variables ({variables.length})
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${inspectorTab === 'sql-schema' ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setInspectorTab('sql-schema')}
                >
                  <Database size={13} aria-hidden="true" /> SQL Tables
                </button>
              </div>
            </div>

            <div style={{ padding: 8, overflowY: 'auto', maxHeight: 240 }}>
              {inspectorTab === 'variables' ? (
                variables.length === 0 ? (
                  <p style={{ margin: 6, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Run a Python script or notebook cell to inspect live variables, types, sizes, and values here.
                  </p>
                ) : (
                  <div className="data-table-wrap">
                    <table className="data-table">
                      <caption className="visually-hidden">Live Python variables</caption>
                      <thead>
                        <tr>
                          <th scope="col">Name</th>
                          <th scope="col">Type</th>
                          <th scope="col">Size</th>
                          <th scope="col">Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {variables.map((v) => (
                          <tr key={v.name}>
                            <td className="mono" style={{ fontWeight: 700 }}>{v.name}</td>
                            <td><span className="badge">{v.type}</span></td>
                            <td className="mono">{v.size}</td>
                            <td className="mono" style={{ fontSize: '0.75rem', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {v.preview}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {Object.entries(sqlSchema).map(([tableName, rows]) => (
                    <button
                      key={tableName}
                      type="button"
                      className="btn btn-sm"
                      style={{ justifyContent: 'space-between', width: '100%' }}
                      onClick={() => {
                        const res = runSQLQuery(`SELECT * FROM ${tableName} LIMIT 10;`, room.attendance, room.kanbanCards);
                        setLastResult(res);
                        setConsoleTab('output');
                      }}
                    >
                      <span className="mono">{tableName}</span>
                      <span className="badge">{rows.length} rows</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="workbench-pane" style={{ flex: 1.2 }} aria-label="Execution Console and DevOps Terminal">
            <div className="workbench-pane-head">
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${consoleTab === 'output' ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setConsoleTab('output')}
                >
                  Console / SQL
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${consoleTab === 'devops' ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setConsoleTab('devops')}
                >
                  <Terminal size={13} aria-hidden="true" /> DevOps Shell
                </button>
              </div>
              {lastResult && consoleTab === 'output' && <span className="badge">{lastResult.durationMs}ms</span>}
            </div>

            {consoleTab === 'output' ? (
              <div style={{ padding: 10, overflowY: 'auto', maxHeight: 300 }}>
                {!lastResult ? (
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Click <strong>Run</strong> to execute Python (WASM), SQL, or JavaScript in an isolated browser sandbox.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <span className="badge badge-accent">{lastResult.engine}</span>
                    {lastResult.error && (
                      <div style={{ background: 'var(--red-soft)', color: 'var(--red)', padding: 8, borderRadius: 8, fontSize: '0.8rem' }} className="mono">
                        {lastResult.error}
                      </div>
                    )}
                    {lastResult.stdout && (
                      <pre className="mono" style={{ margin: 0, fontSize: '0.78rem', whiteSpace: 'pre-wrap' }}>
                        {lastResult.stdout}
                      </pre>
                    )}
                    {lastResult.table && lastResult.table.rows.length > 0 && (
                      <div className="data-table-wrap">
                        <table className="data-table">
                          <caption className="visually-hidden">SQL query results</caption>
                          <thead>
                            <tr>
                              {lastResult.table.columns.map((col) => (
                                <th key={col} scope="col">{col}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {lastResult.table.rows.map((row, rIdx) => (
                              <tr key={rIdx}>
                                {lastResult.table!.columns.map((col) => (
                                  <td key={col} className="mono" style={{ fontSize: '0.76rem' }}>
                                    {String(row[col] ?? '')}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                <div className="terminal-box" role="log" aria-label="DevOps terminal output">
                  {terminalHistory.map((item, i) => (
                    <div key={i} style={{ marginBottom: 8 }}>
                      <div style={{ color: '#38bdf8' }}>$ {item.cmd}</div>
                      <pre style={{ margin: '2px 0 0', whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>{item.out}</pre>
                    </div>
                  ))}
                </div>
                <form onSubmit={submitTerminal} style={{ display: 'flex', gap: 6, padding: 8, borderTop: '1px solid var(--border)' }}>
                  <label htmlFor="devops-cmd" className="visually-hidden">Enter DevOps sandbox command</label>
                  <input id="devops-cmd" className="input mono" value={terminalInput} onChange={(e) => setTerminalInput(e.target.value)} placeholder="kubectl get pods | terraform plan | docker ps" />
                  <button type="submit" className="btn btn-sm btn-primary">Run</button>
                </form>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
