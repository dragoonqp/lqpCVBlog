import type { ResumeData } from './resume-types';
export function importResume(
  current: ResumeData,
  text: string,
): {
  draft: ResumeData;
  changes: string[];
  issues: string[];
};
