'use client';

import { useRef, useState } from 'react';
import { FileUp, Sparkles } from 'lucide-react';
import type { ResumeData } from '@/lib/resume-types';
import ResumePairs from './resume-pairs';
import {
  importResume,
  detectLocale,
  type Locale,
} from '@/lib/resume-import.mjs';

import {
  prepareResumeLines,
  importClassifiedResume,
  type Fragment,
} from '@/lib/resume-ai.mjs';

type Props = {
  activeLocale: Locale;
  data: ResumeData;
  disabled: boolean;
  run: (operation: () => Promise<void>) => Promise<void>;
  onChange: (data: ResumeData, locale?: Locale) => void;
};

export default function ResumeImport({
  activeLocale,
  data,
  disabled,
  run,
  onChange,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const useAI = useRef(false);
  const [target, setTarget] = useState<Locale | 'auto'>('auto');
  const selected = target === 'auto' ? undefined : target;
  const [preview, setPreview] = useState<{
    text: string;
    lines: Fragment[];
  } | null>(null);
  const [warning, setWarning] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState<
    | (ReturnType<typeof importResume> & {
        before: ResumeData;
        beforeLocale: Locale;
      })
    | null
  >(null);

  function apply(result: ReturnType<typeof importResume>) {
    if (result.issues.length) {
      throw new Error('未替换，草稿保持不变。' + result.issues.join(' '));
    }
    setResult((previous) => {
      const unchanged =
        result.draft === data &&
        previous?.draft === data &&
        previous.locale === result.locale;
      return {
        ...result,
        before: unchanged ? previous.before : data,
        beforeLocale: unchanged ? previous.beforeLocale : activeLocale,
      };
    });
    setPreview(null);
    setTarget('auto');
    onChange(result.draft, result.locale ?? undefined);
  }

  function read(file: File) {
    void run(async () => {
      setReading(true);
      setPreview(null);
      setWarning('');
      try {
        const { readResumeFile } = await import('@/lib/resume-file');
        const text = await readResumeFile(file);
        if (!useAI.current) return apply(importResume(data, text, selected));
        try {
          setPreview({ text, lines: prepareResumeLines(text) });
        } catch {
          setWarning(
            '未找到可发送的经历片段或内容超限，请检查栏目标题或改用本地解析。',
          );
          setPreview({ text, lines: [] });
        }
      } finally {
        setReading(false);
      }
    });
  }

  function analyze() {
    if (!preview?.lines.length) return;
    void run(async () => {
      setAnalyzing(true);
      setWarning('');
      try {
        const response = await fetch('/api/admin/resume-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lines: preview.lines }),
          signal: AbortSignal.timeout(55000),
        });
        const payload = await response.json();
        if (!response.ok) {
          setWarning(payload.error || 'AI 分析失败，请重试或改用本地解析。');
          return;
        }
        apply(importClassifiedResume(data, preview.text, payload, selected));
      } catch {
        setWarning('DeepSeek 分析超时或结果不完整，请重试或改用本地解析。');
      } finally {
        setAnalyzing(false);
      }
    });
  }

  const rolesKey = result?.locale === 'zh' ? 'rolesZh' : 'roles';
  const projectsKey = result?.locale === 'zh' ? 'projectsZh' : 'projects';
  const detected = preview && (selected ?? detectLocale(preview.text));
  return (
    <div className="resume-import">
      <div className="import-row">
        <div>
          <strong>按语言导入工作经历和项目经历</strong>
          <p>
            PDF、DOC、DOCX，最大 10
            MB。工作内项目保留在工作描述中，独立开发栏目单独导入。保存后公开。
          </p>
          <p>
            默认本地解析。英文导入不改联系方式，中文仅补空缺。技能与工作语言不变。
          </p>
        </div>
        <input
          type="file"
          hidden
          ref={input}
          aria-label="选择简历文件"
          accept=".pdf,.doc,.docx"
          disabled={disabled}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) read(file);
          }}
        />
        <div className="import-actions">
          <label className="import-target">
            导入语言
            <select
              disabled={disabled}
              value={target}
              onChange={(event) =>
                setTarget(event.target.value as Locale | 'auto')
              }
            >
              <option value="auto">自动识别</option>
              <option value="en">仅英文版</option>
              <option value="zh">仅中文版</option>
            </select>
          </label>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              useAI.current = false;
              input.current?.click();
            }}
          >
            <FileUp size={16} aria-hidden="true" />
            {reading ? '正在读取…' : '导入简历'}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              useAI.current = true;
              input.current?.click();
            }}
          >
            <Sparkles size={16} aria-hidden="true" />
            AI 辅助导入
          </button>
        </div>
      </div>
      {preview && (
        <div className="import-preview">
          <p>
            {detected
              ? '将替换' + (detected === 'zh' ? '中文' : '英文') + '版经历。'
              : '请先在上方指定导入语言。'}
          </p>
          {preview.lines.length > 0 && (
            <>
              <strong>
                核对将发送给 DeepSeek 的 {preview.lines.length} 个片段
              </strong>
              <p>
                已过滤常见联系方式。请检查是否仍有个人或客户信息。确认后将通过本站发送下列文字和字段提示，可能产生
                API 费用。原文件不会上传。
              </p>
              <ol>
                {preview.lines.map((line, i) => (
                  <li key={i}>
                    <small>
                      {line.section === 'work' ? '工作' : '项目'}
                      {line.hint && ' · ' + line.hint}
                    </small>{' '}
                    {line.text}
                  </li>
                ))}
              </ol>
            </>
          )}
          {warning && <p role="alert">{warning} 草稿保持不变。</p>}
          <div className="import-actions">
            {preview.lines.length > 0 && (
              <button
                className="primary"
                type="button"
                disabled={disabled || !detected}
                onClick={analyze}
              >
                {analyzing ? '正在分析…' : '确认发送并分析'}
              </button>
            )}
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                void run(async () => {
                  apply(importResume(data, preview.text, selected));
                })
              }
            >
              改用本地解析
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => setPreview(null)}
            >
              取消
            </button>
          </div>
        </div>
      )}
      {!preview && result && result.draft === data && (
        <div className="import-result">
          <output>
            <strong>{result.locale === 'zh' ? '中文版' : '英文版'} · </strong>
            {result.before === data ? (
              '文件内容与当前草稿一致，无需替换。'
            ) : (
              <>
                已替换草稿。工作经历 {result.before[rolesKey].length} →{' '}
                {data[rolesKey].length} 条。
                {result.projectsPreserved ? (
                  '未发现独立项目栏目，原项目经历保持不变。'
                ) : (
                  <>
                    独立项目 {result.before[projectsKey].length} →{' '}
                    {data[projectsKey].length} 条。
                  </>
                )}{' '}
                保存后会移除所替换栏目中未导入的旧记录，另一版本不变。
              </>
            )}
          </output>
          {result.before !== data && (
            <div className="import-row">
              <details open>
                <summary>本次替换明细</summary>
                <ul>
                  {data[rolesKey].map((row) => (
                    <li key={'role-' + row.id}>
                      工作 · {row.company} · {row.role} · {row.dates}
                      {row.tags.length > 0 && ' · 技术标签：' + row.tags.join('、')}
                    </li>
                  ))}
                  {!result.projectsPreserved &&
                    data[projectsKey].map((row) => (
                      <li key={'project-' + row.id}>
                        项目 · {row.name}
                        {row.dates && ' · ' + row.dates}
                        {row.technologies && ' · 技术栈：' + row.technologies}
                      </li>
                    ))}
                  {result.changes.map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>
              </details>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onChange(result.before, result.beforeLocale);
                  setResult(null);
                }}
              >
                撤销本次替换
              </button>
            </div>
          )}
        </div>
      )}
      {!preview && <ResumePairs data={data} disabled={disabled} run={run} />}
    </div>
  );
}
