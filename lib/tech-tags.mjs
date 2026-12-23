// Keep qualifiers such as "APScheduler (or Celery + Redis)" together.
// Unattached parentheses instead group a list, e.g. "(Vue 3 + TypeScript)".
export function technologyTags(text) {
  const tags = new Map();
  let token = '';
  let depth = 0;
  function flush() {
    const value = token.trim().replace(/\s+/g, ' ');
    const key = value.normalize('NFKC').toLowerCase();
    if (value && !tags.has(key)) tags.set(key, value);
    token = '';
  }
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '(' || char === '（') {
      if (!depth && !token.trim()) continue;
      depth++;
    } else if (char === ')' || char === '）') {
      if (!depth) continue;
      depth--;
    }
    if (!depth) {
      const prev = text[i - 1] || '';
      const next = text[i + 1] || '';
      // Preserve C++, Python 3.11+, Vue 2/3 and Front-End/Back-End.
      const plus =
        /[+＋]/.test(char) &&
        !/[+＋]/.test(prev + next) &&
        !(/\d/.test(prev) && (!next || /[\s/，,;；|｜]/.test(next)));
      const slash = /[/／]/.test(char) && /\s/.test(prev + next);
      if (plus || slash || /[,，、;；|｜\n]/.test(char)) {
        flush();
        continue;
      }
    }
    token += char;
  }
  flush();
  return [...tags.values()];
}
