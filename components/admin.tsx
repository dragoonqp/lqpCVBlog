'use client';
import { technologyTags } from '@/lib/tech-tags.mjs';
import { useEffect, useState, useRef } from 'react';
import type { Contacts, ResumeData, Role, Skill } from '@/lib/resume-types';
import { saveWithRebase, DraftConflict } from '@/lib/save-resume.cjs';
import { insertPastedText } from '@/lib/paste-format.cjs';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogClose } from '@/components/ui/dialog';
import ResumeImport from '@/components/resume-import';
import ContactCodes from '@/components/contact-codes';
import { skillGroups } from '@/lib/resume-types';

function applyPastedText(
  event: React.ClipboardEvent<HTMLTextAreaElement>,
  currentValue: string,
  onChange: (value: string) => void,
) {
  const pasted = event.clipboardData.getData('text/plain');
  if (!pasted) return;

  event.preventDefault();
  const target = event.currentTarget;
  const result = insertPastedText(
    currentValue,
    pasted,
    target.selectionStart,
    target.selectionEnd,
  );
  onChange(result.value);
  requestAnimationFrame(() => {
    target.setSelectionRange(result.selectionStart, result.selectionEnd);
  });
}

async function request(url: string, method: string, body: unknown) {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(result.error || '操作失败，请重试'), {
      status: response.status,
    });
  return result;
}
const contactFields: {
  key: Exclude<keyof Contacts, 'languages'>;
  label: string;
  placeholder: string;
  type?: string;
}[] = [
  { key: 'name', label: '姓名 / English name', placeholder: 'Qiuping Long' },
  { key: 'nameZh', label: '中文姓名（可选）', placeholder: '留空时使用上方姓名' },
  { key: 'phone', label: '电话', placeholder: '+86 186 2044 5753' },
  {
    key: 'email',
    label: '邮箱',
    placeholder: 'name@example.com',
    type: 'email',
  },
  { key: 'location', label: '所在地', placeholder: 'Guangzhou, China' },
  {
    key: 'linkedin',
    label: 'LinkedIn',
    placeholder: 'https://www.linkedin.com/in/your-name',
    type: 'url',
  },
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    placeholder: 'https://wa.me/8618620445753',
    type: 'url',
  },
  {
    key: 'telegram',
    label: 'Telegram / TG',
    placeholder: 'https://t.me/username',
    type: 'url',
  },
];
const projectFields = [
  ['name', '项目名称', 200],
  ['dates', '项目时间', 200],
  ['company', '所属公司', 200],
  ['role', '担任角色', 200],
  ['summary', '项目简介', 10000],
  ['responsibilities', '个人职责', 10000],
  ['technologies', '项目技术栈（支持逗号、加号、空格分隔的斜杠或换行）', 1000],
  ['achievements', '项目成果', 10000],
] as const;

export default function Admin({
  initialData,
}: {
  initialData: ResumeData | null;
}) {
  const [data, setData] = useState(initialData);
  const [baseline, setBaseline] = useState(JSON.stringify(initialData));
  const [tab, setTab] = useState<'roles' | 'projects' | 'skills' | 'notes' | 'contacts' | 'account'>(
    'roles',
  );
  const [savedPopup, setSavedPopup] = useState(false);
  const [experienceLocale, setExperienceLocale] = useState<'en' | 'zh'>('en');
  const rolesKey = experienceLocale === 'zh' ? 'rolesZh' : 'roles';
  const projectsKey = experienceLocale === 'zh' ? 'projectsZh' : 'projects';
  const [noteLocale, setNoteLocale] = useState<'en' | 'zh'>('en');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [hasConflict, setHasConflict] = useState(false);
  async function loadLatest(): Promise<ResumeData> {
    const response = await fetch('/api/admin/resume', { cache: 'no-store' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || '无法读取最新数据');
    return result;
  }
  function downloadDraft() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'resume-draft.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const dirty = !!data && JSON.stringify(data) !== baseline;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  async function action(fn: () => Promise<void>) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : '操作失败');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  const updateRole = (id: string, patch: Partial<Role>) =>
    setData(
      (value) =>
        value && {
          ...value,
          [rolesKey]: value[rolesKey].map((row) =>
            row.id === id ? { ...row, ...patch } : row,
          ),
        },
    );
  const updateSkill = (id: string, patch: Partial<Skill>) =>
    setData(
      (value) =>
        value && {
          ...value,
          skills: value.skills.map((row) =>
            row.id === id ? { ...row, ...patch } : row,
          ),
        },
    );
  function move(kind: 'roles' | 'projects' | 'rolesZh' | 'projectsZh' | 'skills' | 'notes', index: number, direction: number) {
    if (!data) return;
    const rows = [...data[kind]];
    [rows[index], rows[index + direction]] = [
      rows[index + direction],
      rows[index],
    ];
    setData({ ...data, [kind]: rows });
  }
  function rowActions(kind: 'roles' | 'projects' | 'rolesZh' | 'projectsZh' | 'skills' | 'notes', index: number, name: string) {
    return (
      <div className="row-actions">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => move(kind, index, -1)}
          aria-label={`上移 ${name}`}
        >
          ↑ 上移
        </button>
        <button
          type="button"
          disabled={index === data![kind].length - 1}
          onClick={() => move(kind, index, 1)}
          aria-label={`下移 ${name}`}
        >
          ↓ 下移
        </button>
        <button
          className="danger"
          type="button"
          onClick={() =>
            setData(
              (value) =>
                value && {
                  ...value,
                  [kind]: value[kind].filter((_, i) => i !== index),
                },
            )
          }
        >
          删除
        </button>
      </div>
    );
  }
  if (!data)
    return (
      <main className="admin-shell login-shell">
        <a href="/">← 返回简历</a>
        <div className="login-card">
          <span className="admin-eyebrow">RESUME ADMIN</span>
          <h1>登录数据管理</h1>
          <p>使用管理员账号编辑简历内容。</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void action(async () => {
                await request('/api/admin/login', 'POST', {
                  username: form.get('username'),
                  password: form.get('password'),
                });
                const response = await fetch('/api/admin/resume', {
                  cache: 'no-store',
                });
                if (!response.ok) throw new Error('无法读取数据，请重新登录');
                const next = await response.json();
                setData(next);
                setBaseline(JSON.stringify(next));
              });
            }}
          >
            <fieldset disabled={busy}>
              <label>
                账号
                <input
                  name="username"
                  autoComplete="username"
                  required
                  maxLength={80}
                />
              </label>
              <label>
                密码
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                />
              </label>
              <button className="primary" type="submit">
                {busy ? '登录中…' : '登录'}
              </button>
            </fieldset>
          </form>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="form-success" role="status">
              {message}
            </p>
          )}
        </div>
      </main>
    );
  return (
    <main className="admin-shell">
      <Dialog open={savedPopup} onOpenChange={setSavedPopup}>
        <DialogContent className="save-success-dialog" showCloseButton={false}>
          <DialogTitle>保存成功</DialogTitle>
          <DialogDescription>简历内容已保存并更新。</DialogDescription>
          <DialogClose className="primary">知道了</DialogClose>
        </DialogContent>
      </Dialog>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">RESUME ADMIN</span>
          <h1>简历数据管理</h1>
          <p>编辑后点击保存，简历页面刷新即可显示最新内容。</p>
        </div>
        <div className="admin-header-actions">
          <a href="/" target="_blank" rel="noreferrer">
            查看简历 ↗
          </a>
          <button
            disabled={busy || dirty}
            title={dirty ? '请先保存或撤销修改' : ''}
            onClick={() =>
              void action(async () => {
                await request('/api/admin/logout', 'POST', {});
                setData(null);
                setBaseline('null');
              })
            }
          >
            退出登录
          </button>
        </div>
      </header>
      <ResumeImport
        activeLocale={experienceLocale}
        data={data}
        disabled={busy}
        run={action}
        onChange={(next, locale) => {
          if(locale) setExperienceLocale(locale);
          setData(next);
          setError('');
          setMessage('');
          if (tab !== 'projects') setTab('roles');
        }}
      />
      <div
        className="admin-tabs"
        role="tablist"
        aria-label="管理内容"
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))
            return;
          event.preventDefault();
          const buttons = Array.from(
            event.currentTarget.querySelectorAll<HTMLButtonElement>(
              '[role="tab"]',
            ),
          );
          const index = buttons.indexOf(
            document.activeElement as HTMLButtonElement,
          );
          const next =
            event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? buttons.length - 1
                : (index +
                    (event.key === 'ArrowRight' ? 1 : -1) +
                    buttons.length) %
                  buttons.length;
          buttons[next].focus();
          buttons[next].click();
        }}
      >
        {(
          [
            ['roles', '工作经历'],
            ['projects', '项目经历'],
            ['skills', 'Technical Skills'],
            ['notes', '工程笔记'],
            ['contacts', '基本信息'],
            ['account', '账号安全'],
          ] as const
        ).map(([key, title]) => (
          <button
            key={key}
            id={`tab-${key}`}
            role="tab"
            tabIndex={tab === key ? 0 : -1}
            aria-selected={tab === key}
            aria-controls={`panel-${key}`}
            onClick={() => {
              setTab(key);
              setError('');
              setMessage('');
            }}
          >
            {title}
          </button>
        ))}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="form-success" role="status">
          {message}
        </p>
      )}
      {hasConflict && (
        <div className="editor-card" role="status">
          <p>当前输入仍保留在表单中。建议先下载草稿，再载入最新数据核对。</p>
          <div className="row-actions">
            <button type="button" disabled={busy} onClick={downloadDraft}>
              下载当前草稿
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void action(async () => {
                  const latest = await loadLatest();
                  setData(latest);
                  setBaseline(JSON.stringify(latest));
                  setHasConflict(false);
                  setMessage('已载入最新数据，请结合备份草稿重新编辑。');
                })
              }
            >
              载入最新数据（替换当前草稿）
            </button>
          </div>
        </div>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void action(async () => {
            let next: ResumeData;
            try {
              next = await saveWithRebase(
                JSON.parse(baseline),
                data,
                (value, base) =>
                  request('/api/admin/resume', 'PUT', {
                    ...value,
                    baseline: base,
                  }),
                loadLatest,
              );
            } catch (failure) {
              if (failure instanceof DraftConflict) setHasConflict(true);
              throw failure;
            }
            setHasConflict(false);
            setData(next);
            setBaseline(JSON.stringify(next));
            setSavedPopup(true);
            if ('BroadcastChannel' in window) {
              const channel = new BroadcastChannel('resume-updates');
              channel.postMessage('saved');
              channel.close();
            }
          });
        }}
      >
        <fieldset disabled={busy}>
          <section
            className="admin-panel"
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
          >
            {(tab === 'roles' || tab === 'projects') && (
              <fieldset className="experience-language" aria-label="编辑经历语言">
                <span>编辑版本</span>
                <button type="button" aria-pressed={experienceLocale === 'en'} onClick={() => setExperienceLocale('en')}>英文版</button>
                <button type="button" aria-pressed={experienceLocale === 'zh'} onClick={() => setExperienceLocale('zh')}>中文版</button>
              </fieldset>
            )}
            {tab === 'roles' && (
              <>
                <div className="panel-heading">
                  <div>
                    <h2>工作经历</h2>
                    <p>两个版本独立排序，修改后保存生效。</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setData({
                        ...data,
                        [rolesKey]: [
                          ...data[rolesKey],
                          {
                            id: crypto.randomUUID(),
                            company: '',
                            role: '',
                            dates: '',
                            summary: '',
                            tags: [],
                            stat: '',
                          },
                        ],
                      })
                    }
                  >
                    ＋ 添加经历
                  </button>
                </div>
                {!data[rolesKey].length && (
                  <p className="empty-state">
                    还没有工作经历，点击“添加经历”开始。
                  </p>
                )}
                {data[rolesKey].map((row, i) => (
                  <article className="editor-card" key={row.id}>
                    <div className="editor-card-heading">
                      <h3>
                        {String(i + 1).padStart(2, '0')} ·{' '}
                        {row.company || '新工作经历'}
                      </h3>
                      {rowActions(rolesKey, i, row.company)}
                    </div>
                    <div className="form-grid">
                      <label>
                        公司
                        <input
                          required
                          maxLength={200}
                          value={row.company}
                          onChange={(e) =>
                            updateRole(row.id, { company: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        职位
                        <input
                          required
                          maxLength={200}
                          value={row.role}
                          onChange={(e) =>
                            updateRole(row.id, { role: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        起止日期
                        <input
                          required
                          maxLength={200}
                          placeholder="2025.09 — Present"
                          value={row.dates}
                          onChange={(e) =>
                            updateRole(row.id, { dates: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        成果标注（可选）
                        <input
                          maxLength={200}
                          value={row.stat}
                          onChange={(e) =>
                            updateRole(row.id, { stat: e.target.value })
                          }
                        />
                      </label>
                      <label className="wide">
                        经历描述
                        <textarea
                          required
                          maxLength={10000}
                          rows={4}
                          value={row.summary}
                          onChange={(e) =>
                            updateRole(row.id, { summary: e.target.value })
                          }
                          onPaste={(event) =>
                            applyPastedText(event, row.summary, (summary) =>
                              updateRole(row.id, { summary }),
                            )
                          }
                        />
                      </label>
                      <label className="wide">
                        技术标签（英文逗号分隔，每个最多 200 个字符）
                        <input
                          value={row.tags.join(',')}
                          onChange={(e) =>
                            updateRole(row.id, {
                              tags: e.target.value
                                ? e.target.value.split(',')
                                : [],
                            })
                          }
                        />
                      </label>
                    </div>
                  </article>
                ))}
              </>
            )}
            {tab === 'projects' && (
              <>
                <div className="panel-heading">
                  <div>
                    <h2>项目经历</h2>
                    <p>仅项目名称必填。个人项目可留空公司，技术栈仅在本项目中展示。</p>
                  </div>
                  <button type="button" disabled={data[projectsKey].length >= 200}
                    onClick={() => setData({ ...data, [projectsKey]: [...data[projectsKey], {
                      id: crypto.randomUUID(), name: '', dates: '', company: '', role: '',
                      summary: '', responsibilities: '', technologies: '', achievements: '',
                    }] })}>
                    ＋ 添加项目
                  </button>
                </div>
                {!data[projectsKey].length && (
                  <p className="empty-state">还没有项目经历。可以导入简历或手动添加项目。</p>
                )}
                {data[projectsKey].map((project, i) => (
                  <article key={project.id} className="editor-card project-editor">
                    <div className="editor-card-heading">
                      <h3>{String(i + 1).padStart(2, '0')} · {project.name || '新项目'}</h3>
                      {rowActions(projectsKey, i, project.name || '新项目')}
                    </div>
                    <div className="form-grid">
                      {projectFields.map(([field, label, limit]) => {
                        const update = (value: string) => setData(current => current && ({
                          ...current,
                          [projectsKey]: current[projectsKey].map(item =>
                            item.id === project.id ? { ...item, [field]: value } : item),
                        }));
                        const props = {
                          value: project[field],
                          maxLength: limit,
                          onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(event.target.value),
                        };
                        return (
                          <label className={limit > 200 ? 'wide' : ''} key={field}>
                            {label}
                            {limit === 10000 || field === 'technologies' ? (
                              <textarea rows={field === 'technologies' ? 2 : 4} {...props}
                                onPaste={event => applyPastedText(event, project[field], update)} />
                            ) : (
                              <input required={field === 'name'} {...props} />
                            )}
                          </label>
                        );
                      })}
                      {project.technologies.trim() && (
                        <div className="wide project-tag-preview">
                          技术标签
                          <div className="tags">
                            {technologyTags(project.technologies).map(tag => <span key={tag}>{tag}</span>)}
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </>
            )}
            {tab === 'skills' && (
              <>
                <div className="panel-heading">
                  <div>
                    <h2>Technical Skills</h2>
                    <p>
                      掌握程度
                      0–100%；使用年限与影响范围用于技能气泡图。留空的指标不绘制。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setData({
                        ...data,
                        skills: [
                          ...data.skills,
                          {
                            id: crypto.randomUUID(),
                            name: '',
                            group: 'Frontend',
                            level: null,
                            years: null,
                            impact: 5,
                            fill: '#5685d6',
                          },
                        ],
                      })
                    }
                  >
                    ＋ 添加技能
                  </button>
                </div>
                {!data.skills.length && (
                  <p className="empty-state">
                    还没有技能，点击“添加技能”开始。
                  </p>
                )}
                {data.skills.map((row, i) => (
                  <article className="editor-card" key={row.id}>
                    <div className="editor-card-heading">
                      <h3>{row.name || '新技能'}</h3>
                      {rowActions('skills', i, row.name)}
                    </div>
                    <div className="form-grid skill-form">
                      <label>
                        技能名称
                        <input
                          required
                          maxLength={100}
                          value={row.name}
                          onChange={(e) =>
                            updateSkill(row.id, { name: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        所属分组
                        <select
                          value={row.group}
                          onChange={(e) =>
                            updateSkill(row.id, {
                              group: e.target.value as Skill['group'],
                            })
                          }
                        >
                          {skillGroups.map((group) => (
                            <option key={group}>{group}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        掌握程度（%）
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="any"
                          placeholder="未设置"
                          value={row.level ?? ''}
                          onChange={(e) =>
                            updateSkill(row.id, {
                              level:
                                e.target.value === ''
                                  ? null
                                  : Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <label>
                        使用年限
                        <input
                          type="number"
                          min={0}
                          max={60}
                          step="any"
                          placeholder="未设置"
                          value={row.years ?? ''}
                          onChange={(e) =>
                            updateSkill(row.id, {
                              years:
                                e.target.value === ''
                                  ? null
                                  : Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <label>
                        影响范围（0–10）
                        <input
                          type="number"
                          required
                          min={0}
                          max={10}
                          step="any"
                          value={row.impact}
                          onChange={(e) =>
                            updateSkill(row.id, {
                              impact: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <label>
                        图表颜色
                        <input
                          type="color"
                          value={row.fill}
                          onChange={(e) =>
                            updateSkill(row.id, { fill: e.target.value })
                          }
                        />
                      </label>
                    </div>
                  </article>
                ))}
              </>
            )}
            {tab === 'notes' && (
              <>
                <div className="panel-heading"><div><h2>工程笔记</h2><p>支持添加、排序及删除；中文留空时使用英文内容。</p></div>
                  <button type="button" onClick={() => setData({ ...data, notes: [...data.notes, { id: crypto.randomUUID(), type: '', title: '', blurb: '' }] })}>＋ 添加笔记</button>
                </div>
                <div className="admin-header-actions" role="group" aria-label="笔记编辑语言">
                  <button type="button" aria-pressed={noteLocale === 'en'} onClick={() => setNoteLocale('en')}>English</button>
                  <button type="button" aria-pressed={noteLocale === 'zh'} onClick={() => setNoteLocale('zh')}>中文</button>
                </div>
                {!data.notes.length && <p className="empty-state">还没有工程笔记，点击“添加笔记”开始。</p>}
                {data.notes.map((note, i) => (
                  <article className="editor-card" key={note.id}>
                    <div className="editor-card-heading"><h3>{i + 1} · {(noteLocale === 'zh' ? note.titleZh || note.title : note.title) || '新笔记'}</h3>{rowActions('notes', i, note.title)}</div>
                    <div className="form-grid">
                      {(['type', 'title', 'blurb'] as const).map(field => {
                        const key = noteLocale === 'zh' ? (field + 'Zh') as 'typeZh' | 'titleZh' | 'blurbZh' : field;
                        const label = { type: '分类', title: '标题', blurb: '内容' }[field];
                        const props = { value: note[key] ?? '', maxLength: field === 'blurb' ? 10000 : field === 'type' ? 100 : 200, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setData({ ...data, notes: data.notes.map(row => row.id === note.id ? { ...row, [key]: event.target.value } : row) }) };
                        const update = (next: string) => setData({ ...data, notes: data.notes.map(row => row.id === note.id ? { ...row, [key]: next } : row) });
                        return <label key={key}>{noteLocale === 'zh' ? '中文' : '英文'}{label}{field === 'blurb' ? <textarea rows={6} {...props} onPaste={(event) => applyPastedText(event, note[key] ?? '', update)} /> : <input {...props} />}</label>;
                      })}
                    </div>
                  </article>
                ))}
              </>
            )}
            {tab === 'contacts' && (
              <>
                <div className="panel-heading">
                  <div>
                    <h2>基本信息</h2>
                    <p>
                      姓名显示在页首和页脚；联系方式留空则隐藏。社交账号填写完整 HTTPS
                      链接。
                    </p>
                  </div>
                </div>
                <div className="editor-card form-grid">
                  {contactFields.map((field) => (
                    <label key={field.key}>
                      {field.label}
                      <input
                        type={field.type || 'text'}
                        required={field.key === 'name'}
                        maxLength={field.key === 'name' || field.key === 'nameZh' ? 100 : 300}
                        placeholder={field.placeholder}
                        value={data.contacts[field.key] ?? (field.key === 'name' ? 'Qiuping Long' : '')}
                        onChange={(e) =>
                          setData({
                            ...data,
                            contacts: {
                              ...data.contacts,
                              [field.key]: e.target.value,
                            },
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              </>
            )}
            {tab === 'contacts' && <div>
              <div className="panel-heading"><div><h2>工作语言</h2><p>填写能用于工作的语言及熟练程度，中文字段可选。保存后显示在姓名下方。</p></div><button type="button" disabled={(data.contacts.languages?.length ?? 0) >= 20} onClick={() => setData({ ...data, contacts: { ...data.contacts, languages: [...(data.contacts.languages ?? []), { id: crypto.randomUUID(), name: '' }] } })}>＋ 添加语言</button></div>
              {(data.contacts.languages ?? []).map((language, index) => <article className="editor-card" key={language.id}>
                <div className="editor-card-heading"><h3>{index + 1} · {language.name || '新语言'}</h3><button type="button" className="danger" onClick={() => setData({ ...data, contacts: { ...data.contacts, languages: data.contacts.languages?.filter(row => row.id !== language.id) } })}>删除</button></div>
                <div className="form-grid">{([['name', '语言 / Language', 'English'], ['nameZh', '中文名称（可选）', '英语'], ['proficiency', '熟练程度（可选）', 'Professional working proficiency'], ['proficiencyZh', '中文熟练程度（可选）', '可作为工作语言']] as const).map(([key, label, placeholder]) => <label key={key}>{label}<input required={key === 'name'} maxLength={100} placeholder={placeholder} value={language[key] ?? ''} onChange={e => setData({ ...data, contacts: { ...data.contacts, languages: data.contacts.languages?.map(row => row.id === language.id ? { ...row, [key]: e.target.value } : row) } })} /></label>)}</div>
              </article>)}
            </div>}
            {tab === 'contacts' && <ContactCodes />}
            {tab === 'account' && (
              <>
                <h2>账号安全</h2>
                <p>在下方更新密码，更新后所有登录会话都会失效。</p>
              </>
            )}
          </section>
          {tab !== 'account' && (
            <div className="save-bar">
              <span>{dirty ? '有尚未保存的修改' : '所有修改已保存'}</span>
              <div>
                <button
                  type="button"
                  disabled={!dirty}
                  onClick={() => {
                    setData(JSON.parse(baseline));
                    setError('');
                    setMessage('已撤销未保存的修改');
                  }}
                >
                  撤销修改
                </button>
                <button className="primary" type="submit" disabled={!dirty}>
                  {busy ? '保存中…' : '保存修改'}
                </button>
              </div>
            </div>
          )}
        </fieldset>
      </form>
      {tab === 'account' && (
        <form
          className="password-form editor-card"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            if (form.get('next') !== form.get('confirm')) {
              setError('两次新密码不一致');
              return;
            }
            void action(async () => {
              await request('/api/admin/password', 'POST', {
                current: form.get('current'),
                next: form.get('next'),
              });
              setData(null);
              setBaseline('null');
              setMessage('密码已更新，请使用新密码登录。');
            });
          }}
        >
          <fieldset disabled={busy || dirty}>
            <label>
              当前密码
              <input
                name="current"
                type="password"
                autoComplete="current-password"
                required
                maxLength={128}
              />
            </label>
            <label>
              新密码（12–128 个字符）
              <input
                name="next"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
              />
            </label>
            <label>
              确认新密码
              <input
                name="confirm"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
              />
            </label>
            <button type="submit" className="primary">
              更新密码
            </button>
          </fieldset>
          {dirty && <p>请先保存或撤销简历修改，再更改密码。</p>}
        </form>
      )}
    </main>
  );
}
