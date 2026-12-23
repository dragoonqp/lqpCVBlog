import type { MsDocBlock } from '@file-viewer/doc';

const maxBytes = 10 * 1024 * 1024;
const maxText = 300_000;
const signatures = {
  pdf: [0x25, 0x50, 0x44, 0x46, 0x2d],
  doc: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1],
  docx: [0x50, 0x4b, 3, 4],
};

class ImportError extends Error {}

async function readPdf(bytes: Uint8Array) {
  const pdf = await import('pdfjs-dist');
  const worker = new Worker(
    new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url),
    { type: 'module' },
  );
  const pdfWorker = pdf.PDFWorker.create({ port: worker });
  const task = pdf.getDocument({
    data: bytes,
    worker: pdfWorker,
    useSystemFonts: false,
    cMapUrl: '/_next/static/pdfjs/cmaps/',
    standardFontDataUrl: '/_next/static/pdfjs/standard_fonts/',
  });
  let text = '';
  try {
    const document = await task.promise;
    if (document.numPages > 50)
      throw new ImportError('请将简历精简到 50 页以内。');
    for (let i = 1; i <= document.numPages; i++) {
      const page = await document.getPage(i);
      const { items } = await page.getTextContent();
      let right = 0;
      let y = 0;
      for (const item of items) {
        if (!('str' in item)) continue;
        const [, , , , left, top] = item.transform;
        if (right && Math.abs(top - y) > Math.max(3, item.height * 0.6))
          text += '\n';
        else if (right && left - right > item.height * 1.2) text += '\t';
        else if (right && left - right > item.height * 0.2) text += ' ';
        text += item.str;
        if (item.hasEOL) text += '\n';
        right = item.hasEOL ? 0 : left + item.width;
        y = top;
      }
      text += '\n';
      page.cleanup();
      if (text.length > maxText) break;
    }
  } finally {
    try {
      await task.destroy();
    } finally {
      pdfWorker.destroy();
      worker.terminate();
    }
  }
  return text;
}

function docText(blocks: MsDocBlock[]): string {
  return blocks
    .map((block) => {
      if (block.type === 'paragraph') return block.text;
      if (block.type === 'table')
        return block.rows
          .map((row) =>
            row.cells
              .map((cell) => docText(cell.blocks ?? cell.paragraphs))
              .join('\t'),
          )
          .join('\n');
      return '';
    })
    .join('\n');
}

async function readDoc(bytes: Uint8Array) {
  const { parseMsDoc } = await import('@file-viewer/doc');
  const parsed = parseMsDoc(bytes, { maxPictureBytes: 1 });
  if (parsed.meta.fib.fEncrypted)
    throw new ImportError('请先解除 Word 文件的密码保护。');
  return docText(parsed.blocks);
}

async function readDocx(bytes: Uint8Array) {
  const { unzipSync, strFromU8 } = await import('fflate');
  // Only decompress the main document. Never render markup or load linked resources.
  let remaining = maxBytes;
  const files = unzipSync(bytes, {
    filter(entry) {
      if (entry.name !== 'word/document.xml') return false;
      remaining -= entry.originalSize;
      if (remaining < 0) throw new ImportError('Word 正文过大，请精简后重试。');
      return true;
    },
  });
  const xml = strFromU8(files['word/document.xml']);
  if (/<!DOCTYPE/i.test(xml)) throw new Error();
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (
    doc.querySelector('parsererror') ||
    doc.documentElement.localName !== 'document'
  )
    throw new Error();
  const ns = doc.documentElement.namespaceURI;
  return Array.from(doc.getElementsByTagNameNS(ns, 'p'), (p) =>
    Array.from(p.getElementsByTagNameNS(ns, '*'), (node) => {
      switch (node.localName) {
        case 't':
          return node.textContent;
        case 'tab':
          return '\t';
        case 'br':
        case 'cr':
          return '\n';
        default:
          return '';
      }
    }).join(''),
  ).join('\n');
}

export async function readResumeFile(file: File) {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext !== 'pdf' && ext !== 'doc' && ext !== 'docx')
    throw new ImportError('请选择 PDF、DOC 或 DOCX 简历。');
  if (!file.size || file.size > maxBytes)
    throw new ImportError('文件为空或超过 10 MB，请重新选择。');
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!signatures[ext].every((value, i) => bytes[i] === value))
      throw new Error();
    const text = (
      await { pdf: readPdf, doc: readDoc, docx: readDocx }[ext](bytes)
    ).trim();
    if (!text)
      throw new ImportError('未提取到文字。扫描件请先做文字识别，再导入。');
    if (text.length > maxText)
      throw new ImportError('正文过长，请精简后重试。');
    return text;
  } catch (error) {
    if (error instanceof ImportError) throw error;
    throw new ImportError(
      '无法读取简历。请检查格式、移除密码保护，或重新导出后再试。',
    );
  }
}
