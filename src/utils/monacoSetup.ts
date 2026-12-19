import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/editor/editor.worker?worker';
import cssWorker from 'monaco-editor/language/css/css.worker?worker';
import htmlWorker from 'monaco-editor/language/html/html.worker?worker';
import jsonWorker from 'monaco-editor/language/json/json.worker?worker';
import tsWorker from 'monaco-editor/language/typescript/ts.worker?worker';

let initialized = false;

export function ensureMonacoSetup(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  (self as unknown as { MonacoEnvironment: unknown }).MonacoEnvironment = {
    getWorker(_moduleId: string, label: string) {
      if (label === 'json') return new jsonWorker();
      if (label === 'css' || label === 'scss' || label === 'less') return new cssWorker();
      if (label === 'html' || label === 'handlebars' || label === 'razor') return new htmlWorker();
      if (label === 'typescript' || label === 'javascript') return new tsWorker();
      return new editorWorker();
    },
  };

  loader.config({ monaco });

  monaco.editor.defineTheme('codgpt-dark', {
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
}
