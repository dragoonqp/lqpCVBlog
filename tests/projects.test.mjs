import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@libsql/client';
import local from '../server/local-store.cjs';
import remote from '../server/remote-store.cjs';
import migration from '../scripts/migrate-turso.cjs';
import { importResume } from '../lib/resume-import.mjs';

process.env.RESUME_DB_PATH = ':memory:';
process.env.VERCEL = '';
process.env.TURSO_DATABASE_URL = '';
process.env.TURSO_AUTH_TOKEN = '';
process.env.RESUME_ADMIN_PASSWORD = '';

await test('AC-5 / AC-8 / AC-9: ordered project CRUD, legacy requests, validation, migration and conflicts', async () => {
  const client = createClient({ url: ':memory:' });
  try {
    const base = local.readResume();
    assert.deepEqual(base.projects, []);
    const draft = importResume(
      base,
      '工作经历\n测试公司 | 工程师 | 2020 - 至今\n维护系统。\nProjects\nProject name: One\nDescription: First\nProject name: Two\nDescription: Second',
      'en',
    ).draft;
    draft.projects.reverse();
    const saved = local.saveResume(draft);
    assert.deepEqual(
      local.readResume().projects.map((p) => p.name),
      ['Two', 'One'],
    );
    const legacy = structuredClone(saved);
    delete legacy.projects;
    legacy.contacts.location = 'Updated';
    assert.deepEqual(local.saveResume(legacy).projects, saved.projects);
    await migration.migrateLocal(local.db(), client);
    const store = remote.createRemoteStore(client);
    const initial = await store.readResume();
    assert.deepEqual(initial.projects, saved.projects);
    const edited = structuredClone(initial);
    edited.projects[0].name = 'Revised';
    const changed = await store.saveResume(edited);
    const conflict = structuredClone(initial);
    conflict.projects.pop();
    await assert.rejects(
      store.saveResume({ ...conflict, baseline: initial }),
      (e) => e.status === 409,
    );
    const parallel = structuredClone(initial);
    parallel.contacts.location = 'Another edit';
    const merged = await store.saveResume({ ...parallel, baseline: initial });
    assert.deepEqual(merged.projects, changed.projects);
    for (const invalid of [
      [{ id: 'invalid', name: ' ' }],
      [...merged.projects, ...merged.projects],
      Array(201).fill({}),
      [{ ...merged.projects[0], technologies: 'a'.repeat(1001) }],
    ]) {
      await assert.rejects(
        store.saveResume({ ...merged, projects: invalid }),
        (e) => e.status === 400,
      );
    }
    assert.deepEqual((await store.readResume()).projects, changed.projects);
    const cleared = await store.saveResume({ ...merged, projects: [] });
    assert.deepEqual((await store.readResume()).projects, []);
    assert.equal((await store.saveResume(cleared)).revision, cleared.revision);
    await client.execute('DROP TABLE resume_projects');
    assert.deepEqual(
      (await remote.createRemoteStore(client).readResume()).projects,
      [],
    );
  } finally {
    client.close();
    local.db().close();
  }
});
