import assert from 'node:assert/strict';
import test from 'node:test';
import { importResume } from '../lib/resume-import.mjs';
import {
  prepareResumeLines,
  importClassifiedResume,
} from '../lib/resume-ai.mjs';

const current = {
  roles: [],
  projects: [{ name: 'Keep', id: 'keep' }],
  rolesZh: [{ company: '中文' }],
  projectsZh: [],
  contacts: { email: '' },
  skills: [],
};
const independent = [
  'INDEPENDENT DEVELOPMENT',
  'Project 1: Portal',
  'Oct 2025 - Present | In progress',
  'A billing system.',
  '1. Collected payments.',
  '2. Generated reports.',
  'Tech Stack: Go + Redis +',
  'PostgreSQL',
  'Key Highlights',
  'Fewer errors.',
  'Faster reports.',
  'Project 2: Mobile',
  'Sep 2024 - Sep 2025',
  '1. Shipped apps.',
  'Performance: Fast startup.',
].join('\n');
const work = [
  'PROFESSIONAL EXPERIENCE',
  'Example Ltd | Senior Engineer',
  'Sep 2020 - Present | Guangzhou',
  'Led a team.',
  'Project 1: Recovery',
  'System overview.',
  '1. Built features.',
  '2. Carried out tests.',
  'Tech Stack: TypeScript + Java',
  'Key Highlights',
  'More reliable.',
  'Project 2: Service Desk',
  'Apr 2021 - May 2022 | In progress',
  '1. Managed issues.',
  'Achievements: Delivered on time.',
  'Tech Stack: React',
  'Key Highlights',
  'Reduced delays.',
  'PROFESSIONAL EXPERIENCE CONTINUED',
  'Second Ltd | Front-End Engineer',
  'Jan 2017 - Aug 2020 | Guangzhou',
  'Project 1: Long Order Management',
  'System',
  '1. Created components.',
  'Performance: Zero defects.',
  'Tech Stack: Vue',
  'Key Highlights',
  'Shipped on time.',
].join('\n');

await test('AC-18 / AC-19 keep numbered job bodies, isolate independent fields, and skip continuation headings', () => {
  const { draft, issues } = importResume(current, independent + '\n' + work);
  assert.deepEqual(issues, []);
  assert.equal(draft.roles.length, 2);
  assert.equal(
    draft.roles[0].summary,
    work.split('\n').slice(3, 18).join('\n'),
  );
  assert.match(
    draft.roles[1].summary,
    /Long Order Management System\n1\. Created components/,
  );
  assert.doesNotMatch(draft.roles[0].summary, /CONTINUED|Second Ltd/);
  assert.equal(draft.rolesZh, current.rolesZh);
  assert.deepEqual(
    draft.projects.map((p) => p.name),
    ['Portal', 'Mobile'],
  );
  const [first, second] = draft.projects;
  assert.equal(first.summary, 'In progress\nA billing system.');
  assert.equal(
    first.responsibilities,
    '1. Collected payments.\n2. Generated reports.',
  );
  assert.equal(first.technologies, 'Go + Redis +\nPostgreSQL');
  assert.equal(first.achievements, 'Fewer errors.\nFaster reports.');
  assert.equal(second.achievements, 'Fast startup.');
  assert.equal(second.responsibilities, '1. Shipped apps.');
  assert.equal(importResume(draft, independent + '\n' + work).draft, draft);
});

await test('AC-18 keep existing projects only if independent section is absent, never if explicitly empty', () => {
  const result = importResume(current, work);
  assert.deepEqual(result.issues, []);
  assert.equal(result.projectsPreserved, true);
  assert.equal(result.draft.projects, current.projects);
  assert.equal(importResume(current, work + '\nProjects').draft, current);
  assert.equal(
    importResume(
      current,
      work + '\nProjects\nProject 1:\nDescription: incomplete',
    ).draft,
    current,
  );
  const zh = importResume(
    current,
    '工作经历\n甲公司 | 开发工程师 | 2020 - 至今\n项目一：门户\n1. 搭建首页。\n技术栈：Vue\n项目成果：已上线。',
  );
  assert.deepEqual(zh.issues, []);
  assert.match(zh.draft.rolesZh[0].summary, /技术栈：Vue\n项目成果：已上线/);
  assert.equal(zh.draft.projectsZh, current.projectsZh);
});

await test('AC-19 AI may not move job content across sections', () => {
  const text = independent + '\n' + work;
  const lines = prepareResumeLines(text);
  let job = 0,
    project = 0;
  const items = lines.map(({ section, text, hint }, i) => {
    if (section === 'work' && text.endsWith('Ltd')) job++;
    if (hint === 'project.name') project++;
    const field =
      hint ||
      (section === 'project'
        ? 'project.summary'
        : text.endsWith('Ltd')
          ? 'work.company'
          : text.endsWith('Engineer')
            ? 'work.role'
            : 'work.summary');
    return { field, line: i + 1, record: section === 'work' ? job : project };
  });
  const result = importClassifiedResume(current, text, { items });
  const local = importResume(current, text).draft;
  assert.deepEqual(
    result.draft.roles.map((r) => r.summary),
    local.roles.map((r) => r.summary),
  );
  assert.deepEqual(
    result.draft.projects.map(({ id: _id, ...p }) => p),
    local.projects.map(({ id: _id, ...p }) => p),
  );
  const misplaced = items.find((_, i) => lines[i].text === 'Led a team.');
  misplaced.field = 'project.summary';
  assert.throws(() => importClassifiedResume(current, text, { items }));
});

await test('AC-18 malformed internal projects and AI transfers across employers never replace the draft', () => {
  const emptyTitle = work.replace('Project 1: Recovery', 'Project 1:');
  assert.equal(importResume(current, emptyTitle).draft, current);
  const lines = prepareResumeLines(work);
  const items = lines.map(({ text, hint }, i) => ({
    field:
      hint ||
      (text.endsWith('Ltd')
        ? 'work.company'
        : text.endsWith('Engineer')
          ? 'work.role'
          : 'work.summary'),
    record: i < lines.findIndex((line) => line.text === 'Second Ltd') ? 1 : 2,
    line: i + 1,
  }));
  const previous = lines.findIndex((l) => l.text === 'Reduced delays.');
  items[previous].record = 2;
  assert.throws(() => importClassifiedResume(current, work, { items }));
});
