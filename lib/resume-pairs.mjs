import { sensitive } from './resume-ai.mjs';

function check(ok) {
  if (!ok) throw new Error('双语配对数据无效。');
}
export function preparePairs(data) {
  function list(roles, projects) {
    return [
      ...roles.map((row) => ({
        kind: 'work',
        label: label(row.company, row.role, row.dates),
      })),
      ...projects.map((row) => ({
        kind: 'project',
        label: label(row.name, row.company, row.role, row.dates),
      })),
    ];
  }
  function label(...fields) {
    return fields
      .map((value) => value.trim())
      .filter((value) => value && !sensitive(value))
      .join(' · ');
  }
  return {
    en: list(data.roles, data.projects),
    zh: list(data.rolesZh, data.projectsZh),
  };
}

export function validatePairInput(rows) {
  check(rows && Object.keys(rows).length === 2);
  let size = 0;
  for (const list of [rows.en, rows.zh]) {
    check(Array.isArray(list) && list.length > 0 && list.length <= 400);
    for (const row of list) {
      check(
        row &&
          Object.keys(row).length === 2 &&
          ['work', 'project'].includes(row.kind) &&
          typeof row.label === 'string' &&
          row.label.trim() &&
          row.label.length <= 820 &&
          !/[\r\n]/.test(row.label) &&
          !sensitive(row.label),
      );
      size += row.label.length;
    }
  }
  check(size <= 30000);
}

export function checkPairs(rows, result) {
  validatePairInput(rows);
  check(
    result &&
      Object.keys(result).length === 1 &&
      Array.isArray(result.pairs) &&
      result.pairs.length <= Math.min(rows.en.length, rows.zh.length),
  );
  const usedEn = new Set(),
    usedZh = new Set();
  for (const pair of result.pairs) {
    check(pair && Object.keys(pair).length === 2);
    const { en, zh } = pair;
    check(
      Number.isInteger(en) &&
        Number.isInteger(zh) &&
        en >= 1 &&
        zh >= 1 &&
        en <= rows.en.length &&
        zh <= rows.zh.length &&
        rows.en[en - 1].kind === rows.zh[zh - 1].kind &&
        !usedEn.has(en) &&
        !usedZh.has(zh),
    );
    usedEn.add(en);
    usedZh.add(zh);
  }
  return result.pairs;
}
