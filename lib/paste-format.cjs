function normalizePastedText(value) {
  if (typeof value !== 'string') return '';

  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[\u2028\u2029]/g, '\n')
    .replace(/([.!?])[ \t]+(?=[1-9]\d?\.\s)/g, '$1\n');
}

function clampPosition(position, fallback, length) {
  if (!Number.isInteger(position)) return fallback;
  return Math.min(Math.max(position, 0), length);
}

function insertPastedText(value, pasted, start, end) {
  const current = typeof value === 'string' ? value : '';
  const selectionStart = clampPosition(start, current.length, current.length);
  const selectionEnd = clampPosition(end, selectionStart, current.length);
  const from = Math.min(selectionStart, selectionEnd);
  const to = Math.max(selectionStart, selectionEnd);
  const normalized = normalizePastedText(pasted);
  const next = current.slice(0, from) + normalized + current.slice(to);
  const cursor = from + normalized.length;

  return {
    value: next,
    selectionStart: cursor,
    selectionEnd: cursor,
  };
}

module.exports = {
  insertPastedText,
  normalizePastedText,
};
