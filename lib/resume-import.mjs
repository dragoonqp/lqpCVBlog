import { technologyTags } from './tech-tags.mjs';
import { withChinese } from './resume-i18n.cjs';
import { normalizePastedText } from './paste-format.cjs';

const headings = {
  roles:
    /^(?:工作经[历验]|任职经历|工作履历|职业经历|实习经历|(?:work|professional|employment|career)?(?:experience|history))$/i,
  projects:
    /^(?:项目经[历验]|重点项目|项目案例|项目展示|个人(?:开发)?项目(?:经[历验])?|主要项目|项目实践|代表项目|独立开发|独立项目|independentdevelopment|independentprojects?|(?:selected|personal|professional|key)?projects?(?:experience)?)$/i,
  skills:
    /^(?:专业技能|技术能力|技术技能|技能清单|核心技能|技术栈|技能特长|技能|计算机技能|(?:technical|professional|core)?skills|technologies|techstack)$/i,
  languages:
    /^(?:语言能力|语言技能|语言|工作语言|外语能力|(?:working|spoken)?languages?)$/i,
  contacts:
    /^(?:个人信息|基本信息|联系方式|联系信息|contact(?:details|info(?:rmation)?)?|personal(?:details|information))$/i,
  other:
    /^(?:教育.*|自我.*|荣誉.*|证书.*|获奖.*|兴趣.*|个人简介|求职意向|个人优势|工程笔记|培训经历|校园经历|其他.*|education|(?:professional)?summary|profile|aboutme|certificates?|certifications?|awards?|interests|hobbies|references|engineeringnotes|publications|achievements)$/i,
};
const clean = (s) =>
  s
    .trim()
    .replace(/^[•●▪◆*·\-–—]\s*|^\d{1,2}[.)、](?!\d)\s*/u, '')
    .trim();
const key = (s) =>
  (s ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
// Project numbering is scoped to the current section.
const projectNumber =
  /^(?:project\s*#?\s*\d{1,4}|项目\s*[一二三四五六七八九十百\d]{1,4})\s*(?:[.:：、)）\-–—]|\s|$)\s*/i;
const locationOnly =
  /^(?:guangzhou|shenzhen|beijing|shanghai|hong kong|广州|深圳|北京|上海|香港)(?:市|,?\s*china)?$/i;
const roleFields = (line) =>
  fields(line).filter((part) => !locationOnly.test(part));

function headingLine(raw) {
  return clean(raw.replace(/^#{1,6}\s+/, '').replace(/^\*\*(.+?)\*\*/, '$1'))
    .replace(
      /^[一二三四五六七八九十]+[、.．]\s*(?=(?:个人(?:开发)?项目|项目|工作|任职|职业|教育|专业技能|工作语言))/,
      '',
    )
    .replace(
      /^(项目经[历验]|工作经[历验])\s*(?:[（(]部分[）)]|[|｜/·-]?\s*(?:project|work)\s+experience)\s*$/i,
      '$1',
    )
    .replace(
      /^(项目经[历验]|工作经[历验]|Project Experience|Work Experience|Projects)\s+(?=\S)/i,
      '$1:',
    );
}

// Only a recognizable work header can end a run of embedded projects.
function startsJob(lines, index) {
  const fieldsSeen = [];
  for (let i = index; i < Math.min(lines.length, index + 3); i++) {
    const line = lines[i];
    if (
      line.length > 650 ||
      projectNumber.test(line) ||
      projectField(line.split(/[:：\t]/, 1)[0])
    )
      return false;
    fieldsSeen.push(...roleFields(line));
    if (fieldsSeen.length > 2) return false;
    if (range.test(line))
      return fieldsSeen.length === 2 && fieldsSeen.some((s) => job.test(s));
  }
  return false;
}

const numberedItem = /^(?:\d{1,2}[.)、](?!\d)|[（(]\d{1,2}[)）])\s*/u;
const continued =
  /^(?:(?:professional|work|employment)\s+(?:experience|history)\s*(?:\(?continued\)?|cont['’]?d)|工作经[历验]\s*[（(]?续[)）]?)$/i;

function sections(text) {
  const parts = {
    roles: [],
    projects: [],
    contacts: [],
    hasProjects: false,
    embedded: false,
    invalidTitle: false,
  };
  let section = 'contacts';
  let nested = false;
  let continuation = '';
  const lines = normalizePastedText(text)
    .replace(/^(项目经|工作经)\s*\n\s*([历验])\s*$/gm, '$1$2')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !continued.test(line));

  for (let index = 0; index < lines.length; index++) {
    const raw = lines[index];
    let line = headingLine(raw);
    if (!line) continue;
    if (section === 'projects') {
      const stack = line.match(/^(.{1,40}?)\s+[-–—]\s+(.+)$/);
      if (stack && projectField(stack[1]) === 'technologies')
        line = stack[1] + '：' + stack[2];
    }
    const label = line.split(/[:：\t]/, 1)[0];
    const title = key(label).replace(/^[【[]|[】\]]$/g, '');
    const tag = projectField(title);
    const numbered = projectNumber.test(line);
    const named =
      numbered ||
      (tag === 'name' &&
        !/^name$/i.test(title) &&
        (line.length > label.length || !/^projects?$/i.test(title)));
    if (named && (section === 'roles' || section === 'projects')) {
      // Some PDFs wrap a long title just before the first numbered task.
      const next = lines[index + 1];
      if (
        next &&
        numbered &&
        line.length >= 30 &&
        lines[index + 2] &&
        numberedItem.test(lines[index + 2]) &&
        /^[A-Z][\w-]*(?: [A-Z][\w-]*){0,3}$/.test(next) &&
        !projectField(next) &&
        !/^(?:projects?|education|skills|languages)$/i.test(next)
      ) {
        line += ' ' + next;
        index++;
      }
      const name = numbered
        ? line.replace(projectNumber, '').trim()
        : line.slice(label.length + 1).trim();
      if (!name && (numbered || section === 'roles')) parts.invalidTitle = true;
      if (section === 'roles') {
        nested = true;
        parts.embedded = true;
        parts.roles.push({ project: line });
      } else {
        continuation = '';
        const period = name.match(projectPeriod);
        if (period) {
          // Expose identical fields to the local reader and the AI line classifier.
          const title = name.slice(0, period.index).trim();
          const note = name.slice(period.index + period[0].length).trim();
          if (!title) parts.invalidTitle = true;
          parts.projects.push('项目名称：' + title, '项目时间：' + period[1]);
          if (note) parts.projects.push('项目简介：' + note);
        } else {
          parts.projects.push('项目名称：' + name);
        }
      }
      continue;
    }
    if (nested && startsJob(lines, index)) nested = false;
    if (
      section === 'roles' &&
      !nested &&
      parts.roles.length &&
      stackValue(raw) !== null
    ) {
      parts.roles.push({ project: raw });
      continue;
    }
    if (
      /^(?:邮箱|电子邮箱|电话|手机|联系电话|所在地|现居地|linkedin|whatsapp|telegram|email|phone|mobile|location)\s*[:：]/i.test(
        line,
      )
    ) {
      parts.contacts.push(line);
      continue;
    }

    // Within an experience, field headings such as "Achievements" and
    // "Tech Stack" are content, even when they look like global sections.
    const fieldInRecord =
      (nested || section === 'projects') && tag && !/^projects?$/i.test(title);
    const found =
      !fieldInRecord &&
      Object.entries(headings).find(([, pattern]) => pattern.test(title));
    if (found) {
      nested = false;
      continuation = '';
      section = found[0];
      if (section === 'projects') {
        parts.hasProjects = true;
        if (parts.projects.length) parts.projects.push(null);
      }
      line = line.slice(label.length + 1).trim();
      if (line && parts[section]) parts[section].push(line);
      continue;
    }
    if (nested) {
      // Keep dates, labels, numbering and the full body out of the job-header scanner.
      parts.roles.push({ project: raw });
    } else if (section === 'projects') {
      if (tag) {
        continuation = [
          'technologies',
          'achievements',
          'responsibilities',
        ].includes(tag)
          ? label
          : '';
      } else if (numberedItem.test(raw)) {
        if (projectField(continuation) !== 'achievements')
          continuation = '职责';
        line = continuation + '：' + raw;
      } else if (
        range.test(line) ||
        (lines[index + 1] &&
          range.test(lines[index + 1]) &&
          (!fields(lines[index + 1]).length || dateNote(lines[index + 1])) &&
          !/[。.!！]$/.test(line))
      ) {
        continuation = '';
      } else if (
        projectField(continuation) === 'technologies' &&
        isProse(line)
      ) {
        // End the stack without forcing an AI classification for unlabeled prose.
        continuation = '';
      } else if (continuation) {
        line = continuation + '：' + line;
      }
      parts.projects.push(line);
    } else if (parts[section])
      parts[section].push(
        section === 'roles' && numberedItem.test(raw) ? raw : line,
      );
  }
  return parts;
}

const datePart =
  /(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+)?(?:19|20)\d{2}(?:\s*[年./-]\s*(?:1[0-2]|0?[1-9])(?:\s*月)?|年)?/i;
const range = new RegExp(
  '(' +
    datePart.source +
    ')\\s*(?:[-–—~～至到]|to)\\s*(' +
    datePart.source +
    '|至今|当前进行中|现在|今|present|current|now)',
  'i',
);
const projectPeriod = new RegExp(
  '[（(]\\s*(' + range.source + ')\\s*[）)]',
  'i',
);
const job =
  /工程师|开发|经理|主管|设计师|总监|专员|负责人|架构师|实习生|顾问|助理|技术员|分析师|engineer|developer|manager|designer|director|consultant|architect|analyst|intern|lead|specialist/i;
const company =
  /公司|集团|工作室|研究院|科技$|\b(?:inc|ltd|llc|corp|studio)\b/i;
function fields(value) {
  return value
    .replace(range, '|')
    .trim()
    .split(
      /\s*[|｜\t]\s*|\s{2,}|\s+[-–—@]\s+|\s+at\s+|(?<=公司|集团|工作室|科技)\s+|\s+(?=(?:前端|后端|全栈|高级|资深|软件|测试|产品|研发|运维|项目|数据|算法|技术|设计|系统)\S*(?:工程师|开发|经理|主管|设计师|专家|总监|架构师)$)/i,
    )
    .map((s) =>
      s
        .replace(
          /^(?:公司(?:名称)?|职位|岗位|任职时间|工作时间|company|position|role|dates?)\s*[:：]\s*/i,
          '',
        )
        .trim(),
    )
    .filter(Boolean);
}

// Anchor on date ranges, then look for company and title on the same or adjacent lines.
function workEntries(lines) {
  const entries = [];
  let offset = 0;
  for (let i = 0; i < lines.length; i++) {
    if (typeof lines[i] !== 'string') continue;
    const dates = lines[i].length <= 650 && lines[i].match(range)?.[0];
    if (!dates) continue;
    let start = i,
      end = i;
    const header = roleFields(lines[i]);
    while (header.length < 2 && start > offset) {
      const prev = lines[start - 1];
      if (
        typeof prev !== 'string' ||
        prev.length > 120 ||
        /[。；;！!]$/.test(prev)
      )
        break;
      const before = roleFields(prev);
      if (
        before.length + header.length > 2 ||
        (entries.length &&
          ![...header, ...before].some((s) => job.test(s) || company.test(s)))
      )
        break;
      header.unshift(...before);
      start--;
    }
    while (
      header.length < 2 &&
      end + 1 < lines.length &&
      typeof lines[end + 1] === 'string' &&
      !range.test(lines[end + 1])
    ) {
      const next = lines[end + 1];
      // An achievement cannot stand in for a missing employer or job title.
      if (
        next.length > 420 ||
        /[。；;！!]$/.test(next) ||
        /^(?:built|developed|created|implemented|managed|designed|led|maintained|delivered)\s|^(?:负责|参与|主导|完成)/i.test(
          next,
        ) ||
        (next.endsWith('.') && !company.test(next))
      )
        break;
      header.push(...roleFields(next));
      end++;
    }
    const previous = entries.at(-1);
    if (previous) previous.body = lines.slice(offset, start);
    if (
      header.length === 2 &&
      !company.test(header[0]) &&
      (job.test(header[0]) || company.test(header[1]))
    )
      header.reverse();
    entries.push({
      company: header[0],
      role: header[1],
      dates,
      valid: header.length === 2,
    });
    offset = end + 1;
    i = end;
  }
  if (entries.length) entries.at(-1).body = lines.slice(offset);
  return entries;
}

function looksLikeUndatedJob(line) {
  if (line.length > 420 || !/[|｜\t]/.test(line)) return false;
  const parts = roleFields(line);
  return (
    parts.length === 2 &&
    parts.some((part) => job.test(part)) &&
    parts.some((part) => company.test(part))
  );
}

function readWork(lines) {
  return workEntries(lines).map(({ company, role, dates, body, valid }) => {
    const description = body.filter((item) => typeof item === 'string');
    const summary = body
      .map((item) => (typeof item === 'string' ? item : item.project))
      .join('\n');
    if (
      !valid ||
      !summary.trim() ||
      description.some(looksLikeUndatedJob) ||
      company.length > 200 ||
      role.length > 200 ||
      dates.length > 200 ||
      summary.length > 10000 ||
      projectNumber.test(role) ||
      projectNumber.test(company)
    )
      return null;
    return { company, role, dates, summary, tags: [], stat: '' };
  });
}

const projectLabels = {
  name: /^(?:项目名称|项目名|项目|project(?:name|title)?|name)$/i,
  dates:
    /^(?:项目时间|项目周期|起止时间|时间|日期|项目日期|dates?|period|duration)$/i,
  company: /^(?:所属公司|公司名称|公司|单位|company|employer|organization)$/i,
  role: /^(?:项目角色|担任角色|担任职务|角色|职位|岗位|role|position|projectrole)$/i,
  summary:
    /^(?:项目简介|项目概述|项目介绍|项目描述|项目背景|简介|描述|(?:project)?(?:description|overview|summary))$/i,
  responsibilities:
    /^(?:个人职责|项目职责|工作职责|主要职责|职责描述|职责|项目内容|负责内容|工作内容|responsibilities|contributions?|myrole)$/i,
  technologies:
    /^(?:项目技术栈|主要技术栈|核心技术栈|技术栈|主要技术|技术框架|开发环境|使用技术|技术选型|技术环境|technologies(?:used|&tools|andtools)?|(?:tech|technical|technology)stack(?:used)?|stack|tools)$/i,
  achievements:
    /^(?:项目成果|主要成果|项目业绩|项目亮点|项目经[历验]亮点|项目成就|成果|业绩|achievements?|results?|(?:key)?highlights?|performance|impact|outcomes?)$/i,
};
function projectField(label) {
  const title = key(label);
  return Object.keys(projectLabels).find((field) =>
    projectLabels[field].test(title),
  );
}

function isProse(line) {
  return /[。！!？?]$|\s.+\.$/.test(line);
}

function stackValue(line) {
  const match = headingLine(line).match(
    /^([^:：\t]{1,40}?)(?:(?:[:：\t]|\s+[-–—]\s+)\s*(.*))?$/,
  );
  if (match && projectField(match[1]) === 'technologies') return match[2] ?? '';
  return null;
}

function workTechnologyTags(summary) {
  const lines = summary.split('\n');
  const stacks = [];
  for (let i = 0; i < lines.length; i++) {
    let value = stackValue(lines[i]);
    if (value === null) continue;
    // A PDF can wrap after a separator or inside a multi-word name.
    while (i + 1 < lines.length) {
      const next = lines[i + 1].trim();
      if (
        !next ||
        projectNumber.test(next) ||
        numberedItem.test(next) ||
        projectField(headingLine(next).split(/[:：\t]/, 1)[0]) ||
        /[。.!！]$/.test(next)
      )
        break;
      if (
        value &&
        !/(?:[/,，、;；|｜]|(?<![+\d])\+)$/.test(value) &&
        !/^[+/,，、;；|｜]/.test(next) &&
        !(/\s[A-Z][a-z]+$/.test(value) && /^[A-Z][a-z]+$/.test(next))
      )
        break;
      value = (value + ' ' + next).trim();
      i++;
    }
    stacks.push(value);
  }
  return technologyTags(stacks.join('\n'));
}

function dateNote(value) {
  const match = value.match(range);
  if (!match || match.index !== 0) return null;
  const note = value
    .slice(match[0].length)
    .match(/^[ ]*(?:[|｜\t]+|[-–—])\s*(.+)$/);
  return note ? [match[0], note[1].trim()] : null;
}

function projectEntries(lines, issues) {
  const entries = [];
  let row,
    field = 'summary';
  function start(header) {
    const dates = header.match(range)?.[0] ?? '';
    const [name = '', ...extra] = header
      .replace(range, '|')
      .split(/[|｜\t]|\s{2,}/)
      .map((value) => value.trim())
      .filter(Boolean);
    row = {
      name,
      dates,
      company: '',
      role: '',
      summary: '',
      responsibilities: '',
      technologies: '',
      achievements: '',
    };
    for (const item of extra) {
      if (job.test(item)) row.role = item;
      else if (!row.company) row.company = item;
      else row.role = item;
    }
    field = 'summary';
    entries.push(row);
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === null) {
      row = undefined;
      field = 'summary';
      continue;
    }
    const label = line.split(/[:：\t]/, 1)[0];
    const tagged = projectField(label);
    const value = tagged ? line.slice(label.length + 1).trim() : line;
    if (tagged === 'name') {
      if (row && !row.name && row.dates) row.name = value;
      else start(value);
      continue;
    }
    // A date followed by a status qualifies the preceding project title.
    const note = (!tagged || tagged === 'dates') && dateNote(value);
    if (
      note &&
      row?.name &&
      !row.dates &&
      !row.summary &&
      !row.responsibilities
    ) {
      [row.dates, row.summary] = note;
      field = 'summary';
      continue;
    }
    if (!tagged && line.length <= 650 && range.test(line)) {
      if (fields(line).length) start(line);
      else if (!row || row.dates || row.summary || row.responsibilities)
        start(line);
      else row.dates = line;
      field = 'summary';
      continue;
    }
    if (!tagged && (!row || (!row.name && row.dates))) {
      if (row) row.name = line;
      else start(line);
      continue;
    }
    if (!row && tagged === 'dates') {
      start('');
    }
    if (!row) {
      if (!issues.length)
        issues.push('项目经历有未归属的内容，请检查项目名称。');
      continue;
    }
    if (!tagged && !row.name && field === 'summary') {
      row.name = line;
      continue;
    }
    if (
      !tagged &&
      lines[i + 1] &&
      range.test(lines[i + 1]) &&
      (!fields(lines[i + 1]).length || dateNote(lines[i + 1])) &&
      row.dates &&
      line.length <= 200 &&
      !/[。.!！]$/.test(line)
    ) {
      start(line);
      continue;
    }
    if (tagged) field = tagged;
    else if (field === 'technologies' && isProse(line)) field = 'summary';
    if (!value) continue;
    row[field] = [row[field], value].filter(Boolean).join('\n');
    if (['dates', 'company', 'role'].includes(field)) field = 'summary';
  }
  return entries;
}

function mergeContacts(lines, contacts, changes) {
  function fill(field, label, value) {
    if (!value || value.length > 300 || contacts[field]?.trim()) return;
    contacts[field] = value;
    changes.push('补全' + label + ' · ' + value);
  }
  for (const line of lines) {
    if (line.length > 1000 || range.test(line)) continue;
    fill(
      'email',
      '邮箱',
      line.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)?.[0],
    );
    fill(
      'phone',
      '电话',
      line
        .match(
          /(?:^|(?:电话|手机(?:号)?|联系电话|tel|phone|mobile)\s*[:：]?\s*)(\+?[\d (][\d ()-]{5,38}\d)(?=$|[\s|｜,，])/i,
        )?.[1]
        ?.trim(),
    );
    fill(
      'location',
      '所在地',
      line
        .match(
          /^(?:所在地|现居(?:地)?|地址|location|address)\s*[:：]\s*([^|｜\t]+)/i,
        )?.[1]
        ?.trim(),
    );
    for (const match of line.matchAll(
      /https:\/\/(?:(?:www\.)?linkedin\.com|wa\.me|api\.whatsapp\.com|t\.me)\/[^\s|｜，,<>]+/gi,
    )) {
      const value = match[0];
      if (/^https:\/\/t\.me\//i.test(value))
        fill('telegram', 'Telegram', value);
      else if (/^https:\/\/(?:www\.)?linkedin\.com\//i.test(value))
        fill('linkedin', 'LinkedIn', value);
      else fill('whatsapp', 'WhatsApp', value);
    }
  }
}

// Never carry text or metadata from the previous resume into the file's lists.
// Keep IDs only when the entire ordered list is unchanged.
function replaceList(current, records) {
  if (
    current.length === records.length &&
    records.every((row, i) => {
      const old = current[i];
      return (
        Object.keys(row).every((k) =>
          Array.isArray(row[k])
            ? Array.isArray(old[k]) &&
              old[k].length === row[k].length &&
              row[k].every((item, j) => item === old[k][j])
            : old[k] === row[k],
        ) && Object.keys(old).every((k) => k === 'id' || Object.hasOwn(row, k))
      );
    })
  )
    return current;
  return records.map((row) => ({ id: crypto.randomUUID(), ...row }));
}

function detectLocale(text) {
  // Prefer the work heading to avoid inferring the language from names and tools.
  const headingsFound = new Set();
  for (const raw of text.split('\n')) {
    const title = key(headingLine(raw).split(/[:：\t]/, 1)[0]).replace(
      /^[【[]|[】\]]$/g,
      '',
    );
    if (headings.roles.test(title))
      headingsFound.add(/[\u3400-\u9fff]/.test(title) ? 'zh' : 'en');
  }
  if (headingsFound.size !== 1) return null;
  const [locale] = headingsFound;
  // A bilingual template can have a Chinese heading above all-English roles.
  // Do not use that heading to overwrite Chinese content silently.
  if (locale === 'zh') {
    const content = workEntries(sections(text).roles)
      .flatMap(({ role, body }) => [
        role,
        ...body.filter((line) => typeof line === 'string'),
      ])
      .join(' ');
    if (/[a-z]/i.test(content) && !/[\u3400-\u9fff]/.test(content)) return null;
  }
  return locale;
}

function importResume(current, text, locale = detectLocale(text)) {
  const parts = sections(text);
  const issues = [];
  const roles = readWork(parts.roles);
  const projects = projectEntries(parts.projects, issues);
  return finishImport(current, parts, roles, projects, issues, locale);
}

function finishImport(current, parts, roles, projects, issues, locale) {
  const projectsPreserved = parts.embedded && !parts.hasProjects;
  if (parts.invalidTitle) issues.push('项目经历有空标题，请检查项目名称。');
  if (!roles.length)
    issues.push('未识别到工作经历，请检查栏目标题和起止日期。');
  else if (roles.some((row) => !row))
    issues.push('工作经历不完整，请检查公司、职位、日期和描述。');
  if (!projects.length && !projectsPreserved)
    issues.push(
      '未识别到独立项目经历，请检查“项目经历”或“Independent Development”栏目。',
    );
  else if (
    projects.some(
      (row) =>
        !row.name.trim() ||
        Object.entries(row).some(
          ([field, value]) =>
            value.length >
            (field === 'technologies'
              ? 1000
              : ['summary', 'responsibilities', 'achievements'].includes(field)
                ? 10000
                : 200),
        ),
    )
  )
    issues.push('项目经历缺少名称或有字段过长，请检查项目内容。');
  if (roles.length > 200) issues.push('工作经历超过 200 条。');
  if (projects.length > 200) issues.push('项目经历超过 200 条。');
  if (!issues.length && locale !== 'zh' && locale !== 'en')
    issues.push('无法确定简历语言，请指定导入语言后重试。');
  if (issues.length) return { draft: current, changes: [], issues, locale };

  for (const row of roles) {
    row.tags = workTechnologyTags(row.summary);
    if (row.tags.length > 30 || row.tags.some((tag) => tag.length > 200)) {
      issues.push(
        row.company + ' 的技术标签超过限制，最多 30 个，每个最多 200 个字符。',
      );
    }
  }
  if (issues.length) return { draft: current, changes: [], issues, locale };

  const base = withChinese(current);
  const rolesKey = locale === 'zh' ? 'rolesZh' : 'roles';
  const projectsKey = locale === 'zh' ? 'projectsZh' : 'projects';
  const draft = {
    ...base,
    [rolesKey]: replaceList(base[rolesKey], roles),
    [projectsKey]: projectsPreserved
      ? base[projectsKey]
      : replaceList(base[projectsKey], projects),
  };
  const changes = [];
  if (locale === 'zh' && !projectsPreserved) {
    draft.contacts = { ...current.contacts };
    mergeContacts(parts.contacts, draft.contacts, changes);
  }
  if (
    draft[rolesKey] === base[rolesKey] &&
    draft[projectsKey] === base[projectsKey] &&
    !changes.length
  )
    return { draft: current, changes, issues, locale };
  return { draft, changes, issues, locale, projectsPreserved };
}
export {
  detectLocale,
  importResume,
  finishImport,
  workEntries,
  sections,
  dateNote,
  range,
  roleFields,
  projectField,
  locationOnly,
};
