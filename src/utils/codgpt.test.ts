import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPreviewHtml,
  detectLanguageFromFilename,
  extractCodeBlocks,
  formatConversationAsMarkdown,
  sanitizeFilename,
  validateCodeSyntaxQuick,
  validateUploadFile,
} from './codgpt';

test('sanitizeFilename blocks path traversal and unsafe characters', () => {
  assert.equal(sanitizeFilename('../../etc/passwd'), 'etc/passwd');
  assert.equal(sanitizeFilename('src\\app main.py'), 'src/app_main.py');
  assert.equal(sanitizeFilename('///'), 'untitled.txt');
});

test('detectLanguageFromFilename maps core CodGPT languages', () => {
  assert.equal(detectLanguageFromFilename('main.py'), 'python');
  assert.equal(detectLanguageFromFilename('app.js'), 'javascript');
  assert.equal(detectLanguageFromFilename('index.html'), 'html');
  assert.equal(detectLanguageFromFilename('styles.css'), 'css');
  assert.equal(detectLanguageFromFilename('config.json'), 'json');
});

test('validateUploadFile accepts valid code and image files and rejects invalid or oversized files', () => {
  const pyOk = validateUploadFile({ name: 'script.py', size: 1200, type: 'text/x-python' });
  assert.equal(pyOk.ok, true);
  if (pyOk.ok) assert.equal(pyOk.kind, 'code');

  const imgOk = validateUploadFile({ name: 'ui.png', size: 2048, type: 'image/png' });
  assert.equal(imgOk.ok, true);
  if (imgOk.ok) assert.equal(imgOk.kind, 'image');

  const badExt = validateUploadFile({ name: 'malware.exe', size: 512, type: 'application/octet-stream' });
  assert.equal(badExt.ok, false);

  const tooBig = validateUploadFile({ name: 'big.js', size: 6 * 1024 * 1024, type: 'text/javascript' });
  assert.equal(tooBig.ok, false);
});

test('extractCodeBlocks parses named multi-file fenced blocks', () => {
  const md = [
    'Here is your project:',
    '```html:index.html',
    '<h1>Hello</h1>',
    '```',
    '```python main.py',
    'print("hi")',
    '```',
    '```js',
    'console.log(1)',
    '```',
  ].join('\n');

  const blocks = extractCodeBlocks(md);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].filename, 'index.html');
  assert.equal(blocks[0].language, 'html');
  assert.equal(blocks[1].filename, 'main.py');
  assert.equal(blocks[1].language, 'python');
  assert.equal(blocks[2].filename, null);
  assert.equal(blocks[2].language, 'js');
});

test('buildPreviewHtml inlines CSS and JS into HTML and strips duplicate external tags', () => {
  const doc = buildPreviewHtml([
    {
      id: '1',
      path: 'index.html',
      language: 'html',
      content: '<html><head><link rel="stylesheet" href="styles.css"></head><body><script src="app.js"></script></body></html>',
      updatedAt: 1,
    },
    { id: '2', path: 'styles.css', language: 'css', content: 'body { color: red; }', updatedAt: 1 },
    { id: '3', path: 'app.js', language: 'javascript', content: 'console.log("ok")', updatedAt: 1 },
  ]);
  assert.match(doc, /body \{ color: red; \}/);
  assert.match(doc, /console\.log\("ok"\)/);
  assert.doesNotMatch(doc, /<link[^>]*href="styles\.css"/);
});

test('validateCodeSyntaxQuick detects JSON errors and unmatched brackets', () => {
  assert.equal(validateCodeSyntaxQuick('data.json', '{ "a": 1 }').length, 0);
  assert.equal(validateCodeSyntaxQuick('data.json', '{ "a": }').length, 1);
  const jsErrors = validateCodeSyntaxQuick('app.js', 'function foo() { return (1 + 2; }');
  assert.ok(jsErrors.length >= 1);
  assert.ok(jsErrors.some((d) => d.message.includes('Unmatched closing')));
  assert.equal(validateCodeSyntaxQuick('main.py', 'def f(x):\n    return [x, (x + 1)]').length, 0);
});

test('formatConversationAsMarkdown includes title, messages, and sources', () => {
  const md = formatConversationAsMarkdown({
    id: 'c1',
    title: 'Test Chat',
    mode: 'smart',
    language: 'en',
    createdAt: 1000,
    updatedAt: 2000,
    messages: [
      { id: 'm1', sessionId: 'c1', role: 'user', content: 'Hello', mode: 'smart', createdAt: 1000 },
      {
        id: 'm2',
        sessionId: 'c1',
        role: 'assistant',
        content: 'World',
        mode: 'smart',
        createdAt: 1500,
        sources: [{ title: 'MDN', url: 'https://developer.mozilla.org' }],
      },
    ],
  });
  assert.match(md, /# Test Chat/);
  assert.match(md, /\[MDN\]\(https:\/\/developer\.mozilla\.org\)/);
});
