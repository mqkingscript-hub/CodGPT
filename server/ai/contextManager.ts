import type { ModelInputPart } from './modelAdapter';

export interface HistoryTurnInput {
  role: 'user' | 'assistant';
  content: string;
  attachments?: Array<{
    name: string;
    kind: 'code' | 'image';
    mimeType: string;
    textContent?: string;
    base64Data?: string;
  }>;
}

const MAX_HISTORY_TURNS = 14;
const MAX_CODE_CHARS_PER_FILE = 28000;
const MAX_TOTAL_HISTORY_CHARS = 48000;

export function buildContextInputParts(
  history: HistoryTurnInput[],
  workspaceContext?: Array<{ path: string; language: string; content: string }>
): ModelInputPart[] {
  const recentTurns = history.slice(-MAX_HISTORY_TURNS);
  const parts: ModelInputPart[] = [];
  const imageParts: ModelInputPart[] = [];
  const sections: string[] = [];

  if (workspaceContext && workspaceContext.length > 0) {
    const fileLines = workspaceContext.slice(0, 6).map((f) => {
      const trimmed = f.content.slice(0, 6000);
      return `File: ${f.path}\n\`\`\`${f.language}\n${trimmed}\n\`\`\``;
    });
    sections.push(
      `[OPEN WORKSPACE FILES (for reference only; edit or explain when relevant)]\n${fileLines.join('\n\n')}`
    );
  }

  // Build transcript of prior turns for reliable stateless multi-turn memory
  if (recentTurns.length > 1) {
    const prior = recentTurns.slice(0, -1);
    const lines: string[] = [];
    let used = 0;

    for (let i = prior.length - 1; i >= 0; i--) {
      const turn = prior[i];
      const attachmentText = (turn.attachments ?? [])
        .filter((a) => a.kind === 'code' && a.textContent)
        .map((a) => `\n[Attached file: ${a.name}]\n${a.textContent!.slice(0, 4000)}`)
        .join('');
      const entry = `${turn.role === 'user' ? 'User' : 'CodGPT'}: ${turn.content}${attachmentText}`;
      if (used + entry.length > MAX_TOTAL_HISTORY_CHARS && lines.length > 0) {
        break;
      }
      lines.unshift(entry);
      used += entry.length;
    }

    sections.push(`[CONVERSATION HISTORY]\n${lines.join('\n\n')}`);
  }

  const latest = recentTurns[recentTurns.length - 1];
  if (!latest) {
    throw new Error('At least one user message is required.');
  }

  const currentParts: string[] = [];
  for (const att of latest.attachments ?? []) {
    if (att.kind === 'code' && att.textContent) {
      const snippet = att.textContent.slice(0, MAX_CODE_CHARS_PER_FILE);
      currentParts.push(`[UPLOADED CODE FILE: ${att.name}]\n\`\`\`\n${snippet}\n\`\`\``);
    } else if (att.kind === 'image' && att.base64Data) {
      imageParts.push({
        type: 'image',
        mime_type: att.mimeType,
        data: att.base64Data,
      });
      currentParts.push(`[UPLOADED IMAGE: ${att.name}]`);
    }
  }

  currentParts.push(latest.content);
  sections.push(`[CURRENT REQUEST]\n${currentParts.join('\n\n')}`);

  parts.push(...imageParts);
  parts.push({
    type: 'text',
    text: sections.join('\n\n---\n\n'),
  });

  return parts;
}
