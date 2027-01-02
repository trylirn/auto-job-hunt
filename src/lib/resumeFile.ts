// Client-side resume file reading: .txt directly, .pdf via pdf.js
// (lazy-loaded on upload only). pdf.js is required for real-world
// CVs: Google Docs / Word PDFs encode text as CID hex glyphs
// (<00AD> Tj) mapped through ToUnicode CMaps, which a naive
// Tj-string extractor reads as empty — that caused
// "Resume text is too short" on valid PDFs. The legacy extractor
// remains as a fallback. The file never leaves the browser until
// the member runs a check.

export const MAX_RESUME_FILE_BYTES = 5 * 1024 * 1024;

export async function readResumeFile(file: File): Promise<string> {
  if (file.size > MAX_RESUME_FILE_BYTES) {
    throw new Error("That file is over 5 MB. Upload a smaller PDF or .txt CV.");
  }
  if (/\.txt$/i.test(file.name) || file.type.startsWith("text/")) {
    return (await file.text()).trim();
  }
  if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
    const text = await extractPdfText(new Uint8Array(await file.arrayBuffer()));
    if (text.replace(/\s/g, "").length < 200) {
      throw new Error(
        "Could not extract text from that PDF (it may be a scanned image). Please upload a text-based PDF or .txt CV.",
      );
    }
    return text;
  }
  throw new Error("Upload a PDF or .txt CV.");
}

function unescapePdf(s: string): string {
  return s
    .replace(/\\n/g, "\n").replace(/\\r/g, "\n").replace(/\\t/g, " ")
    .replace(/\\([()\\])/g, "$1")
    .replace(/\\(\d{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function textFromContentStream(content: string): string {
  const out: string[] = [];
  // (text) Tj  and  [(a) 10 (b)] TJ  and  (text) ' / "
  const re = /\((?:\\.|[^\\()])*\)\s*(?:Tj|'|")|\[(?:[^\]]|\](?!\s*TJ))*\]\s*TJ|\bT\*|\bTd\b|\bTD\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content))) {
    const tok = m[0];
    if (/^(T\*|Td|TD)$/.test(tok)) { out.push("\n"); continue; }
    const parts = [...tok.matchAll(/\((?:\\.|[^\\()])*\)/g)].map((p) =>
      unescapePdf(p[0].slice(1, -1)),
    );
    if (parts.length) out.push(parts.join(""), " ");
  }
  return out.join("");
}

async function inflate(bytes: Uint8Array): Promise<string | null> {
  for (const format of ["deflate", "deflate-raw"] as const) {
    try {
      const stream = new Blob([bytes as BlobPart]).stream()
        .pipeThrough(new DecompressionStream(format));
      return await new Response(stream).text();
    } catch { /* try next */ }
  }
  return null;
}

async function extractPdfTextPdfJs(data: Uint8Array): Promise<string> {
  const [pdfjs, workerModule] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker"),
  ]);
  let doc;
  try {
    // Vite ?worker + workerPort is the reliable browser route; a
    // bare ?url .mjs workerSrc can fail to start in production,
    // silently dropping extraction to the legacy fallback.
    pdfjs.GlobalWorkerOptions.workerPort = new workerModule.default();
    doc = await pdfjs.getDocument({ data: data.slice() }).promise;
  } catch {
    pdfjs.GlobalWorkerOptions.workerPort = null;
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
    doc = await pdfjs.getDocument({ data: data.slice() }).promise;
  }
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    pages.push(
      tc.items
        .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : ""))
        .join(""),
    );
  }
  await doc.destroy();
  return pages.join("\n")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractPdfText(data: Uint8Array): Promise<string> {
  let best = "";
  try {
    best = await extractPdfTextPdfJs(data);
  } catch { /* fall through to legacy extractor */ }
  if (best.replace(/\s/g, "").length < 200) {
    const legacy = await extractPdfTextLegacy(data);
    if (legacy.length > best.length) best = legacy;
  }
  return best;
}

async function extractPdfTextLegacy(data: Uint8Array): Promise<string> {
  const latin = new TextDecoder("latin1").decode(data);
  const chunks: string[] = [];
  const streamRe = /stream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = streamRe.exec(latin))) {
    const start = m.index + m[0].length;
    const end = latin.indexOf("endstream", start);
    if (end < 0) break;
    const raw = data.slice(start, end);
    const dict = latin.slice(Math.max(0, m.index - 500), m.index);
    let content: string | null = null;
    if (/FlateDecode/.test(dict)) content = await inflate(raw);
    if (!content) content = new TextDecoder("latin1").decode(raw);
    if (/\b(Tj|TJ)\b/.test(content)) chunks.push(textFromContentStream(content));
    streamRe.lastIndex = end + 9;
  }
  return chunks.join("\n")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
