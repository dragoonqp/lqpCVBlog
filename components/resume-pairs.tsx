'use client';

import { useState } from 'react';
import type { ResumeData } from '@/lib/resume-types';
import {
  preparePairs,
  validatePairInput,
  checkPairs,
  type PairInput,
  type Pair,
} from '@/lib/resume-pairs.mjs';

type Props = {
  data: ResumeData;
  disabled: boolean;
  run: (op: () => Promise<void>) => Promise<void>;
};

type Review = {
  source: ResumeData;
  rows: PairInput;
  pairs?: Pair[];
  error?: string;
};

export default function ResumePairs({ data, disabled, run }: Props) {
  const [review, setReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(false);
  const current = review?.source === data ? review : null;

  function preview() {
    const rows = preparePairs(data);
    const comparable = rows.en.some((a) =>
      rows.zh.some((b) => a.kind === b.kind),
    );
    if (!comparable) {
      setReview({ source: data, rows, pairs: [] });
      return;
    }
    try {
      validatePairInput(rows);
      setReview({ source: data, rows });
    } catch {
      setReview({
        source: data,
        rows,
        error: '请检查经历标题是否为空、包含联系方式或超出长度限制。',
      });
    }
  }
  function confirm(view: Review) {
    void run(async () => {
      setLoading(true);
      try {
        const response = await fetch('/api/admin/resume-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ compare: view.rows }),
          signal: AbortSignal.timeout(55000),
        });
        const result = await response.json();
        if (!response.ok) {
          setReview({ ...view, error: result.error || '服务暂时不可用。' });
          return;
        }
        setReview({ ...view, pairs: checkPairs(view.rows, result) });
      } catch {
        setReview({ ...view, error: '配对超时或结果无效，经历未改动。' });
      } finally {
        setLoading(false);
      }
    });
  }

  if (!current)
    return (
      <div className="pair-tools">
        <button type="button" disabled={disabled} onClick={preview}>
          核对中英文经历
        </button>
        <span>可选 AI 配对，仅供核对，不修改简历。</span>
      </div>
    );
  const { rows, pairs, error } = current;
  const unmatched = (locale: 'en' | 'zh') =>
    rows[locale].filter((_, i) => !pairs?.some((p) => p[locale] === i + 1));
  return (
    <section className="import-preview" aria-label="双语配对">
      <div className="import-row">
        <strong>
          {pairs ? '双语配对建议' : '核对将发送给 DeepSeek 的中英文经历'}
        </strong>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setReview(null)}
        >
          关闭核对
        </button>
      </div>
      {pairs ? (
        <>
          <output>
            建议配对 {pairs.length} 组，英文未匹配 {unmatched('en').length}{' '}
            条，中文未匹配 {unmatched('zh').length} 条。建议不会写入简历。
          </output>
          {pairs.length > 0 && (
            <ol>
              {pairs.map(({ en, zh }) => (
                <li key={en}>
                  <small>
                    {rows.en[en - 1].kind === 'work' ? '工作' : '项目'}
                  </small>{' '}
                  {rows.en[en - 1].label}
                  <br />↔ {rows.zh[zh - 1].label}
                </li>
              ))}
            </ol>
          )}
        </>
      ) : (
        <p>
          只发送下方编号、类别和标题信息。请检查公司、客户等敏感信息。确认后可能产生
          API 费用。
        </p>
      )}
      <div className="pair-columns">
        {(['en', 'zh'] as const).map((locale) => {
          const entries = pairs ? unmatched(locale) : rows[locale];
          return (
            <div key={locale}>
              <strong>
                {locale === 'en' ? '英文' : '中文'}
                {pairs ? '未匹配' : '版'}
              </strong>
              {entries.length ? (
                <ol>
                  {entries.map((row, i) => (
                    <li key={i}>
                      <small>{row.kind === 'work' ? '工作' : '项目'}</small>{' '}
                      {row.label || '缺少可用标题'}
                    </li>
                  ))}
                </ol>
              ) : (
                <p>无</p>
              )}
            </div>
          );
        })}
      </div>
      {error && <p role="alert">{error}</p>}
      {!pairs && !error && (
        <button
          type="button"
          className="primary"
          disabled={disabled}
          onClick={() => confirm(current)}
        >
          {loading ? '正在配对…' : '确认发送并配对'}
        </button>
      )}
    </section>
  );
}
