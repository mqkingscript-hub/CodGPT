# CodGPT — Red & Black AI Coding Assistant

CodGPT is a full-stack AI coding assistant designed with a deep red and obsidian black interface, supporting English and Khmer languages, four specialized AI modes, a built-in Monaco code editor, live sandboxed HTML/CSS/JS preview, web search grounding, voice input/output, file uploads, and ZIP project export.

## Features

- **Four AI Modes**:
  - **Fast Mode**: Rapid code generation with minimal reasoning latency.
  - **Smart Mode**: Deep request analysis before writing clean production code.
  - **Advanced Mode**: Multi-file project generation (`lang:path/to/file`) synced directly into the editor and file explorer.
  - **Debug Mode**: Root-cause error detection, explanation, and corrected patch output.
- **Modular Custom AI Engine Architecture** (`server/ai/`):
  - `modelAdapter.ts`: Provider-agnostic `ModelAdapter` interface ready to plug in a future independently trained CodGPT model without changing orchestration logic.
  - `promptManager.ts`: Mode-specific, bilingual (English / Khmer) system instructions and templates.
  - `contextManager.ts`: Conversation windowing, attachment framing, and token-safe context formatting.
  - `pipelines.ts`: Code generation, code analysis, and debugging pipelines.
  - `orchestrator.ts`: Central orchestration layer executing streaming SSE responses via `@google/genai` Interactions API.
- **Monaco Code Editor & Live Preview**:
  - Multi-tab editor with syntax highlighting for Python, JavaScript, TypeScript, HTML, CSS, JSON, and Markdown.
  - Live syntax/bracket validation and sandboxed `iframe` preview for HTML/CSS/JS projects.
- **File System & Project Export**:
  - Upload code files (`.py`, `.js`, `.ts`, `.html`, `.css`, `.json`, `.md`, `.txt`, etc.) and images (`.png`, `.jpg`, `.webp`, `.gif`) with strict server and client size/type validation.
  - Download single files or export the entire workspace as a `.zip` archive via `JSZip`.
- **Web Search & Voice**:
  - Toggleable Google Search grounding with clickable citation links.
  - Browser Speech-to-Text voice input and Text-to-Speech read-aloud output.
- **Bilingual Support & Local Guest Sessions**:
  - Switch smoothly between English and Khmer (`ភាសាខ្មែរ`).
  - Guest chat history and workspace files persist locally in the browser, with full conversation export (JSON / Markdown).

## Installation & Running

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables based on `.env.example` (set `GEMINI_API_KEY` in the runtime secrets panel).
3. Start the full-stack server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```
5. Run unit tests:
   ```bash
   npx --yes tsx --test src/utils/codgpt.test.ts
   ```

## Security Safeguards

- All AI API calls run strictly on the Express backend (`server.ts`); no API keys are exposed to the browser.
- Uploaded files are strictly validated by MIME type, extension allowlist, and size limits (5 MB per file, max 5 attachments per message).
- Arbitrary uploaded code is never executed on the server.
- Live HTML/CSS/JS previews run inside a restricted sandboxed `iframe` (`sandbox="allow-scripts"`).
- Request payloads are validated with `zod` before hitting the AI orchestrator.

## Future Custom Model & Database Readiness

- **Model Integration**: Implement the `ModelAdapter` interface in `server/ai/modelAdapter.ts` (`streamGenerate`) to connect a future independently trained CodGPT model. Register it in `server/ai/orchestrator.ts` via the adapter registry.
- **Database Migration**: Persistence types in `src/types/codgpt.ts` mirror a clean relational schema (`sessions`, `messages`, `attachments`, `project_files`) ready for migration from local guest storage to SQLite or PostgreSQL without refactoring UI components.
