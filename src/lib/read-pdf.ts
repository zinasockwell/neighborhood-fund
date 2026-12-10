// Runs in the browser only. Reads each page of a PDF; when a page is a picture,
// recognizes the words from the image. The PDF itself never leaves the computer.
import { needsOcr, type DealPage } from "@/lib/deal-pages";

type Ocr = import("tesseract.js").Worker;

export function createPdfReader() {
  let ocr: Promise<Ocr> | undefined;

  return {
    async read(file: File, onPage: (page: number, total: number) => void): Promise<DealPage[]> {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

      const loading = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
      try {
        const doc = await loading.promise;
        const pages: DealPage[] = [];
        for (let n = 1; n <= doc.numPages; n++) {
          onPage(n, doc.numPages);
          const page = await doc.getPage(n);
          const content = await page.getTextContent();
          const text = content.items.map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join("");

          if (!needsOcr(text)) {
            pages.push({ text, method: "text", confidence: null });
            continue;
          }

          // Draw the page large enough for small print to be legible.
          const viewport = page.getViewport({ scale: 1800 / page.getViewport({ scale: 1 }).width });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvas, viewport }).promise;

          ocr ??= import("tesseract.js").then((t) => t.createWorker("eng"));
          const { data } = await (await ocr).recognize(canvas);
          pages.push({ text: data.text, method: "ocr", confidence: data.confidence });
        }
        return pages;
      } finally {
        await loading.destroy();
      }
    },
    async close() {
      await (await ocr)?.terminate();
      ocr = undefined;
    },
  };
}
