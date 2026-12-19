import type { ProjectFile } from '../types/codgpt';

export const STARTER_PROJECT_FILES: ProjectFile[] = [
  {
    id: 'starter_html',
    path: 'index.html',
    language: 'html',
    source: 'starter',
    updatedAt: 1700000000000,
    content: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>CodGPT Live Sandbox</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <main class="card">
      <h1>CodGPT Preview Sandbox</h1>
      <p>Edit <code>index.html</code>, <code>styles.css</code>, or <code>app.js</code> — or ask CodGPT in <strong>Advanced Mode</strong> to generate a complete project here.</p>
      <div class="controls">
        <button id="countBtn" type="button">Run Counter</button>
        <span id="counterOutput">Clicks: 0</span>
      </div>
    </main>
    <script src="app.js"></script>
  </body>
</html>
`,
  },
  {
    id: 'starter_css',
    path: 'styles.css',
    language: 'css',
    source: 'starter',
    updatedAt: 1700000000000,
    content: `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  font-family: system-ui, -apple-system, sans-serif;
  background: #08080c;
  color: #f4f4f5;
}

.card {
  width: 100%;
  max-width: 520px;
  padding: 28px;
  border-radius: 14px;
  background: #121218;
  border: 1px solid #272732;
}

h1 {
  margin: 0 0 10px;
  font-size: 1.5rem;
  letter-spacing: -0.02em;
}

p {
  margin: 0 0 20px;
  line-height: 1.6;
  color: #a1a1aa;
  font-size: 0.95rem;
}

code {
  color: #fca5a5;
  background: rgba(153, 27, 27, 0.25);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 0.85em;
}

.controls {
  display: flex;
  align-items: center;
  gap: 14px;
}

button {
  background: #dc2626;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 10px 18px;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 150ms ease, transform 120ms ease;
}

button:hover {
  background: #ef4444;
}

button:active {
  transform: scale(0.98);
}

#counterOutput {
  font-variant-numeric: tabular-nums;
  color: #e4e4e7;
  font-size: 0.95rem;
}
`,
  },
  {
    id: 'starter_js',
    path: 'app.js',
    language: 'javascript',
    source: 'starter',
    updatedAt: 1700000000000,
    content: `const btn = document.getElementById('countBtn');
const output = document.getElementById('counterOutput');

let count = 0;

if (btn && output) {
  btn.addEventListener('click', () => {
    count += 1;
    output.textContent = \`Clicks: \${count}\`;
  });
}
`,
  },
  {
    id: 'starter_py',
    path: 'main.py',
    language: 'python',
    source: 'starter',
    updatedAt: 1700000000000,
    content: `"""CodGPT starter Python module."""

from dataclasses import dataclass


@dataclass
class Task:
    title: str
    done: bool = False


def summarize(tasks: list[Task]) -> dict[str, int]:
    completed = sum(1 for task in tasks if task.done)
    return {
        "total": len(tasks),
        "completed": completed,
        "remaining": len(tasks) - completed,
    }


if __name__ == "__main__":
    sample = [
        Task("Draft API schema", done=True),
        Task("Connect Monaco editor", done=True),
        Task("Review security rules", done=False),
    ]
    print(summarize(sample))
`,
  },
];
