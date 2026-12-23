import type { ResumeData } from './resume-types';
type Entry = { kind: 'work' | 'project'; label: string };
export type PairInput = { en: Entry[]; zh: Entry[] };
export type Pair = { en: number; zh: number };
export function preparePairs(data: ResumeData): PairInput;
export function validatePairInput(input: unknown): asserts input is PairInput;
export function checkPairs(input: PairInput, result: unknown): Pair[];
