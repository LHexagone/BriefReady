import { describe, expect, it } from 'vitest';
import {
  buildOcrTextFile,
  formatOcrPages,
  getFileKey,
  isImageFile,
  isPdfFile,
  processFileForOcr,
} from '../ocr';

describe('ocr helpers', () => {
  it('detects supported image and pdf filenames case-insensitively', () => {
    expect(isImageFile('screenshot.png')).toBe(true);
    expect(isImageFile('PHOTO.JPG')).toBe(true);
    expect(isImageFile('scan.jpeg')).toBe(true);
    expect(isImageFile('chat.WebP')).toBe(true);
    expect(isImageFile('brief.pdf')).toBe(false);
    expect(isImageFile('notes.txt')).toBe(false);

    expect(isPdfFile('brief.pdf')).toBe(true);
    expect(isPdfFile('SCAN.PDF')).toBe(true);
    expect(isPdfFile('photo.png')).toBe(false);
  });

  it('builds stable file keys from name, size, and lastModified', () => {
    const file = new File(['hello'], 'test.png', { type: 'image/png', lastModified: 123456 });
    expect(getFileKey(file)).toBe('test.png:5:123456');
  });

  it('creates synthetic .ocr.txt File objects with text/plain MIME type', async () => {
    const ocrFile = buildOcrTextFile('whatsapp-export.PNG', 'Client: Need a 3-page site');
    expect(ocrFile.name).toBe('whatsapp-export.ocr.txt');
    expect(ocrFile.type).toBe('text/plain');
    expect(await ocrFile.text()).toBe('Client: Need a 3-page site');

    const noExt = buildOcrTextFile('screenshot', 'Hello world');
    expect(noExt.name).toBe('screenshot.ocr.txt');
  });

  it('formats single and multi-page OCR results cleanly', () => {
    expect(formatOcrPages([])).toBe('');
    expect(
      formatOcrPages([
        { pageNumber: 1, text: '   ' },
        { pageNumber: 2, text: 'Only page with text' },
      ]),
    ).toBe('Only page with text');

    expect(
      formatOcrPages([
        { pageNumber: 1, text: 'First page text' },
        { pageNumber: 2, text: '' },
        { pageNumber: 3, text: 'Third page text' },
      ]),
    ).toBe('--- Page 1 ---\nFirst page text\n\n--- Page 3 ---\nThird page text');
  });

  it('passes through .txt and .docx files without running OCR', async () => {
    const txt = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    const docx = new File(['world'], 'brief.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    expect(await processFileForOcr(txt)).toEqual({ usedOcr: false, text: null });
    expect(await processFileForOcr(docx)).toEqual({ usedOcr: false, text: null });
  });
});
