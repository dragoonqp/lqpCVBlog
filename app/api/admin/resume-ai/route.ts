import { NextRequest } from 'next/server';
import { failure, json, readBody, requireAdmin } from '@/lib/admin-http';
import { validateLines } from '@/lib/resume-ai.mjs';
import { validatePairInput } from '@/lib/resume-pairs.mjs';
import { classifyResume, matchResume } from '@/server/resume-classifier';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 60;

let analyzing = false;
export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const body = await readBody(request);
    try {
      if (!body || Object.keys(body).length !== 1) throw new Error();
      if (Object.hasOwn(body, 'compare')) validatePairInput(body.compare);
      else validateLines(body.lines);
    } catch {
      return json(
        { error: '经历片段格式无效或超出限制，请改用本地解析。' },
        400,
      );
    }
    const key = process.env.DEEPSEEK_API_KEY?.trim();
    if (!key)
      return json(
        {
          error: body.compare
            ? '服务器未配置 DEEPSEEK_API_KEY，可直接核对并保存草稿。'
            : '服务器未配置 DEEPSEEK_API_KEY，请改用本地解析。',
        },
        503,
      );
    if (analyzing)
      return json({ error: '正在分析另一份简历，请稍后重试。' }, 429);
    analyzing = true;
    try {
      return json(
        body.compare
          ? await matchResume(body.compare, key)
          : await classifyResume(body.lines, key),
      );
    } catch {
      return json(
        {
          error: body.compare
            ? '配对失败或结果无效，经历未改动。'
            : 'DeepSeek 服务不可用或分类未通过校验，请重试或改用本地解析。',
        },
        502,
      );
    } finally {
      analyzing = false;
    }
  } catch (error) {
    return failure(error);
  }
}
