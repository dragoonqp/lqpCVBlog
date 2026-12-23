import seed from './seed.json' with { type: 'json' };
import defaultNotes from './notes-seed.json' with { type: 'json' };
import { withChinese } from '../lib/resume-i18n.cjs';

export { seed, defaultNotes, withChinese };

// The additional row is absent in older databases. Never substitute an
// English list for a Chinese list which was explicitly cleared.
export function readChinese(payload) {
  if (payload == null) return {};
  const { rolesZh, projectsZh } = JSON.parse(payload);
  if (!Array.isArray(rolesZh) || !Array.isArray(projectsZh))
    throw new Error('中文经历数据不完整');
  return { rolesZh, projectsZh };
}

export function encodeChinese(data) {
  const { rolesZh, projectsZh } = withChinese(data);
  return JSON.stringify({ rolesZh, projectsZh });
}
