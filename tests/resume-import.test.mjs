import assert from 'node:assert/strict';
import test from 'node:test';
import { importResume } from '../lib/resume-import.mjs';
import { readResumeFile } from '../lib/resume-file.ts';
import store from '../server/store.cjs';

function empty() {
  return {
    revision: 11,
    roles: [],
    projects: [],
    skills: [],
    notes: [],
    contacts: {
      name: 'Existing',
      phone: '',
      email: '',
      location: '',
      telegram: '',
      whatsapp: '',
      linkedin: '',
    },
  };
}

await test('AC-1 / AC-6: reject mismatched, empty, damaged and oversized files before importing', async () => {
  for (const name of ['cv.PDF', 'cv.doc', 'cv.docx']) {
    await assert.rejects(
      readResumeFile(new File(['plain text'], name)),
      /无法读取/,
    );
    await assert.rejects(readResumeFile(new File([], name)), /为空/);
  }
  await assert.rejects(
    readResumeFile(new File(['PK\u0003\u0004bad'], 'corrupt.docx')),
    /无法读取/,
  );
  await assert.rejects(readResumeFile(new File(['cv'], 'cv.html')), /请选择/);
  await assert.rejects(
    readResumeFile(new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'big.pdf')),
    /超过/,
  );
});

const work =
  'Work Experience\nAcme Ltd | Developer | Jan 2020 - Present\nBuilt services.';
const projects = 'Projects\nProject name: Atlas\nDescription: New maps';
const complete = work + '\n' + projects;

await test('AC-2: recognize English and Chinese date-first, inline and multi-line job headers in order', () => {
  const text = [
    '工 作 经 历',
    '2025.09 — 至今  星河科技有限公司  前端工程师',
    '负责组件库。',
    'Senior Engineer at Example Inc | Jan 2022 – Aug 2025',
    'Built an API.',
    '测试集团',
    '架构师',
    '2019年3月 至 2021年12月',
    '维护平台。',
    projects,
    '教育背景',
    'University',
    '2014 - 2018',
    'Do not copy',
  ].join('\n');
  const { draft } = importResume(empty(), text);
  assert.deepEqual(
    draft.roles.map((r) => [r.company, r.role, r.summary]),
    [
      ['星河科技有限公司', '前端工程师', '负责组件库。'],
      ['Example Inc', 'Senior Engineer', 'Built an API.'],
      ['测试集团', '架构师', '维护平台。'],
    ],
  );
  assert.equal(importResume(draft, text).draft, draft);
  store.validateResume(draft);
});

await test('AC-2 / AC-5 / AC-7: replace whole lists including matching records without inheriting obsolete fields', () => {
  const before = importResume(empty(), complete).draft;
  before.roles[0].summary = 'Old text';
  before.roles[0].roleZh = '旧职位';
  before.roles[0].tags = ['stale'];
  before.roles[0].stat = 'old metric';
  before.roles.push({ ...before.roles[0], company: 'Obsolete', id: 'old' });
  before.projects[0].company = 'Old company';
  before.projects[0].summary = 'Old maps';
  before.projects.push({
    ...before.projects[0],
    name: 'Old project',
    id: 'old',
  });
  before.notes = [
    { id: 'note', title: 'Manual note', blurb: 'Keep', type: 'A' },
  ];
  const snapshot = structuredClone(before);
  const { draft, issues } = importResume(before, complete);
  assert.deepEqual(issues, []);
  assert.deepEqual(before, snapshot);
  assert.equal(draft.roles.length, 1);
  assert.equal(draft.roles[0].roleZh, undefined);
  assert.deepEqual(draft.roles[0].tags, []);
  assert.equal(draft.roles[0].stat, '');
  assert.equal(draft.roles[0].summary, 'Built services.');
  assert.deepEqual(
    draft.projects.map((p) => [p.name, p.company, p.summary]),
    [['Atlas', '', 'New maps']],
  );
  assert.equal(draft.revision, before.revision);
  assert.deepEqual(draft.notes, before.notes);
  assert.equal(importResume(draft, complete).draft, draft);
  store.validateResume(draft);
});

await test('AC-3: skills and languages remain entirely manual even in mixed files', () => {
  const data = empty();
  data.skills = [
    {
      id: 'manual',
      name: 'My edit',
      level: 50,
      years: 1,
      impact: 5,
      group: 'Visual',
      fill: '#123456',
    },
  ];
  data.contacts.languages = [{ id: 'l', name: 'English', proficiency: 'B2' }];
  const before = structuredClone(data);
  const lists =
    'Technical Skills\nRust, C++\n工作语言：德语（流利）\nLanguages: French';
  assert.equal(importResume(data, lists).draft, data);
  const { draft } = importResume(
    data,
    work + '\n项目经历\n项目名称：报表工具\n技术栈：Rust\n' + lists,
  );
  assert.equal(draft.projects[0].technologies, 'Rust');
  assert.deepEqual(draft.skills, before.skills);
  assert.deepEqual(draft.contacts, before.contacts);
  assert.deepEqual(data, before);
});

await test('AC-2 / AC-7: separate roles, structured projects and undated personal projects', () => {
  const text = [
    '工作经历',
    '星河公司 | 工程师 | 2020.01 - 至今',
    '研发业务系统。',
    '项目经历',
    '交易平台 | 2023.01 - 2024.02',
    '所属公司：星河公司',
    '担任角色：技术负责人',
    '项目简介：订单中台',
    '个人职责：服务开发',
    '接口测试',
    '技术栈：Go、Redis',
    '项目成果：节省 30% 成本',
    '项目名称：个人站点',
    '项目描述：记录学习笔记',
    '专业技能：Python',
    '工作语言：日语',
    '教育背景',
    'Example University',
  ].join('\n');
  const { draft } = importResume(empty(), text);
  assert.equal(draft.roles[0].summary, '研发业务系统。');
  assert.equal(draft.projects.length, 2);
  const [first, personal] = draft.projects;
  assert.deepEqual(first, {
    id: first.id,
    name: '交易平台',
    dates: '2023.01 - 2024.02',
    company: '星河公司',
    role: '技术负责人',
    summary: '订单中台',
    responsibilities: '服务开发\n接口测试',
    technologies: 'Go、Redis',
    achievements: '节省 30% 成本',
  });
  assert.equal(personal.company, '');
  assert.equal(personal.summary, '记录学习笔记');
  assert.deepEqual(draft.skills, []);
  assert.equal(importResume(draft, text).draft, draft);
  store.validateResume(draft);
});

await test('AC-7 / AC-10: numbered projects inside a job are distinct from job titles and each other', () => {
  const text = [
    'Professional Experience',
    'Example Ltd',
    'Senior Developer',
    'Guangzhou | Sep 2025 - Jul 2026',
    'Project 1: Service Recovery (SCOTT)',
    'Developed a service.',
    'Project 2: Mobile App',
    'Handled releases.',
    'Second Ltd | Engineer | 2022 - 2024',
    'Regular duties.',
    '项目一：数据平台',
    '职责：构建报表',
    '技能：SQL',
  ].join('\n');
  const { draft, issues } = importResume(empty(), text);
  assert.deepEqual(issues, []);
  assert.deepEqual(
    draft.roles.map((r) => [r.company, r.role]),
    [
      ['Example Ltd', 'Senior Developer'],
      ['Second Ltd', 'Engineer'],
    ],
  );
  assert.equal(draft.roles[0].summary, 'Service Recovery (SCOTT)\nMobile App');
  assert.equal(draft.roles[1].summary, 'Regular duties.');
  assert.deepEqual(
    draft.projects.map((p) => [p.name, p.summary, p.responsibilities]),
    [
      ['Service Recovery (SCOTT)', 'Developed a service.', ''],
      ['Mobile App', 'Handled releases.', ''],
      ['数据平台', '', '构建报表'],
    ],
  );
  assert.equal(importResume(draft, text).draft, draft);
  store.validateResume(draft);
});

await test('AC-10: numbered and bilingual headings plus separate numbered entries', () => {
  for (const title of [
    '三、项目经历',
    '项目经历 Project Experience',
    '项目经验（部分）',
    '重点项目',
    '项目经\n历',
    'Projects',
  ]) {
    const { draft } = importResume(
      empty(),
      work + '\n' + title + '\nProject 1: Alpha\nA\nProject 2：Beta\nB',
    );
    assert.deepEqual(
      draft.projects.map((p) => p.name),
      ['Alpha', 'Beta'],
      title,
    );
    assert.equal(draft.roles[0].summary, 'Built services.', title);
  }
  const inline = importResume(
    empty(),
    work + '\n项目经历 2023.01 - 2024.05 星河商城\n项目简介：交易',
  );
  assert.equal(inline.draft.projects[0].name, '星河商城');
});

await test('AC-4: only fill blank contacts and keep unrelated sections and untrusted URLs out', () => {
  const current = empty();
  current.contacts.email = 'keep@example.org';
  const text =
    '个人信息\n姓名：新姓名\n电话：+86 139 0000 0012\nEmail: other@example.com\n所在地：广州\nhttps://linkedin.com.evil.example/x\nhttps://www.linkedin.com/in/test\nhttps://wa.me/12345\nhttps://t.me/demo\n工程笔记\n联系方式以外';
  const { draft } = importResume(current, text + '\n' + complete);
  assert.deepEqual(draft.contacts, {
    ...current.contacts,
    phone: '+86 139 0000 0012',
    location: '广州',
    linkedin: 'https://www.linkedin.com/in/test',
    whatsapp: 'https://wa.me/12345',
    telegram: 'https://t.me/demo',
  });
  assert.deepEqual(draft.notes, []);
  assert.equal(importResume(draft, text + '\n' + complete).draft, draft);
  assert.equal(
    importResume(empty(), 'Contact: new@example.org\n' + complete).draft
      .contacts.email,
    'new@example.org',
  );
  store.validateResume(draft);
});

await test('AC-5 / AC-6 / AC-10: missing or incomplete sections block all changes including contacts', () => {
  const current = importResume(empty(), complete).draft;
  const snapshot = structuredClone(current);
  for (const [text, expected] of [
    [work, '项目经历'],
    [projects, '工作经历'],
    [
      work + '\nExample Ltd | Manager\nAnother job without dates\n' + projects,
      '工作经历',
    ],
    [
      'Work Experience\nAcme Ltd | 2020 - 2023\nBuilt the dashboard.\nDelivered reporting.\n' +
        projects,
      '工作经历',
    ],
    [
      work + '\nProjects\nProject 1: Atlas\nDescription: good\nProject 2:',
      '项目经历',
    ],
    ['技能：React', '工作经历'],
    [
      'Work Experience\nGuangzhou | Sep 2025 - Jul 2026\nProject 1: Recovery\nDeveloped services',
      '工作经历',
    ],
    [work + '\nExample Ltd | Engineer | 2023 - 2024\n' + projects, '工作经历'],
    [complete + '\nProject 2:\nDescription: Missing name', '项目经历'],
    [complete + '\nProject 2: ' + 'X'.repeat(201), '项目经历'],
    [
      complete + '\nProject 2: Demo\nDescription: ' + 'x'.repeat(10001),
      '项目经历',
    ],
    [
      work +
        '\nProjects\n' +
        Array.from(
          { length: 201 },
          (_, i) => 'Project ' + (i + 1) + ': App ' + i,
        ).join('\n'),
      '项目经历',
    ],
  ]) {
    const result = importResume(current, 'Contact: new@example.org\n' + text);
    assert.equal(result.draft, current);
    assert.deepEqual(result.changes, []);
    assert.ok(
      result.issues.some((issue) => issue.includes(expected)),
      text.slice(0, 80),
    );
    assert.deepEqual(current, snapshot);
  }
});

await test('AC-7: recognize standalone project labels, repeated sections and separated dates', () => {
  const text = [
    work,
    '项目名称：个人博客',
    '项目简介：写作工具',
    '项目经验',
    '2024.02 - 2024.10',
    '项目名称：移动门户',
    '职责：交付',
    'Projects',
    'Project name: Life at Sea',
    'Tech Stack: Go',
    'Skills: CSS',
    'Languages: French',
  ].join('\n');
  const result = importResume(empty(), text);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(
    result.draft.projects.map((p) => p.name),
    ['个人博客', '移动门户', 'Life at Sea'],
  );
  assert.equal(result.draft.projects[1].dates, '2024.02 - 2024.10');
  assert.equal(result.draft.projects[2].technologies, 'Go');
  assert.equal(importResume(result.draft, text).draft, result.draft);
});

await test('AC-10: preserve a title and employer above a location/date row and resume work after nested projects', () => {
  const text = [
    'Work Experience',
    'Senior Engineer | Example Ltd',
    'Sep 2025 - Jul 2026 | Guangzhou',
    'Project 1: Recovery',
    'Implemented alerts.',
    'Project 2: Monitoring',
    'Developed dashboards.',
    'Another Ltd',
    'Product Manager',
    '2021 - 2024',
    'Managed delivery.',
    'Project 1: Reporting',
    'Product details',
  ].join('\n');
  const result = importResume(empty(), text);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(
    result.draft.roles.map((r) => [r.company, r.role]),
    [
      ['Example Ltd', 'Senior Engineer'],
      ['Another Ltd', 'Product Manager'],
    ],
  );
  assert.deepEqual(
    result.draft.projects.map((p) => p.name),
    ['Recovery', 'Monitoring', 'Reporting'],
  );
});
