import type { AIMode, AppLanguage } from '../types/codgpt';

export interface ModeMeta {
  id: AIMode;
  label: Record<AppLanguage, string>;
  shortDesc: Record<AppLanguage, string>;
  hint: Record<AppLanguage, string>;
}

export const AI_MODES: ModeMeta[] = [
  {
    id: 'fast',
    label: { en: 'Fast', km: 'លឿន' },
    shortDesc: { en: 'Generate code quickly', km: 'បង្កើតកូដយ៉ាងរហ័ស' },
    hint: { en: 'Quick answers & snippets', km: 'ចម្លើយ និងកូដរហ័ស' },
  },
  {
    id: 'smart',
    label: { en: 'Smart', km: 'ឆ្លាតវៃ' },
    shortDesc: { en: 'Analyze before generating', km: 'វិភាគសំណើមុនបង្កើតកូដ' },
    hint: { en: 'Structured reasoning & clean code', km: 'ការវិភាគ និងកូដមានរបៀប' },
  },
  {
    id: 'advanced',
    label: { en: 'Advanced', km: 'កម្រិតខ្ពស់' },
    shortDesc: { en: 'Multi-file complete projects', km: 'បង្កើតគម្រោងពេញលេញច្រើនឯកសារ' },
    hint: { en: 'Syncs directly to editor tabs', km: 'ផ្ញើឯកសារទៅកាន់កម្មវិធីកែកូដ' },
  },
  {
    id: 'debug',
    label: { en: 'Debug', km: 'កែកំហុស' },
    shortDesc: { en: 'Find errors & generate fixes', km: 'រកកំហុស និងបង្កើតកូដកែតម្រូវ' },
    hint: { en: 'Root-cause diagnostics & patch', km: 'វិភាគមូលហេតុ និងកែប្រែ' },
  },
];

export const UI_TEXT = {
  newChat: { en: 'New Chat', km: 'ការជជែកថ្មី' },
  history: { en: 'History', km: 'ប្រវត្តិជជែក' },
  noHistory: { en: 'No saved chats yet', km: 'មិនទាន់មានប្រវត្តិជជែកទេ' },
  searchChats: { en: 'Search chats...', km: 'ស្វែងរកការជជែក...' },
  settings: { en: 'Settings', km: 'ការកំណត់' },
  workspace: { en: 'Workspace', km: 'កន្លែងធ្វើការ' },
  chat: { en: 'Chat', km: 'ជជែក' },
  editor: { en: 'Editor', km: 'កម្មវិធីកែកូដ' },
  preview: { en: 'Preview', km: 'មើលលទ្ធផល' },
  files: { en: 'Files', km: 'ឯកសារ' },
  webSearch: { en: 'Web Search', km: 'ស្វែងរកតាមវេប' },
  upload: { en: 'Attach', km: 'ភ្ជាប់ឯកសារ' },
  voiceInput: { en: 'Voice', km: 'សំឡេង' },
  listening: { en: 'Listening...', km: 'កំពុងស្តាប់...' },
  send: { en: 'Send', km: 'ផ្ញើ' },
  stop: { en: 'Stop', km: 'ឈប់' },
  copy: { en: 'Copy', km: 'ចម្លង' },
  copied: { en: 'Copied', km: 'បានចម្លង' },
  regenerate: { en: 'Regenerate', km: 'បង្កើតឡើងវិញ' },
  readAloud: { en: 'Listen', km: 'ស្តាប់' },
  stopSpeaking: { en: 'Stop Audio', km: 'ឈប់ស្តាប់' },
  openInEditor: { en: 'Open in Editor', km: 'បើកក្នុង Editor' },
  download: { en: 'Download', km: 'ទាញយក' },
  downloadZip: { en: 'Download ZIP', km: 'ទាញយក ZIP' },
  exportChat: { en: 'Export', km: 'នាំចេញ' },
  guestSession: { en: 'Local guest session', km: 'វគ្គភ្ញៀវក្នុងឧបករណ៍' },
  placeholder: {
    en: 'Ask CodGPT to write, analyze, or debug code...',
    km: 'សួរ CodGPT ដើម្បីសរសេរ វិភាគ ឬកែកំហុសកូដ...',
  },
  welcomeTitle: {
    en: 'What are we building?',
    km: 'តើយើងកំពុងបង្កើតអ្វីថ្ងៃនេះ?',
  },
  welcomeSubtitle: {
    en: 'Write, analyze, debug, and preview Python, JavaScript, HTML, and CSS in English or Khmer.',
    km: 'សរសេរ វិភាគ កែកំហុស និងមើលលទ្ធផល Python, JavaScript, HTML និង CSS ជាភាសាខ្មែរ ឬអង់គ្លេស។',
  },
  starterPrompts: {
    en: [
      {
        mode: 'fast' as AIMode,
        title: 'Python REST API Helper',
        prompt: 'Write a clean Python utility using urllib/json to fetch, retry, and parse a REST API with proper error handling.',
      },
      {
        mode: 'smart' as AIMode,
        title: 'Analyze Async JavaScript',
        prompt: 'Explain the difference between Promise.all, Promise.allSettled, and Promise.race with practical JavaScript examples.',
      },
      {
        mode: 'advanced' as AIMode,
        title: 'Build Interactive Pomodoro App',
        prompt: 'Create a complete dark red and black Pomodoro timer web app with index.html, styles.css, and app.js that runs in live preview.',
      },
      {
        mode: 'debug' as AIMode,
        title: 'Debug Memory Leak in JS',
        prompt: 'Help me debug a JavaScript setInterval memory leak and show the root cause and corrected pattern.',
      },
    ],
    km: [
      {
        mode: 'fast' as AIMode,
        title: 'ឧបករណ៍ Python REST API',
        prompt: 'សរសេរកូដ Python ស្អាតមួយដើម្បីទាញយកទិន្នន័យពី REST API ជាមួយការគ្រប់គ្រងកំហុស និង retry។',
      },
      {
        mode: 'smart' as AIMode,
        title: 'វិភាគ Async JavaScript',
        prompt: 'ពន្យល់ពីភាពខុសគ្នារវាង Promise.all, Promise.allSettled និង Promise.race ជាមួយឧទាហរណ៍ JavaScript។',
      },
      {
        mode: 'advanced' as AIMode,
        title: 'បង្កើតកម្មវិធី Pomodoro Timer',
        prompt: 'បង្កើតកម្មវិធី Pomodoro Timer ពណ៌ក្រហម-ខ្មៅ ដោយមាន index.html, styles.css និង app.js សម្រាប់មើលផ្ទាល់។',
      },
      {
        mode: 'debug' as AIMode,
        title: 'កែកំហុស Memory Leak ក្នុង JS',
        prompt: 'ជួយវិភាគ និងកែកំហុស memory leak ដែលបង្កឡើងដោយ setInterval ក្នុង JavaScript។',
      },
    ],
  },
  sources: { en: 'Web Sources', km: 'ប្រភពពីវេប' },
  thinking: { en: 'Reasoning', km: 'ការវិភាគ' },
  errors: { en: 'Problems', km: 'បញ្ហា' },
  noErrors: { en: 'No syntax issues detected', km: 'មិនមានកំហុសវាក្យសម្ព័ន្ធទេ' },
  uploadFiles: { en: 'Upload File', km: 'ផ្ទុកឯកសារឡើង' },
  newFile: { en: 'New File', km: 'ឯកសារថ្មី' },
  deleteFile: { en: 'Delete', km: 'លុប' },
  refreshPreview: { en: 'Refresh', km: 'ផ្ទុកឡើងវិញ' },
  clearHistory: { en: 'Clear All Chats', km: 'លុបការជជែកទាំងអស់' },
};
