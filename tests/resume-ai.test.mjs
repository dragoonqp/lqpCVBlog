import assert from 'node:assert/strict';
import test from 'node:test';
import { importResume } from '../lib/resume-import.mjs';

const draft = {
  roles: [],
  projects: [],
  skills: ['manual'],
  contacts: { email: '', languages: ['manual'] },
};
const work =
  'Work Experience\nExample Ltd | Senior Developer | Jan 2020 - Present\nDelivered software.\n';
const name = 'After-Sales Ticketing Back End for an Export Trading Company';
const projects =
  'Project 1: MeteorSnap\nSep 2026 - Oct 2026 | AI-agent-assisted development\nA commercial project.\nProject 2: ' +
  name +
  '\nOct 2026 - Present | In progress\n';
await test('AC-11 date notes and multilines stay with the two named projects', () => {
  for (const heading of ['Projects\n', 'INDEPENDENT DEVELOPMENT\n']) {
    for (const label of [
      'Tech Stack: ',
      'Technology Stack:\n',
      '技术栈：',
      'Technical Stack - ',
      'Technologies Used: ',
    ]) {
      const result = importResume(
        draft,
        work +
          heading +
          projects +
          label +
          'Java, Spring Boot\nPostgreSQL\nResults: Live\nSkills\nPython',
      );
      assert.deepEqual(result.issues, []);
      const [one, two] = result.draft.projects;
      assert.deepEqual(
        result.draft.projects.map((p) => p.name),
        ['MeteorSnap', name],
      );
      assert.equal(one.dates, 'Sep 2026 - Oct 2026');
      assert.equal(
        one.summary,
        'AI-agent-assisted development\nA commercial project.',
      );
      assert.equal(two.dates, 'Oct 2026 - Present');
      assert.equal(two.summary, 'In progress');
      assert.equal(two.technologies, 'Java, Spring Boot\nPostgreSQL');
      assert.equal(two.achievements, 'Live');
      assert.equal(result.draft.skills, draft.skills);
    }
  }
});

const cv =
  'Name: Private Person\nprivate@example.org\n' +
  work +
  'Projects\n' +
  projects +
  'Kotlin, Ktor, PostgreSQL\nResolved duplicate tickets.\nSkills\nSecret skill\nLanguages\nHidden language\nEducation\nSecret College';
const items = [
  'work.company',
  'work.role',
  'work.dates',
  'work.summary',
  'project.name',
  'project.dates',
  'project.summary',
  'project.summary',
  'project.name',
  'project.dates',
  'project.summary',
  'project.technologies',
  'project.achievements',
].map((field, i) => ({ line: i + 1, record: i < 8 ? 1 : 2, field }));
await test('AC-12 classify unlabeled fragments by reference and fill only from the file', async () => {
  const { prepareResumeLines, importClassifiedResume } =
    await import('../lib/resume-ai.mjs');
  const lines = prepareResumeLines(cv);
  assert.equal(lines.length, items.length);
  assert.doesNotMatch(
    JSON.stringify(lines),
    /private|example.org|Hidden|Secret/i,
  );
  const result = importClassifiedResume(draft, cv, { items });
  assert.deepEqual(result.issues, []);
  assert.equal(result.draft.projects.length, 2);
  assert.equal(result.draft.projects[1].name, name);
  assert.equal(result.draft.projects[1].summary, 'In progress');
  assert.equal(
    result.draft.projects[1].technologies,
    'Kotlin, Ktor, PostgreSQL',
  );
  assert.equal(
    result.draft.projects[1].achievements,
    'Resolved duplicate tickets.',
  );
  assert.equal(result.draft.contacts.email, '');
  assert.equal(result.draft.contacts.languages, draft.contacts.languages);
  assert.equal(result.draft.skills, draft.skills);
  assert.equal(
    importClassifiedResume(result.draft, cv, { items }).draft,
    result.draft,
  );
});
await test('AC-13 missing, invented, out-of-order or misattributed assignments never replace the draft', async () => {
  const { importClassifiedResume } = await import('../lib/resume-ai.mjs');
  for (const patch of [
    { line: 1 },
    { line: 999 },
    { record: 1 },
    { field: 'skills' },
    { text: 'invented' },
    { field: 'project.name' },
  ]) {
    const changed = structuredClone(items);
    Object.assign(changed[11], patch);
    assert.throws(() => importClassifiedResume(draft, cv, { items: changed }));
  }
  assert.throws(() =>
    importClassifiedResume(draft, cv, { items: items.slice(1) }),
  );
  assert.deepEqual(draft.projects, []);
  assert.equal(draft.contacts.email, '');
});

function reply(content, reason = 'stop') {
  return Response.json({
    choices: [
      { finish_reason: reason, message: { role: 'assistant', content } },
    ],
  });
}

await test('AC-12 / AC-14: only DeepSeek receives the confirmed fragments and server credential', async (t) => {
  const { classifyResume } = await import('../server/resume-classifier.ts');
  const { prepareResumeLines } = await import('../lib/resume-ai.mjs');
  const lines = prepareResumeLines(cv);
  const previous = process.env.DEEPSEEK_RESUME_MODEL;
  t.after(() => {
    if (previous === undefined) delete process.env.DEEPSEEK_RESUME_MODEL;
    else process.env.DEEPSEEK_RESUME_MODEL = previous;
  });
  for (const model of ['', 'deepseek-v4-pro']) {
    process.env.DEEPSEEK_RESUME_MODEL = model;
    const result = await classifyResume(
      lines,
      'mock-secret',
      async (url, options) => {
        assert.equal(url, 'https://api.deepseek.com/chat/completions');
        assert.equal(options.redirect, 'error');
        assert.equal(options.headers.Authorization, 'Bearer mock-secret');
        assert.equal(options.cache, 'no-store');
        const body = JSON.parse(options.body);
        assert.equal(body.model, model || 'deepseek-flash');
        assert.equal(body.response_format.type, 'json_object');
        assert.equal(body.thinking.type, 'disabled');
        assert.match(body.messages[0].content, /json/i);
        assert.deepEqual(
          JSON.parse(body.messages[1].content),
          lines.map((line, i) => ({ line: i + 1, ...line })),
        );
        assert.doesNotMatch(
          options.body,
          /mock-secret|private@example|Secret skill/i,
        );
        return reply(JSON.stringify({ items }));
      },
    );
    assert.deepEqual(result, { items });
  }
});

await test('AC-13 / AC-14: reject empty, incomplete, unavailable or invalid classification without retries', async () => {
  const { classifyResume } = await import('../server/resume-classifier.ts');
  const { prepareResumeLines, validateLines } =
    await import('../lib/resume-ai.mjs');
  const lines = prepareResumeLines(cv);
  for (const response of [
    reply('  '),
    reply('bad'),
    reply(JSON.stringify({ items }), 'length'),
    reply('{"items":[]}'),
    Response.json({ choices: [] }),
    new Response('secret', { status: 401 }),
    null,
  ]) {
    let calls = 0;
    await assert.rejects(
      classifyResume(lines, 'mock', async () => {
        calls++;
        if (!response) throw new DOMException('timeout', 'TimeoutError');
        return response;
      }),
    );
    assert.equal(calls, 1);
  }
  for (const text of [
    'contact@example.org',
    '+86 135 8888 9000',
    'https://t.me/person',
    'x'.repeat(30001),
  ]) {
    assert.throws(() => validateLines([{ section: 'work', text, hint: '' }]));
  }
  assert.throws(() => validateLines(Array(241).fill(lines[0])));
});

await test('AC-2 / AC-10 / AC-12: AC-18: embedded project bodies stay in their own jobs', async () => {
  const { prepareResumeLines, importClassifiedResume } =
    await import('../lib/resume-ai.mjs');
  const sample =
    work.replace('Delivered software.\n', '') +
    projects +
    'Technology Stack: Kotlin\nSecond Ltd | Developer | 2018 - 2019\nDelivered software.\nProject 1: Portal\nTech Stack: C#';
  const lines = prepareResumeLines(sample);
  assert.ok(lines.every((l) => l.section === 'work'));
  assert.ok(
    lines.some(
      (l) =>
        l.hint === 'work.summary' &&
        l.text.includes('Technology Stack: Kotlin'),
    ),
  );
  let job = 0,
    project = 0;
  const assigned = lines.map(({ section, text, hint }, i) => {
    if (section === 'work' && text.endsWith('Ltd')) job++;
    if (hint === 'project.name') project++;
    const field =
      hint ||
      (section === 'project'
        ? 'project.summary'
        : text.endsWith('Ltd')
          ? 'work.company'
          : text.endsWith('Developer')
            ? 'work.role'
            : 'work.summary');
    return { line: i + 1, record: section === 'work' ? job : project, field };
  });
  const classified = importClassifiedResume(draft, sample, { items: assigned });
  assert.equal(
    classified.draft.roles[0].summary,
    projects + 'Technology Stack: Kotlin',
  );
  assert.equal(
    classified.draft.roles[1].summary,
    'Delivered software.\nProject 1: Portal\nTech Stack: C#',
  );
  assert.deepEqual(classified.draft.projects, []);
});
