import {
  sections,
  dateNote,
  range,
  roleFields,
  projectField,
  locationOnly,
  finishImport,
  detectLocale,
} from './resume-import.mjs';

const project = {
  name: '',
  dates: '',
  company: '',
  role: '',
  summary: '',
  responsibilities: '',
  technologies: '',
  achievements: '',
};
const work = { company: '', role: '', dates: '', summary: '' };
export const fields = [
  ...Object.keys(work).map((k) => 'work.' + k),
  ...Object.keys(project).map((k) => 'project.' + k),
];

function check(condition) {
  if (!condition)
    throw new Error('经历片段或 AI 分类不完整，请改用本地解析或检查简历排版。');
}

// Reject a line containing contact information rather than sending a partially masked contact.
export function sensitive(value) {
  const text = value.normalize('NFKC').replace(range, '');
  return /@|https?:|www\.|(?:linkedin\.com|wa\.me|t\.me)\/|(?:\d[\s().+-]*){7}|(?:电话|联系|微信|邮箱|住址|地址|姓名|手机号|身份证|email|e-mail|wechat|whatsapp|telegram|phone|mobile|address|location|name|tel)\s*:/i.test(
    text,
  );
}

export function validateLines(lines) {
  check(Array.isArray(lines) && lines.length > 0 && lines.length <= 240);
  let size = 0;
  for (const line of lines) {
    check(
      line &&
        Object.keys(line).length === 3 &&
        ['work', 'project'].includes(line.section) &&
        typeof line.text === 'string' &&
        line.text.trim() &&
        !/[\r\n]/.test(line.text) &&
        (line.hint === '' ||
          (fields.includes(line.hint) &&
            line.hint.startsWith(line.section + '.'))) &&
        !sensitive(line.text),
    );
    size += line.text.length;
  }
  check(size <= 30000);
}

export function prepareResumeLines(text) {
  const parts = sections(text);
  check(!parts.invalidTitle);
  const lines = [];
  function add(section, value, hint = '') {
    if (!value.trim() || sensitive(value)) return;
    lines.push({
      section,
      text: value.trim(),
      hint: hint ? section + '.' + hint : '',
    });
  }
  for (const line of parts.roles) {
    if (typeof line !== 'string') {
      add('work', line.project, 'summary');
      continue;
    }
    if (locationOnly.test(line)) continue;
    const date = line.match(range)?.[0];
    if (date && line.length <= 650) {
      for (const value of roleFields(line)) add('work', value);
      add('work', date, 'dates');
    } else {
      for (const value of line.split(/[|｜\t]/)) {
        if (!locationOnly.test(value.trim())) add('work', value);
      }
    }
  }
  let pending = '';
  for (const line of parts.projects) {
    if (line === null) {
      pending = '';
      continue;
    }
    const label = line.split(/[:：\t]/, 1)[0];
    const tag = projectField(label);
    const value = tag ? line.slice(label.length + 1).trim() : line;
    const hint = tag || pending;
    pending = '';
    if (!value) {
      pending = hint;
      continue;
    }
    const note = (!hint || hint === 'dates') && dateNote(value);
    if (
      note &&
      lines.at(-1)?.section === 'project' &&
      !lines.at(-1).hint.endsWith('.dates')
    ) {
      add('project', note[0], 'dates');
      add('project', note[1], 'summary');
    } else if (
      (!hint || hint === 'name' || hint === 'dates') &&
      value.length <= 650 &&
      range.test(value)
    ) {
      const date = value.match(range)[0];
      const extra = value
        .replace(range, '|')
        .split(/[|｜\t]/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const [index, part] of extra.entries())
        add('project', part, index === 0 && hint === 'name' ? 'name' : '');
      add('project', date, 'dates');
    } else add('project', value, hint);
  }
  validateLines(lines);
  return lines;
}

// Shared by the route and browser. Model output may reference original text only.
export function classifiedRecords(lines, result) {
  validateLines(lines);
  check(
    result &&
      Object.keys(result).length === 1 &&
      Array.isArray(result.items) &&
      result.items.length === lines.length,
  );
  const groups = { work: [], project: [] };
  for (const [i, item] of result.items.entries()) {
    const source = lines[i];
    check(
      item &&
        Object.keys(item).length === 3 &&
        item.line === i + 1 &&
        Number.isInteger(item.record) &&
        fields.includes(item.field) &&
        (!source.hint || item.field === source.hint),
    );
    const [kind, key] = item.field.split('.');
    check(kind === source.section);
    const rows = groups[kind];
    // Embedded lines, including project dates, cannot start a new job.
    if (source.hint === 'work.summary')
      check(item.record === rows.length && rows.at(-1)?.dates);
    if (item.record === rows.length + 1)
      rows.push(
        kind === 'work' ? { ...work, tags: [], stat: '' } : { ...project },
      );
    check(item.record === rows.length && item.record > 0 && item.record <= 200);
    const row = rows.at(-1);
    const multiline = [
      'summary',
      'technologies',
      'responsibilities',
      'achievements',
    ].includes(key);
    check(!row[key] || multiline);
    if (key === 'dates') check(source.text.match(range)?.[0] === source.text);
    if (key === 'name')
      check(!/^(?:in progress|ongoing|进行中|开发中)$/i.test(source.text));
    row[key] = [row[key], source.text].filter(Boolean).join('\n');
    check(
      row[key].length <=
        (key === 'technologies' ? 1000 : multiline ? 10000 : 200),
    );
  }
  check(
    groups.work.length &&
      (groups.project.length || lines.some((l) => l.hint === 'work.summary')),
  );
  check(
    groups.work.every(
      (row) => row.company && row.role && row.dates && row.summary,
    ),
  );
  check(groups.project.every((row) => row.name));
  return groups;
}

export function importClassifiedResume(
  current,
  text,
  result,
  locale = detectLocale(text),
) {
  const records = classifiedRecords(prepareResumeLines(text), result);
  return finishImport(
    current,
    sections(text),
    records.work,
    records.project,
    [],
    locale,
  );
}
