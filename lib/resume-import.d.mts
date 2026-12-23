import type { ResumeData } from './resume-types';
export type Locale = 'en' | 'zh';
export function detectLocale(text: string): Locale | null;
export function importResume(
  current: ResumeData,
  text: string,
  locale?: Locale,
): {
  locale: Locale | null;
  draft: ResumeData;
  projectsPreserved?: boolean;
  changes: string[];
  issues: string[];
};
