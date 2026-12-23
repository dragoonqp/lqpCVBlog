import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@libsql/client';
import local from '../server/local-store.cjs';
import remote from '../server/remote-store.cjs';
import migration from '../scripts/migrate-turso.cjs';
import { importResume } from '../lib/resume-import.mjs';
import {
  importClassifiedResume,
  prepareResumeLines,
} from '../lib/resume-ai.mjs';
import i18n from '../lib/resume-i18n.cjs';

process.env.RESUME_DB_PATH = ':memory:';
process.env.VERCEL = '';
process.env.RESUME_ADMIN_PASSWORD = '';
const en =
  'private@example.org\nWork Experience\nAcme Ltd | Developer | 2023 - Present\nBuilt software.\nProjects\nProject 1: Portal\nTech Stack: Kotlin';
const zh =
  '工作经历\n中文公司 | 开发工程师 | 2022 - 至今\n负责维护。\n项目经历\n项目一：工单平台\n技术栈：Go\n项目二：商城';

await test('AC-15 / AC-16: English imports preserve visible legacy Chinese, edited rows and contacts', () => {
  const old = structuredClone(local.readResume());
  delete old.rolesZh;
  delete old.projectsZh;
  old.roles[0].roleZh = '手填职位';
  old.roles[0].summaryZh = '手填描述';
  old.projects = [{ id: 'custom', name: '旧项目', summary: '原文' }];
  old.contacts.email = '';
  const snap = structuredClone(old);
  const english = importResume(old, en);
  assert.equal(english.locale, 'en');
  assert.equal(english.draft.rolesZh[0].role, '手填职位');
  assert.equal(english.draft.rolesZh[0].summary, '手填描述');
  assert.equal(
    english.draft.rolesZh[1].summary,
    i18n.translate(old.roles[1].summary, 'zh', old.roles[1].summaryZh),
  );
  assert.deepEqual(english.draft.projectsZh, old.projects);
  assert.equal(english.draft.contacts.email, '');
  assert.deepEqual(old, snap);
  const chinese = importResume(english.draft, zh);
  assert.equal(chinese.locale, 'zh');
  assert.equal(chinese.draft.roles, english.draft.roles);
  assert.equal(chinese.draft.projects, english.draft.projects);
  assert.equal(chinese.draft.projectsZh.length, 2);
  chinese.draft.projectsZh.reverse();
  chinese.draft.rolesZh[0].summary = '未保存编辑';
  const second = importResume(chinese.draft, en.replace('Portal', 'Other'));
  assert.equal(second.draft.projectsZh, chinese.draft.projectsZh);
  assert.equal(second.draft.rolesZh, chinese.draft.rolesZh);
  assert.equal(second.draft.projects[0].name, 'Other');
  assert.equal(
    importResume(second.draft, en.replace('Portal', 'Other')).draft,
    second.draft,
  );
  const items = prepareResumeLines(en).map(({ hint }, i) => ({
    line: i + 1,
    record: 1,
    field: hint || ['work.company', 'work.role', '', 'work.summary'][i],
  }));
  const ai = importClassifiedResume(second.draft, en, { items });
  assert.equal(ai.draft.rolesZh, second.draft.rolesZh);
  assert.equal(ai.draft.projectsZh, second.draft.projectsZh);
  assert.equal(ai.draft.contacts.email, '');
  assert.equal(ai.draft.projects[0].name, 'Portal');
  assert.equal(
    importResume(ai.draft, en, 'zh').draft.projectsZh[0].name,
    'Portal',
  );
});

await test('AC-16: migration, old clients, explicit empty Chinese lists and separate conflicts', async () => {
  const source = local.readResume();
  const chinese = local.saveResume(importResume(source, zh).draft);
  const changed = local.saveResume({
    ...importResume(source, en).draft,
    baseline: source,
  });
  assert.deepEqual(changed.projectsZh, chinese.projectsZh);
  assert.equal(changed.projects.length, 1);
  assert.throws(
    () =>
      local.saveResume({
        ...source,
        projectsZh: [{ id: '1', name: '另一个' }],
        baseline: source,
      }),
    (e) => e.status === 409,
  );
  assert.throws(() => local.saveResume({ ...changed, rolesZh: [{}] }));
  assert.throws(() =>
    local.saveResume({ ...changed, projectsZh: [{ id: 'bad', name: '' }] }),
  );
  const db = createClient({ url: ':memory:' });
  try {
    await migration.migrateLocal(local.db(), db);
    const store = remote.createRemoteStore(db);
    const initial = await store.readResume();
    assert.deepEqual(initial, changed);
    const old = structuredClone(initial);
    delete old.rolesZh;
    delete old.projectsZh;
    old.roles[0].company = 'Edited';
    const saved = await store.saveResume(old);
    assert.deepEqual(saved.rolesZh, changed.rolesZh);
    assert.deepEqual(saved.projectsZh, changed.projectsZh);
    await store.saveResume({ ...saved, rolesZh: [], projectsZh: [] });
    const final = await store.readResume();
    assert.deepEqual(final.rolesZh, []);
    assert.deepEqual(final.projectsZh, []);
    assert.equal(final.roles.length, 1);
  } finally {
    db.close();
  }
});

await test('AC-17: bilingual suggestions are one-to-one, by section, and may leave either side unmatched', async () => {
  const { preparePairs, checkPairs } = await import('../lib/resume-pairs.mjs');
  const data = importResume(
    importResume(local.readResume(), zh).draft,
    en,
  ).draft;
  const rows = preparePairs(data);
  assert.doesNotMatch(
    JSON.stringify(rows),
    /private@example|负责维护|Built software/,
  );
  const result = {
    pairs: [
      { en: 1, zh: 1 },
      { en: 2, zh: 3 },
    ],
  };
  assert.deepEqual(checkPairs(rows, result), result.pairs);
  for (const pairs of [
    [{ en: 1, zh: 2 }],
    [{ en: 2, zh: 4 }],
    [
      { en: 2, zh: 2 },
      { en: 2, zh: 3 },
    ],
    [{ en: 1, zh: 1, name: 'invented' }],
  ]) {
    assert.throws(() => checkPairs(rows, { pairs }));
  }
  assert.deepEqual(checkPairs(rows, { pairs: [] }), []);
});

await test('AC-17: DeepSeek sees indexed titles only and rejects a wrong-section response', async () => {
  const { preparePairs, validatePairInput } =
    await import('../lib/resume-pairs.mjs');
  const { matchResume } = await import('../server/resume-classifier.ts');
  const data = importResume(
    importResume(local.readResume(), zh).draft,
    en,
  ).draft;
  const rows = preparePairs(data);
  assert.throws(() =>
    validatePairInput({
      ...rows,
      zh: [{ kind: 'work', label: 'contact@company.com' }],
    }),
  );
  const fake = (pairs) => async (url, init) => {
    assert.equal(url, 'https://api.deepseek.com/chat/completions');
    const request = JSON.parse(init.body);
    const body = JSON.parse(request.messages[1].content);
    assert.deepEqual(body.zh[2], { index: 3, ...rows.zh[2] });
    assert.doesNotMatch(
      request.messages[1].content,
      /private@example|负责维护|Built software/,
    );
    return Response.json({
      choices: [
        {
          finish_reason: 'stop',
          message: { content: JSON.stringify({ pairs }) },
        },
      ],
    });
  };
  const good = [{ en: 2, zh: 3 }];
  assert.deepEqual(await matchResume(rows, 'test-only', fake(good)), {
    pairs: good,
  });
  await assert.rejects(
    matchResume(rows, 'test-only', fake([{ en: 1, zh: 2 }])),
  );
});

await test('AC-15: conflicting work headings do not choose a target silently', () => {
  const data = local.readResume();
  const mixed = en + '\n' + zh;
  const result = importResume(data, mixed);
  assert.equal(result.draft, data);
  assert.match(result.issues.join(' '), /指定导入语言/);
});

await test('AC-15: an English work history with a localized heading cannot overwrite Chinese by accident', () => {
  const current = local.readResume();
  const ambiguous = en.replace('Work Experience', '工作经历 Work Experience');
  const result = importResume(current, ambiguous);
  assert.equal(result.draft, current);
  assert.match(result.issues.join(' '), /指定导入语言/);
  const manual = importResume(current, ambiguous, 'en');
  assert.equal(manual.draft.rolesZh, current.rolesZh);
  assert.equal(manual.draft.roles[0].company, 'Acme Ltd');
});
