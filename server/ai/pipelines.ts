import type { AIMode } from '../../src/types/codgpt';

export interface PipelineConfig {
  mode: AIMode;
  name: string;
  pipeline: 'code-generation' | 'code-analysis' | 'project-generation' | 'debugging';
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  description: string;
}

export const PIPELINE_CONFIGS: Record<AIMode, PipelineConfig> = {
  fast: {
    mode: 'fast',
    name: 'Fast Mode',
    pipeline: 'code-generation',
    thinkingLevel: 'minimal',
    description: 'Generates clean code immediately with lowest latency.',
  },
  smart: {
    mode: 'smart',
    name: 'Smart Mode',
    pipeline: 'code-analysis',
    thinkingLevel: 'high',
    description: 'Analyzes requirements, edge cases, and trade-offs before generating code.',
  },
  advanced: {
    mode: 'advanced',
    name: 'Advanced Mode',
    pipeline: 'project-generation',
    thinkingLevel: 'high',
    description: 'Architects complete multi-file projects synced directly into the editor.',
  },
  debug: {
    mode: 'debug',
    name: 'Debug Mode',
    pipeline: 'debugging',
    thinkingLevel: 'high',
    description: 'Identifies root causes, explains errors, and produces fixed code patches.',
  },
};

export function getPipelineForMode(mode: AIMode): PipelineConfig {
  return PIPELINE_CONFIGS[mode] ?? PIPELINE_CONFIGS.smart;
}
