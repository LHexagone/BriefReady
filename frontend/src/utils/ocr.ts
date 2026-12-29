export const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'] as const;
export const MAX_OCR_PDF_PAGES = 15;
export const MIN_PDF_PAGE_TEXT_CHARS = 15;
export const MAX_CANVAS_DIMENSION = 2400;

export type FileOcrStatus = 'idle' | 'processing' | 'done' | 'error';

export interface FileOcrState {
  status: FileOcrStatus;
  progress: number;
  stageLabel?: string;
  extractedText?: string;
  usedOcr: boolean;
  pageCount?: number;
  truncatedPages?: boolean;
  error?: string;
}

export interface OcrProcessResult {
  usedOcr: boolean;
  text: string | null;
  pageCount?: number;
  truncatedPages?: boolean;
}

export interface OcrProcessOptions {
  onProgress?: (progress: number, stageLabel: string) => void;
  signal?: AbortSignal;
}

export function getFileKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

export function isImageFile(filename: string): boolean {
  const lower = filename.toLowerCase();
  return IMAGE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function isPdfFile(filename: string): boolean {
  return filename.toLowerCase().endsWith('.pdf');
}

export function buildOcrTextFile(originalFilename: string, extractedText: string): File {
  const dotIdx = originalFilename.lastIndexOf('.');
  const stem = dotIdx > 0 ? originalFilename.slice(0, dotIdx) : originalFilename;
  const outputName = `${stem}.ocr.txt`;
  return new File([extractedText], outputName, { type: 'text/plain' });
}

export function formatOcrPages(pages: Array<{ pageNumber: number; text: string }>): string {
  const nonEmpty = pages
    .map((p) => ({ pageNumber: p.pageNumber, text: p.text.trim() }))
    .filter((p) => p.text.length > 0);

  if (nonEmpty.length === 0) return '';
  if (nonEmpty.length === 1) return nonEmpty[0].text;

  return nonEmpty
    .map((p) => `--- Page ${p.pageNumber} ---\n${p.text}`)
    .join('\n\n');
}

type TesseractWorker = Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>>;

let workerPromise: Promise<TesseractWorker> | null = null;
let jobQueue: Promise<void> = Promise.resolve();
let activeProgressCb: ((progress: number, status: string) => void) | null = null;

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('OCR cancelled', 'AbortError');
  }
}

async function getOcrWorker(): Promise<TesseractWorker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      return createWorker('eng', 1, {
        logger: (message: { status?: string; progress?: number }) => {
          if (!activeProgressCb) return;
          if (message.status === 'recognizing text' && typeof message.progress === 'number') {
            activeProgressCb(Math.round(message.progress * 100), 'recognizing text');
          } else if (message.status) {
            activeProgressCb(0, message.status);
          }
        },
      });
    })().catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

export async function terminateOcrWorker(): Promise<void> {
  const pendingJob = jobQueue;
  await pendingJob.catch(() => undefined);
  const pending = workerPromise;
  workerPromise = null;
  if (pending) {
    try {
      const worker = await pending;
      await worker.terminate();
    } catch {
      // Ignore cleanup errors
    }
  }
}

function runRecognizeQueued(
  input: File | HTMLCanvasElement,
  onProgress?: (progress: number, status: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const task = jobQueue.then(async () => {
    throwIfAborted(signal);
    activeProgressCb = onProgress ?? null;
    try {
      const worker = await getOcrWorker();
      throwIfAborted(signal);
      const result = await worker.recognize(input);
      throwIfAborted(signal);
      return result.data.text ?? '';
    } finally {
      activeProgressCb = null;
    }
  });

  jobQueue = task.then(
    () => undefined,
    () => undefined,
  );
  return task;
}

async function processImageFile(
  file: File,
  options?: OcrProcessOptions,
): Promise<OcrProcessResult> {
  const { onProgress, signal } = options ?? {};
  throwIfAborted(signal);
  onProgress?.(0, 'Loading OCR...');

  const rawText = await runRecognizeQueued(
    file,
    (pct, status) => {
      if (status === 'recognizing text') {
        onProgress?.(pct, 'OCR');
      } else {
        onProgress?.(0, 'Loading OCR...');
      }
    },
    signal,
  );

  const text = rawText.trim();
  if (!text) {
    throw new Error(`No readable text found in '${file.name}'.`);
  }
  return { usedOcr: true, text };
}

async function processPdfFile(
  file: File,
  options?: OcrProcessOptions,
): Promise<OcrProcessResult> {
  const { onProgress, signal } = options ?? {};
  throwIfAborted(signal);
  onProgress?.(0, 'Checking PDF...');

  const [pdfjsLib, workerMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;

  const buffer = await file.arrayBuffer();
  throwIfAborted(signal);

  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  let pdf;
  try {
    pdf = await loadingTask.promise;
  } catch (err) {
    await loadingTask.destroy().catch(() => undefined);
    if (signal?.aborted || (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError')) {
      throw err;
    }
    if (err && typeof err === 'object' && 'name' in err && err.name === 'PasswordException') {
      throw new Error(
        `'${file.name}' is password-protected or encrypted. Please upload an unlocked PDF.`,
      );
    }
    throw new Error(`Could not read '${file.name}'. The PDF may be corrupted or malformed.`);
  }

  try {
    const totalPages = pdf.numPages;
    const pagesToInspect = Math.min(totalPages, MAX_OCR_PDF_PAGES);
    const extractedPages: Array<{ pageNumber: number; text: string }> = [];
    const pagesNeedingOcr: number[] = [];

    for (let pageNumber = 1; pageNumber <= pagesToInspect; pageNumber += 1) {
      throwIfAborted(signal);
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ('str' in item && typeof item.str === 'string' ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      extractedPages.push({ pageNumber, text: pageText });
      if (pageText.length < MIN_PDF_PAGE_TEXT_CHARS) {
        pagesNeedingOcr.push(pageNumber);
      }
    }

    // Fast path: all inspected pages already have embedded selectable text
    if (pagesNeedingOcr.length === 0) {
      return {
        usedOcr: false,
        text: null,
        pageCount: totalPages,
        truncatedPages: totalPages > MAX_OCR_PDF_PAGES,
      };
    }

    // OCR path: render and recognize only pages missing embedded text
    for (let i = 0; i < pagesNeedingOcr.length; i += 1) {
      const pageNumber = pagesNeedingOcr[i];
      throwIfAborted(signal);

      const stage = `OCR p.${i + 1}/${pagesNeedingOcr.length}`;
      const basePct = Math.round((i / pagesNeedingOcr.length) * 100);
      onProgress?.(basePct, stage);

      const page = await pdf.getPage(pageNumber);
      const vp1 = page.getViewport({ scale: 1.0 });
      const scale = Math.min(2.0, MAX_CANVAS_DIMENSION / Math.max(vp1.width, vp1.height, 1));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));

      const context = canvas.getContext('2d');
      if (!context) {
        canvas.width = 0;
        canvas.height = 0;
        throw new Error(`Could not initialize canvas to render page ${pageNumber} of '${file.name}'.`);
      }

      try {
        await page.render({ canvas, canvasContext: context, viewport }).promise;
        throwIfAborted(signal);

        const ocrText = await runRecognizeQueued(
          canvas,
          (pagePct) => {
            const overall = Math.round(((i + pagePct / 100) / pagesNeedingOcr.length) * 100);
            onProgress?.(overall, stage);
          },
          signal,
        );

        const target = extractedPages.find((p) => p.pageNumber === pageNumber);
        if (target && ocrText.trim()) {
          target.text = ocrText.trim();
        }
      } finally {
        canvas.width = 0;
        canvas.height = 0;
        page.cleanup?.();
      }
    }

    const combined = formatOcrPages(extractedPages);
    if (!combined) {
      throw new Error(`No readable text found in '${file.name}'.`);
    }

    return {
      usedOcr: true,
      text: combined,
      pageCount: totalPages,
      truncatedPages: totalPages > MAX_OCR_PDF_PAGES,
    };
  } finally {
    await loadingTask.destroy();
  }
}

export async function processFileForOcr(
  file: File,
  options?: OcrProcessOptions,
): Promise<OcrProcessResult> {
  if (isImageFile(file.name)) {
    return processImageFile(file, options);
  }
  if (isPdfFile(file.name)) {
    return processPdfFile(file, options);
  }
  return { usedOcr: false, text: null };
}
