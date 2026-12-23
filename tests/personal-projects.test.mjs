import assert from 'node:assert/strict';
import test from 'node:test';
import { importResume } from '../lib/resume-import.mjs';
import {
  prepareResumeLines,
  importClassifiedResume,
} from '../lib/resume-ai.mjs';
import { technologyTags } from '../lib/tech-tags.mjs';

const current = {
  roles: [{ id: 'en', company: 'Example' }],
  projects: [{ id: 'en-p', name: 'Keep' }],
  rolesZh: [],
  projectsZh: [{ id: 'old', name: '旧项目' }],
  skills: [{ name: 'Manual' }],
  contacts: { languages: [{ name: 'English' }] },
};
const jobs = [
  '工作经历',
  '示例科技有限公司 | 开发工程师',
  '2021.09 – 2024.07 | 广州',
  '项目1：内部平台（旧版）',
  '项目介绍：维护系统。',
  '技术栈：Java + SQL',
  '项目经历亮点',
  '提升性能。',
].join('\n');
const personal = [
  '个人开发项目',
  '项目1：应用（移动版）(2024.09 – 2024.10)AI assisted development',
  '项目介绍：移动应用。',
  '项目经历亮点',
  '已上线。',
  '项目2：服务台(2024.10 – 当前进行中)',
  '项目介绍：管理工单。',
  '1. 构建接口。',
  '技术栈：Go + Redis',
  '项目 3：分析平台 (2024 年 5 月 - 2024 年 6 月)',
  '项目介绍：统计数据。',
  '技术栈：Python 3.11+ / FastAPI',
  '+ Docker Compose',
  '项目4：地图平台（2019.09 – 2020.03）',
  '项目介绍：展示轨迹。',
  '1. 构建地图。',
  '2. 开发移动端。',
  '技术栈：Vue + ArcGIS',
  '项目经历亮点',
  '支持定位。',
  '精度提高。',
].join('\n');

function classified(base, text) {
  let project = 0;
  const items = prepareResumeLines(text).map(
    ({ section, text, hint }, index) => {
      if (hint === 'project.name') project++;
      const field =
        hint ||
        (section === 'project'
          ? 'project.summary'
          : text.endsWith('公司')
            ? 'work.company'
            : text.endsWith('工程师')
              ? 'work.role'
              : 'work.summary');
      return {
        line: index + 1,
        record: section === 'project' ? project : 1,
        field,
      };
    },
  );
  return importClassifiedResume(base, text, { items });
}

await test('AC-21 personal project headings and inline dates preserve zh fields on both paths', () => {
  for (const title of ['个人开发项目', '个人项目经历', '个人开发项目经验']) {
    const text = personal.replace('个人开发项目', title) + '\n' + jobs;
    const { draft, issues, projectsPreserved } = importResume(current, text);
    assert.deepEqual(issues, []);
    assert.equal(projectsPreserved, false);
    assert.deepEqual(
      draft.projectsZh.map((p) => [p.name, p.dates]),
      [
        ['应用（移动版）', '2024.09 – 2024.10'],
        ['服务台', '2024.10 – 当前进行中'],
        ['分析平台', '2024 年 5 月 - 2024 年 6 月'],
        ['地图平台', '2019.09 – 2020.03'],
      ],
    );
    const [one, two, three, four] = draft.projectsZh;
    assert.equal(one.summary, 'AI assisted development\n移动应用。');
    assert.equal(one.achievements, '已上线。');
    assert.equal(two.responsibilities, '1. 构建接口。');
    assert.deepEqual(technologyTags(three.technologies), [
      'Python 3.11+',
      'FastAPI',
      'Docker Compose',
    ]);
    assert.equal(four.responsibilities, '1. 构建地图。\n2. 开发移动端。');
    assert.equal(four.technologies, 'Vue + ArcGIS');
    assert.equal(four.achievements, '支持定位。\n精度提高。');
    assert.equal(draft.rolesZh.length, 1);
    assert.match(draft.rolesZh[0].summary, /项目1：内部平台（旧版）/);
    assert.deepEqual(draft.rolesZh[0].tags, ['Java', 'SQL']);
    for (const key of ['roles', 'projects', 'contacts', 'skills'])
      assert.deepEqual(draft[key], current[key]);
    assert.equal(importResume(draft, text).draft, draft);
    assert.equal(classified(draft, text).draft, draft);
  }
});

await test('AC-21 explicit empty or damaged section cannot preserve a misleading partial draft', () => {
  for (const body of ['', '项目1：', '项目 1：（2022.01 – 2022.05）']) {
    const text = jobs + '\n个人项目经历\n' + body;
    assert.equal(importResume(current, text).draft, current);
    if (body) assert.throws(() => classified(current, text));
    else {
      const result = classified(current, text);
      assert.equal(result.draft, current);
      assert.ok(result.issues.length);
    }
  }
  const result = importResume(
    current,
    jobs + '\n个人项目经历\n项目一：应用（企业版）\n项目介绍：支持登录。',
  );
  assert.equal(result.draft.projectsZh[0].name, '应用（企业版）');
  assert.equal(result.draft.projectsZh[0].dates, '');
});
