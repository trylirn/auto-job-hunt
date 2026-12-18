// Unlimited member resume checks: AI (DeepSeek) when DEEPSEEK_API_KEY is
// set as a Pages secret, otherwise a deterministic keyword/ATS heuristic
// so the feature never hard-fails. Nothing is stored: callers must not
// persist resume/JD text, and responses are sent no-store.

export const RESUME_LIMITS = { resume: 30000, jobDescription: 20000, minResume: 200, minJob: 100 };

const STOP = new Set(("the and for with you your our are will have has from this that who can all any per via etc including include includes required requirements experience years year work working team ability strong skills skill knowledge understanding using use used day days role job jobs candidate candidates responsibilities qualifications preferred plus must should would about into across within their they them then than more most other such well new help build building support ensure drive deliver lead leading collaborate closely stakeholders environment opportunity company business product products service services customers customer users user data based remote fully").split(" "));

export function stripHtml(s) {
  return String(s || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">").replace(/&#39;|&apos;/gi, "'").replace(/&quot;/gi, '"')
    .replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

const words = (s) => (String(s).toLowerCase().match(/[a-z][a-z0-9+#.-]{1,30}/g) || [])
  .map((w) => w.replace(/^[.-]+|[.-]+$/g, "")).filter((w) => w.length > 2 && !STOP.has(w));

/** Ranked keyword phrases from a JD: bigrams first, then single terms. */
export function extractKeywords(jd, limit = 24) {
  const ws = words(jd);
  const uni = new Map(), bi = new Map();
  ws.forEach((w, i) => {
    uni.set(w, (uni.get(w) || 0) + 1);
    if (i + 1 < ws.length) { const b = `${w} ${ws[i + 1]}`; bi.set(b, (bi.get(b) || 0) + 1); }
  });
  const bigrams = [...bi.entries()].filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k]) => k);
  const covered = new Set(bigrams.flatMap((b) => b.split(" ")));
  const singles = [...uni.entries()].filter(([w]) => !covered.has(w))
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, limit - bigrams.length).map(([k]) => k);
  return [...bigrams, ...singles];
}

const clampScore = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
const strList = (v, max = 12) => (Array.isArray(v) ? v : [])
  .map((x) => String(x || "").trim()).filter(Boolean).slice(0, max);

export function normalizeResult(r, source) {
  const rewrites = (Array.isArray(r?.bullet_rewrites) ? r.bullet_rewrites : [])
    .map((b) => ({ before: String(b?.before || "").trim(), after: String(b?.after || "").trim(), why: String(b?.why || "").trim() }))
    .filter((b) => b.after).slice(0, 6);
  return {
    source,
    score: clampScore(r?.score),
    verdict: String(r?.verdict || "").trim(),
    summary: String(r?.summary || "").trim(),
    matched_keywords: strList(r?.matched_keywords, 24),
    missing_keywords: strList(r?.missing_keywords, 24),
    strengths: strList(r?.strengths, 8),
    gaps: strList(r?.gaps, 8),
    fixes: strList(r?.fixes, 10),
    bullet_rewrites: rewrites,
  };
}

/** Deterministic fallback: keyword coverage + ATS hygiene checks. */
export function heuristicCheck(resume, jd) {
  const r = resume.toLowerCase();
  const keywords = extractKeywords(jd);
  const matched = keywords.filter((k) => r.includes(k));
  const missing = keywords.filter((k) => !r.includes(k));
  const coverage = keywords.length ? matched.length / keywords.length : 0;

  const bullets = resume.split(/\n/).map((l) => l.trim()).filter((l) => /^[•\-*]/.test(l) || l.length > 40);
  const quantified = bullets.filter((l) => /\d/.test(l)).length;
  const quantRatio = bullets.length ? quantified / bullets.length : 0;
  const has = (re) => re.test(resume);
  const sections = {
    experience: has(/\b(experience|employment|work history)\b/i),
    skills: has(/\b(skills|technologies|tools)\b/i),
    education: has(/\beducation\b/i),
    contact: has(/[\w.+-]+@[\w-]+\.[\w.]+/),
    summary: has(/\b(summary|profile|objective)\b/i),
  };
  const sectionScore = Object.values(sections).filter(Boolean).length / 5;
  const score = clampScore(coverage * 65 + quantRatio * 20 + sectionScore * 15);

  const strengths = [], gaps = [], fixes = [];
  if (matched.length) strengths.push(`You cover ${matched.length} of the job's key terms (${matched.slice(0, 6).join(", ")}).`);
  if (quantified >= 3) strengths.push(`You quantify your impact in ${quantified} bullets — your numbers read well to recruiters and ATS ranking.`);
  if (sections.skills) strengths.push("You have a dedicated skills section, which ATS parsers index reliably.");
  if (missing.length) gaps.push(`Your resume is missing key terms from the job description: ${missing.slice(0, 8).join(", ")}.`);
  if (quantRatio < 0.3) gaps.push("You quantify few of your results — add metrics (%, $, time saved, team size, volume) to your bullets.");
  for (const [name, ok] of Object.entries(sections))
    if (!ok) gaps.push(`Your resume has no clear ${name} section.`);
  if (missing.length) fixes.push(`Weave the missing terms (${missing.slice(0, 5).join(", ")}) into your skills section and experience bullets — only where they are truthful.`);
  fixes.push("Mirror the job title and top requirements in your summary line.");
  fixes.push("Start your bullets with strong verbs (led, built, cut, grew) and end with a measurable result.");
  if (!sections.contact) fixes.push("Add a plain-text email address near the top so parsers can extract it.");

  const weak = bullets.filter((l) => !/\d/.test(l)).slice(0, 3);
  const bullet_rewrites = weak.map((b) => ({
    before: b.replace(/^[•\-*]\s*/, ""),
    after: `${b.replace(/^[•\-*]\s*/, "").replace(/\.$/, "")} — resulting in [add metric: % improvement / $ saved / time cut].`,
    why: "Adds a measurable outcome; replace the bracket with your real number.",
  }));

  return normalizeResult({
    score,
    verdict: score >= 75 ? "Strong match" : score >= 55 ? "Decent match — targeted edits will help" : score >= 35 ? "Partial match — significant gaps" : "Weak match for this role",
    summary: `Your resume covers ${matched.length} of ${keywords.length} key terms. ${missing.length ? `Your biggest wins: add ${missing.slice(0, 4).join(", ")} where truthful for you and quantify more of your bullets.` : "Your coverage is strong; polish your bullets with metrics."}`,
    matched_keywords: matched, missing_keywords: missing,
    strengths, gaps, fixes, bullet_rewrites,
  }, "heuristic");
}

export function buildPrompt(resume, jd, jobTitle) {
  return [
    "You are an expert resume coach and ATS specialist. Compare the user's resume against the job description.",
    "Write every feedback field (verdict, summary, strengths, gaps, fixes and bullet rewrite reasons) in direct second person, speaking to the user as \"you\" and \"your\". Never use third person for the user: never say \"the candidate\", \"the applicant\", \"they\", \"them\" or \"their\" about the user. Example: \"Your background is in data and operations, so you are a weak fit for this engineering leadership role\" — not \"The candidate's resume shows...\".",
    "Be specific and honest. Never invent experience you do not have; suggest adding a keyword only where it could truthfully apply to you, and flag it as such.",
    "Return ONLY valid JSON with this shape:",
    '{"score":0-100,"verdict":"short label","summary":"2-3 sentences","matched_keywords":[],"missing_keywords":[],"strengths":[],"gaps":[],"fixes":[],"bullet_rewrites":[{"before":"original bullet","after":"rewritten bullet with metric placeholder if needed","why":"one line"}]}',
    "Score = overall fit for THIS job (keyword/skills coverage, seniority, evidence of impact).",
    jobTitle ? `Job title: ${jobTitle}` : "",
    "\n--- JOB DESCRIPTION ---\n" + jd,
    "\n--- RESUME ---\n" + resume,
  ].filter(Boolean).join("\n");
}

/** AI check via DeepSeek; throws on any failure so caller can fall back. */
export async function aiCheck(env, resume, jd, jobTitle, fetchFn = fetch) {
  const key = env.DEEPSEEK_API_KEY;
  if (!key) throw new Error("DEEPSEEK_API_KEY not set");
  const r = await fetchFn("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.DEEPSEEK_MODEL || "deepseek-chat",
      messages: [{ role: "user", content: buildPrompt(resume, jd, jobTitle) }],
      response_format: { type: "json_object" },
      temperature: 0.3,
      max_tokens: 1800,
    }),
  });
  if (!r.ok) throw new Error(`DeepSeek ${r.status}`);
  const d = await r.json();
  const content = d?.choices?.[0]?.message?.content;
  if (!content) throw new Error("DeepSeek empty response");
  return normalizeResult(JSON.parse(content), "ai");
}

export function validateInput(body) {
  const resume = stripHtml(body?.resume || "").slice(0, RESUME_LIMITS.resume);
  const jd = stripHtml(body?.job_description || "").slice(0, RESUME_LIMITS.jobDescription);
  const jobTitle = String(body?.job_title || "").trim().slice(0, 160);
  if (resume.length < RESUME_LIMITS.minResume)
    return { error: "Resume text is too short — upload a PDF or .txt CV." };
  if (jd.length < RESUME_LIMITS.minJob)
    return { error: "Job description is too short — pick a job or paste the full description." };
  return { resume, jd, jobTitle };
}
