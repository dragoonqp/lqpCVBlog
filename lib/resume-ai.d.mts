import type { importResume } from './resume-import.mjs';
export type Fragment = {
  section: 'work' | 'project';
  text: string;
  hint: string;
};
export const fields: string[];
export function validateLines(lines: unknown): asserts lines is Fragment[];
export function prepareResumeLines(text: string): Fragment[];
export function classifiedRecords(lines: Fragment[], result: unknown): unknown;
export function importClassifiedResume(
  current: Parameters<typeof importResume>[0],
  text: string,
  result: unknown,
  locale?: 'en' | 'zh',
): ReturnType<typeof importResume>;
export function sensitive(value: string): boolean;
