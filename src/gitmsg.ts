export interface ChangedFile {
  path: string;
  added: number;
  deleted: number;
  isNew: boolean;
  isDeleted: boolean;
}

/** Parse unified diff text (from `git diff --cached`) into per-file stats. */
export function parseDiffFiles(diff: string): ChangedFile[] {
  const files: ChangedFile[] = [];
  let current: ChangedFile | null = null;
  for (const line of diff.split(/\r?\n/)) {
    if (line.startsWith("diff --git ")) {
      current = { path: "", added: 0, deleted: 0, isNew: false, isDeleted: false };
      files.push(current);
      continue;
    }
    if (!current) continue;
    if (line.startsWith("+++ b/")) {
      current.path = line.slice(6).trim();
    } else if (line.startsWith("new file mode")) {
      current.isNew = true;
    } else if (line.startsWith("deleted file mode")) {
      current.isDeleted = true;
    } else if (line.startsWith("+") && !line.startsWith("+++")) {
      current.added++;
    } else if (line.startsWith("-") && !line.startsWith("---")) {
      current.deleted++;
    }
  }
  return files.filter((f) => f.path !== "");
}

function baseName(p: string): string {
  return p.split("/").pop() ?? p;
}

function scopeFromPaths(files: ChangedFile[]): string {
  const dirs = new Map<string, number>();
  for (const f of files) {
    const parts = f.path.split("/");
    if (parts.length > 1) {
      const dir = parts[parts.length - 2];
      dirs.set(dir, (dirs.get(dir) ?? 0) + 1);
    }
  }
  let best = "";
  let bestCount = 0;
  for (const [dir, count] of dirs) {
    if (count > bestCount) {
      best = dir;
      bestCount = count;
    }
  }
  return /^[a-z][a-z0-9-]*$/i.test(best) ? best.toLowerCase() : "";
}

const isDoc = (p: string) => /\.(md|rst|txt)$/i.test(p);
const isTest = (p: string) => /(^|\/)(test|tests|__tests__|spec)(\/|$)|\.(test|spec)\./i.test(p);

/**
 * Template-mode message: deterministic heuristics over the changed files.
 * Good enough as a starting point; the AI mode refines it.
 */
export function templateMessage(files: ChangedFile[]): { subject: string; body: string } {
  const scope = scopeFromPaths(files);
  const prefix = (type: string) => (scope ? `${type}(${scope}): ` : `${type}: `);

  let subject: string;
  if (files.length === 0) {
    subject = "chore: update files";
  } else if (files.every((f) => isDoc(f.path))) {
    subject = prefix("docs") + "update documentation";
  } else if (files.every((f) => isTest(f.path) || isDoc(f.path))) {
    subject = prefix("test") + "update tests";
  } else {
    const firstNew = files.find((f) => f.isNew);
    const firstDeleted = files.find((f) => f.isDeleted);
    if (firstNew && files.length === 1) {
      subject = prefix("feat") + `add ${baseName(firstNew.path)}`;
    } else if (firstDeleted && !firstNew && files.length === 1) {
      subject = prefix("refactor") + `remove ${baseName(firstDeleted.path)}`;
    } else if (firstNew) {
      subject = prefix("feat") + `add ${baseName(firstNew.path)}`;
    } else {
      subject = prefix("chore") + `update ${baseName(files[0].path)}`;
    }
  }

  const bodyLines = files.slice(0, 10).map((f) => {
    const tag = f.isNew ? "A" : f.isDeleted ? "D" : "M";
    return `- ${tag} ${f.path} (+${f.added}/-${f.deleted})`;
  });
  if (files.length > 10) bodyLines.push(`- …and ${files.length - 10} more file(s)`);
  return { subject, body: bodyLines.join("\n") };
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

const MAX_DIFF_CHARS = 12_000;

export function buildPrompt(diff: string, instructions?: string): ChatMessage[] {
  const truncated = diff.length > MAX_DIFF_CHARS;
  const diffText = truncated ? diff.slice(0, MAX_DIFF_CHARS) + "\n... (diff truncated)" : diff;
  const system = [
    "You write git commit messages in Conventional Commits format.",
    "Reply with ONLY the commit message: a subject line of at most 72 characters",
    "in the form type(optional-scope): description, optionally followed by a blank",
    "line and a short body. No code fences, no commentary, no quotes.",
  ].join(" ");
  const userParts = [`Here is the staged diff:\n\n${diffText}`];
  if (instructions?.trim()) userParts.push(`Additional instructions: ${instructions.trim()}`);
  return [
    { role: "system", content: system },
    { role: "user", content: userParts.join("\n\n") },
  ];
}

export function buildChatRequest(
  baseUrl: string,
  model: string,
  apiKey: string,
  messages: ChatMessage[]
): { url: string; init: { method: string; headers: Record<string, string>; body: string } } {
  const base = baseUrl.replace(/\/+$/, "");
  return {
    url: `${base}/chat/completions`,
    init: {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, temperature: 0.2 }),
    },
  };
}

export function parseAiResponse(content: string): { subject: string; body: string } {
  const cleaned = content
    .replace(/^```[a-z]*\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();
  const lines = cleaned.split(/\r?\n/);
  const subject = (lines[0] ?? "").trim().slice(0, 120);
  const body = lines.slice(1).join("\n").trim();
  return { subject, body };
}
