export function normalizePastedText(value: string): string;
export function insertPastedText(
  value: string,
  pasted: string,
  start: number,
  end?: number,
): {
  value: string;
  selectionStart: number;
  selectionEnd: number;
};
