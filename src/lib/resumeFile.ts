// Client-side resume file reading: .txt directly, .pdf via a small
// text extractor (FlateDecode streams + Tj/TJ operators). The file
// never leaves the browser until the member runs a check, and the
// extracted text is shown for review/editing before sending.

export async function readResumeFile(file: File): Promise<string> {
  if (/\.txt$/i.test(file.name) || file.type.startsWith("text/")) {
    return (await file.text()).trim();
  }
  if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
    const text = await extractPdfText(new Uint8Array(await file.arrayBuffer()));
    if (text.replace(/\s/g, "").length < 100) {
      throw new Error(
        "Could not extract text from that PDF (it may be a scanned image). Paste your resume text instead.",
      );
    }
    return text;
  }
  throw new Error("Upload a PDF or .txt file, or paste your resume text.");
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

export async function extractPdfText(data: Uint8Array): Promise<string> {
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
