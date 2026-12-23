import assert from 'node:assert/strict';
import test from 'node:test';
import { importResume } from '../lib/resume-import.mjs';
import {
  importClassifiedResume,
  prepareResumeLines,
} from '../lib/resume-ai.mjs';
import { technologyTags } from '../lib/tech-tags.mjs';

const original = {
  roles: [],
  projects: [],
  rolesZh: [{ company: '甲' }],
  projectsZh: [],
  skills: [{ name: 'Manual' }],
  contacts: { languages: [{ name: 'English' }] },
};
const source = [
  'Work Experience',
  'First Ltd | Engineer',
  'Sep 2020 - Present',
  'Project 1: Portal',
  'Tech Stack:\t JSP / (Vue 3 + TypeScript) + Java Spring + SQL Server',
  'Key Highlights',
  'Reduced response time.',
  'Project 2: Desk',
  'Tech Stack: React 16 + typescript + Java Spring +',
  'Internal Component',
  'Library',
  'Key Highlights',
  'Launched on time.',
  'Other Ltd | Engineer',
  'Jan 2017 - Aug 2020',
  'Built services.',
  'Technology Stack: Go + Redis',
  'Technical Skills',
  'Kotlin',
  'Independent Projects',
  'Project 1: Ticketing',
  'Tech Stack: Python + FastAPI + SQLAlchemy + SQLite + Pydantic',
  'Project 2: Maps',
  'Tech Stack: Vue 2 + Vuex +',
  'Element UI + ArcGIS + LESS',
  'Project 3: Test',
  'Description: Built with Rust.',
].join('\n');

await test('AC-20 both import paths isolate jobs, preserve source and regenerate missing tags once', () => {
  let job = 0,
    project = 0;
  const items = prepareResumeLines(source).map(({ section, text, hint }, i) => {
    if (text.endsWith('Ltd')) job++;
    if (hint === 'project.name') project++;
    const field =
      hint ||
      (text.endsWith('Ltd')
        ? 'work.company'
        : text === 'Engineer'
          ? 'work.role'
          : 'work.summary');
    return { field, line: i + 1, record: section === 'work' ? job : project };
  });
  for (const run of [
    (current) => importResume(current, source),
    (current) => importClassifiedResume(current, source, { items }),
  ]) {
    const { draft, issues } = run(original);
    assert.deepEqual(issues, []);
    assert.match(draft.roles[0].summary, /Tech Stack:\t JSP/);
    assert.deepEqual(draft.roles[0].tags, [
      'JSP',
      'Vue 3',
      'TypeScript',
      'Java Spring',
      'SQL Server',
      'React 16',
      'Internal Component Library',
    ]);
    assert.deepEqual(draft.roles[1].tags, ['Go', 'Redis']);
    assert.equal(
      draft.projects[0].technologies,
      'Python + FastAPI + SQLAlchemy + SQLite + Pydantic',
    );
    assert.deepEqual(
      draft.projects.map((p) => technologyTags(p.technologies)),
      [
        ['Python', 'FastAPI', 'SQLAlchemy', 'SQLite', 'Pydantic'],
        ['Vue 2', 'Vuex', 'Element UI', 'ArcGIS', 'LESS'],
        [],
      ],
    );
    for (const key of ['rolesZh', 'projectsZh', 'skills', 'contacts'])
      assert.deepEqual(draft[key], original[key]);
    assert.equal(run(draft).draft, draft);
    const empty = {
      ...draft,
      roles: draft.roles.map((r) => ({ ...r, tags: [] })),
    };
    assert.deepEqual(run(empty).draft.roles[0].tags, draft.roles[0].tags);
  }
});

await test('AC-20 keep suffixes, qualifiers and grouped names while splitting stack delimiters', () => {
  assert.deepEqual(
    technologyTags(
      'Python 3.11+ / FastAPI + APScheduler (or Celery +\nRedis) + SDK+Docker + Docker Compose',
    ),
    [
      'Python 3.11+',
      'FastAPI',
      'APScheduler (or Celery + Redis)',
      'SDK',
      'Docker',
      'Docker Compose',
    ],
  );
  assert.deepEqual(
    technologyTags(
      'Vue 2/3、C++，C#; .NET | Front-End/Back-End Microservices\nc++；Vue  2/3',
    ),
    ['Vue 2/3', 'C++', 'C#', '.NET', 'Front-End/Back-End Microservices'],
  );
});

await test('AC-20 Chinese labels, direct job stacks, no inference or silent truncation', () => {
  const text =
    '工作经历\n甲公司 | 开发工程师 | 2020 - 至今\n维护系统。\n技术栈：Java、SQL Server + Java\n项目经历\n项目一：门户\n技术栈：Vue、React';
  const { draft, issues } = importResume(original, text);
  assert.deepEqual(issues, []);
  assert.deepEqual(draft.rolesZh[0].tags, ['Java', 'SQL Server']);
  assert.deepEqual(technologyTags(draft.projectsZh[0].technologies), [
    'Vue',
    'React',
  ]);
  assert.deepEqual(
    importResume(original, text.replace('技术栈：', '熟悉')).draft.rolesZh[0]
      .tags,
    [],
  );
  for (const stack of [
    Array.from({ length: 31 }, (_, i) => 'Tool' + i).join('+'),
    'x'.repeat(201),
  ]) {
    const result = importResume(
      original,
      text.replace('Java、SQL Server + Java', stack),
    );
    assert.equal(result.draft, original);
    assert.match(result.issues.join(''), /技术标签/);
  }
});

await test('AC-20 prose following a stack does not turn into a project tag', () => {
  const text = source.replace(
    'Element UI + ArcGIS + LESS',
    'Element UI + ArcGIS + LESS\nResolved duplicate tickets.',
  );
  const { draft } = importResume(original, text);
  assert.equal(
    draft.projects[1].technologies,
    'Vue 2 + Vuex +\nElement UI + ArcGIS + LESS',
  );
  assert.match(draft.projects[1].summary, /Resolved duplicate tickets\./);
  const lines = prepareResumeLines(text);
  assert.notEqual(
    lines.find((line) => line.text === 'Resolved duplicate tickets.').hint,
    'project.technologies',
  );
});
