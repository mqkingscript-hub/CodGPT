import Editor from '@monaco-editor/react';
import JSZip from 'jszip';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  FilePlus2,
  FolderArchive,
  FolderOpen,
  MessageSquare,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppLanguage,
  EditorDiagnostic,
  ProjectFile,
  WorkspaceTab,
} from '../types/codgpt';
import {
  buildPreviewHtml,
  detectLanguageFromFilename,
  formatBytes,
  sanitizeFilename,
  validateCodeSyntaxQuick,
} from '../utils/codgpt';
import { UI_TEXT } from '../utils/i18n';
import { ensureMonacoSetup } from '../utils/monacoSetup';

interface WorkspacePanelProps {
  files: ProjectFile[];
  activeFileId: string;
  activeTab: WorkspaceTab;
  language: AppLanguage;
  onTabChange: (tab: WorkspaceTab) => void;
  onSelectFile: (id: string) => void;
  onUpdateFileContent: (id: string, content: string) => void;
  onCreateFile: (name: string) => void;
  onDeleteFile: (id: string) => void;
  onUploadProjectFiles: (fileList: FileList | null) => void;
  onAskAiToDebug: (file: ProjectFile, errorSummary: string) => void;
  onClosePanel?: () => void;
  fileUploadError: string | null;
}

export function WorkspacePanel({
  files,
  activeFileId,
  activeTab,
  language,
  onTabChange,
  onSelectFile,
  onUpdateFileContent,
  onCreateFile,
  onDeleteFile,
  onUploadProjectFiles,
  onAskAiToDebug,
  onClosePanel,
  fileUploadError,
}: WorkspacePanelProps) {
  const [copied, setCopied] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [creatingFile, setCreatingFile] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [previewErrors, setPreviewErrors] = useState<EditorDiagnostic[]>([]);
  const [monacoMarkers, setMonacoMarkers] = useState<EditorDiagnostic[]>([]);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    ensureMonacoSetup();
  }, []);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'codgpt-preview-error') {
        const msg = String(event.data.message || 'Runtime error in preview');
        const line = Number(event.data.line || 1);
        setPreviewErrors((prev) => {
          if (prev.some((e) => e.message === msg && e.line === line)) return prev;
          return [...prev.slice(-4), { file: 'preview', line, message: msg, severity: 'error' }];
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const activeFile = useMemo(
    () => files.find((f) => f.id === activeFileId) ?? files[0] ?? null,
    [files, activeFileId]
  );

  const quickDiagnostics = useMemo(() => {
    if (!activeFile) return [];
    return validateCodeSyntaxQuick(activeFile.path, activeFile.content);
  }, [activeFile]);

  const allDiagnostics = useMemo(() => {
    const merged: EditorDiagnostic[] = [...quickDiagnostics];
    for (const m of monacoMarkers) {
      if (!merged.some((d) => d.message === m.message && d.line === m.line)) {
        merged.push(m);
      }
    }
    if (activeTab === 'preview') {
      for (const e of previewErrors) merged.push(e);
    }
    return merged;
  }, [quickDiagnostics, monacoMarkers, previewErrors, activeTab]);

  const previewHtml = useMemo(() => buildPreviewHtml(files), [files]);

  const handleCopyCode = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleDownloadFile = (file: ProjectFile) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.path.split('/').pop() ?? file.path;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadZip = async () => {
    if (files.length === 0 || isExportingZip) return;
    setIsExportingZip(true);
    try {
      const zip = new JSZip();
      for (const f of files) {
        zip.file(sanitizeFilename(f.path), f.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'codgpt-project.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleSubmitNewFile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFileName.trim();
    if (!trimmed) return;
    onCreateFile(trimmed);
    setNewFileName('');
    setCreatingFile(false);
  };

  const handleRefreshPreview = () => {
    setPreviewErrors([]);
    setPreviewKey((k) => k + 1);
  };

  return (
    <section
      className="flex h-full min-h-0 flex-col bg-[#09090d] border-l border-[#1d1d26]"
      aria-label="Code workspace"
    >
      {/* Workspace Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#1b1b24] bg-[#0b0b10] px-3 py-2">
        <div
          className="inline-flex items-center gap-1 rounded-lg bg-[#121218] p-1 border border-[#20202a]"
          role="tablist"
          aria-label="Workspace view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'editor'}
            onClick={() => onTabChange('editor')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'editor' ? 'bg-red-700 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{UI_TEXT.editor[language]}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'preview'}
            onClick={() => {
              setPreviewErrors([]);
              onTabChange('preview');
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'preview' ? 'bg-red-700 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{UI_TEXT.preview[language]}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'files'}
            onClick={() => onTabChange('files')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'files' ? 'bg-red-700 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{UI_TEXT.files[language]}</span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={files.length === 0 || isExportingZip}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#262632] bg-[#13131b] px-2.5 py-1 text-xs font-medium text-zinc-200 hover:border-red-800/70 hover:text-white disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            title={UI_TEXT.downloadZip[language]}
          >
            <FolderArchive className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
            <span className="hidden sm:inline">{UI_TEXT.downloadZip[language]}</span>
          </button>

          {onClosePanel && (
            <button
              type="button"
              onClick={onClosePanel}
              aria-label="Close workspace panel"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: MONACO EDITOR */}
      {activeTab === 'editor' && (
        <div className="flex flex-1 min-h-0 flex-col">
          {/* File tabs */}
          <div className="flex items-center justify-between gap-2 border-b border-[#1b1b24] bg-[#0d0d13] px-2">
            <div className="flex items-center overflow-x-auto min-w-0">
              {files.map((file) => {
                const isActive = file.id === activeFile?.id;
                return (
                  <div
                    key={file.id}
                    className={`group flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-mono shrink-0 transition-colors ${
                      isActive
                        ? 'border-red-600 bg-[#09090d] text-white'
                        : 'border-transparent text-zinc-400 hover:bg-[#13131b] hover:text-zinc-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectFile(file.id)}
                      className="whitespace-nowrap"
                    >
                      {file.path}
                    </button>
                    {files.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteFile(file.id)}
                        aria-label={`Close and delete ${file.path}`}
                        className="text-zinc-600 hover:text-red-400 transition-colors"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {activeFile && (
              <div className="flex items-center gap-1 py-1 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
                  title={UI_TEXT.copy[language]}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadFile(activeFile)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
                  aria-label={`Download ${activeFile.path}`}
                  title={UI_TEXT.download[language]}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Monaco instance */}
          <div className="flex-1 min-h-0" data-testid="monaco-editor-container">
            {activeFile ? (
              <Editor
                height="100%"
                path={activeFile.path}
                language={detectLanguageFromFilename(activeFile.path)}
                value={activeFile.content}
                theme="codgpt-dark"
                beforeMount={(monacoInstance) => {
                  monacoInstance.editor.defineTheme('codgpt-dark', {
                    base: 'vs-dark',
                    inherit: true,
                    rules: [
                      { token: 'comment', foreground: '6b7280', fontStyle: 'italic' },
                      { token: 'keyword', foreground: 'f87171' },
                      { token: 'string', foreground: 'fca5a5' },
                      { token: 'number', foreground: 'fb923c' },
                      { token: 'type', foreground: 'e4e4e7' },
                      { token: 'function', foreground: 'fda4af' },
                      { token: 'identifier', foreground: 'f4f4f5' },
                      { token: 'tag', foreground: 'f87171' },
                      { token: 'attribute.name', foreground: 'fca5a5' },
                      { token: 'attribute.value', foreground: 'e4e4e7' },
                    ],
                    colors: {
                      'editor.background': '#09090d',
                      'editor.foreground': '#f4f4f5',
                      'editorCursor.foreground': '#ff2a3c',
                      'editor.lineHighlightBackground': '#13131b',
                      'editorLineNumber.foreground': '#52525b',
                      'editorLineNumber.activeForeground': '#ef4444',
                      'editor.selectionBackground': '#7f1d1d66',
                      'editor.inactiveSelectionBackground': '#3f3f4644',
                      'editorGutter.background': '#09090d',
                      'editorWidget.background': '#111117',
                      'editorWidget.border': '#272732',
                    },
                  });
                }}
                onMount={(_editor, monacoInstance) => {
                  monacoInstance.editor.setTheme('codgpt-dark');
                }}
                onChange={(val) => onUpdateFileContent(activeFile.id, val ?? '')}
                onValidate={(markers) => {
                  const mapped: EditorDiagnostic[] = markers
                    .filter((m) => m.severity >= 4)
                    .slice(0, 6)
                    .map((m) => ({
                      file: activeFile.path,
                      line: m.startLineNumber,
                      message: m.message,
                      severity: m.severity >= 8 ? 'error' : 'warning',
                    }));
                  setMonacoMarkers(mapped);
                }}
                options={{
                  fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                  fontSize: 13,
                  lineHeight: 21,
                  minimap: { enabled: false },
                  padding: { top: 12, bottom: 12 },
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  tabSize: 2,
                  wordWrap: 'on',
                  renderLineHighlight: 'line',
                  bracketPairColorization: { enabled: true },
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center p-6 text-sm text-zinc-500">
                No file open. Create or upload a file in the Files tab.
              </div>
            )}
          </div>

          {/* Error & diagnostics drawer */}
          <div className="border-t border-[#1b1b24] bg-[#0b0b10] px-3 py-2 max-h-32 overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <AlertCircle
                  className={`h-3.5 w-3.5 ${allDiagnostics.length > 0 ? 'text-red-400' : 'text-zinc-500'}`}
                  aria-hidden="true"
                />
                <span className={allDiagnostics.length > 0 ? 'text-red-300 font-medium' : 'text-zinc-400'}>
                  {allDiagnostics.length > 0
                    ? `${allDiagnostics.length} ${UI_TEXT.errors[language]}`
                    : UI_TEXT.noErrors[language]}
                </span>
              </div>
              {activeFile && allDiagnostics.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onAskAiToDebug(
                      activeFile,
                      allDiagnostics.map((d) => `Line ${d.line}: ${d.message}`).join('\n')
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md bg-red-950/60 border border-red-800/60 px-2 py-0.5 text-[11px] font-medium text-red-200 hover:bg-red-900/60 transition-colors"
                >
                  <MessageSquare className="h-3 w-3" aria-hidden="true" />
                  Fix with Debug Mode
                </button>
              )}
            </div>

            {allDiagnostics.length > 0 && (
              <ul className="mt-1.5 space-y-1">
                {allDiagnostics.map((diag, i) => (
                  <li key={`${diag.file}-${diag.line}-${i}`} className="text-[11px] font-mono text-red-300/90">
                    {diag.file}:{diag.line} — {diag.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LIVE HTML/CSS/JS PREVIEW */}
      {activeTab === 'preview' && (
        <div className="flex flex-1 min-h-0 flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-[#1b1b24] bg-[#0d0d13] px-3 py-1.5">
            <span className="text-xs text-zinc-400">
              Sandboxed Live Preview · HTML / CSS / JS
            </span>
            <button
              type="button"
              onClick={handleRefreshPreview}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{UI_TEXT.refreshPreview[language]}</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 bg-[#08080c]">
            <iframe
              key={previewKey}
              title="CodGPT live HTML CSS JS preview"
              sandbox="allow-scripts"
              srcDoc={previewHtml}
              className="h-full w-full border-0 bg-[#08080c]"
              data-testid="live-preview-iframe"
            />
          </div>

          {previewErrors.length > 0 && (
            <div className="border-t border-red-900/60 bg-red-950/30 px-3 py-2 max-h-28 overflow-y-auto">
              {previewErrors.map((err, i) => (
                <p key={i} className="text-xs font-mono text-red-200">
                  Line {err.line}: {err.message}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FILE MANAGER */}
      {activeTab === 'files' && (
        <div className="flex flex-1 min-h-0 flex-col p-4 overflow-y-auto">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <button
              type="button"
              onClick={() => setCreatingFile((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-600 transition-colors"
            >
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{UI_TEXT.newFile[language]}</span>
            </button>

            <input
              ref={uploadInputRef}
              type="file"
              multiple
              className="hidden"
              accept=".py,.js,.mjs,.jsx,.ts,.tsx,.html,.htm,.css,.scss,.json,.md,.txt,.sql,.yml,.yaml,.csv,.sh"
              onChange={(e) => {
                onUploadProjectFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a2a36] bg-[#121218] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-red-800/60 hover:text-white transition-colors"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{UI_TEXT.uploadFiles[language]}</span>
            </button>
          </div>

          {fileUploadError && (
            <div className="mb-3 rounded-lg border border-red-800/70 bg-red-950/30 px-3 py-2 text-xs text-red-200">
              {fileUploadError}
            </div>
          )}

          {creatingFile && (
            <form onSubmit={handleSubmitNewFile} className="mb-4 flex gap-2">
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="e.g. script.py or src/utils.js"
                aria-label="New file path"
                className="flex-1 rounded-lg border border-[#2a2a36] bg-[#101016] px-3 py-1.5 text-xs font-mono text-white placeholder:text-zinc-500 focus:border-red-700 focus:outline-none"
                autoFocus
              />
              <button
                type="submit"
                className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-600 transition-colors"
              >
                Create
              </button>
            </form>
          )}

          <div className="divide-y divide-[#1c1c25] rounded-xl border border-[#1f1f29] bg-[#0d0d13]">
            {files.length === 0 ? (
              <p className="p-6 text-center text-xs text-zinc-500">
                No files in workspace yet.
              </p>
            ) : (
              files.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-[#13131b] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectFile(file.id);
                      onTabChange('editor');
                    }}
                    className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                  >
                    <FileCode2 className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <span className="block text-xs font-mono font-medium text-zinc-100 truncate">
                        {file.path}
                      </span>
                      <span className="text-[11px] text-zinc-500 tabular-nums">
                        {file.language} · {formatBytes(new Blob([file.content]).size)}
                        {file.source ? ` · ${file.source}` : ''}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onAskAiToDebug(
                          file,
                          'Please analyze this file for bugs, security risks, and code quality improvements.'
                        )
                      }
                      aria-label={`Analyze ${file.path} in chat`}
                      title="Analyze in chat"
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-red-950/50 hover:text-red-200 transition-colors"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadFile(file)}
                      aria-label={`Download ${file.path}`}
                      title={UI_TEXT.download[language]}
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    {files.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteFile(file.id)}
                        aria-label={`Delete ${file.path}`}
                        title={UI_TEXT.deleteFile[language]}
                        className="rounded-md p-1.5 text-zinc-400 hover:bg-red-950/60 hover:text-red-300 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
}
