import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  buildChatRequest,
  buildPrompt,
  parseAiResponse,
  parseDiffFiles,
  templateMessage,
} from "../gitmsg";

const DIFF = [
  "diff --git a/src/export.ts b/src/export.ts",
  "new file mode 100644",
  "index 0000000..1111111",
  "--- /dev/null",
  "+++ b/src/export.ts",
  "@@ -0,0 +1,3 @@",
  "+export const x = 1;",
  "+export const y = 2;",
  "diff --git a/README.md b/README.md",
  "index 2222222..3333333 100644",
  "--- a/README.md",
  "+++ b/README.md",
  "@@ -1 +1 @@",
  "-old title",
  "+new title",
].join("\n");

test("parses per-file diff stats with new-file detection", () => {
  const files = parseDiffFiles(DIFF);
  assert.equal(files.length, 2);
  assert.equal(files[0].path, "src/export.ts");
  assert.equal(files[0].isNew, true);
  assert.equal(files[0].added, 2);
  assert.equal(files[1].isDeleted, false);
  assert.equal(files[1].deleted, 1);
});

test("template message picks feat for a single new file", () => {
  const msg = templateMessage(parseDiffFiles(DIFF));
  assert.match(msg.subject, /^feat\(src\): add export\.ts$/);
  assert.match(msg.body, /A src\/export\.ts \(\+2\/-0\)/);
});

test("template message handles docs-only and deletions", () => {
  const docs = templateMessage([
    { path: "guide.md", added: 5, deleted: 1, isNew: false, isDeleted: false },
  ]);
  assert.match(docs.subject, /^docs: update documentation$/);
  const del = templateMessage([
    { path: "src/old.ts", added: 0, deleted: 40, isNew: false, isDeleted: true },
  ]);
  assert.match(del.subject, /^refactor\(src\): remove old\.ts$/);
});

test("prompt truncates very long diffs and includes instructions", () => {
  const messages = buildPrompt("x".repeat(50_000), "use imperative mood");
  assert.ok(messages[1].content.includes("(diff truncated)"));
  assert.ok(messages[1].content.includes("Additional instructions: use imperative mood"));
  assert.ok(messages[0].content.includes("Conventional Commits"));
});

test("chat request targets the completions endpoint with bearer auth", () => {
  const req = buildChatRequest("https://api.openai.com/v1/", "gpt-4o-mini", "sk-test", [
    { role: "user", content: "hi" },
  ]);
  assert.equal(req.url, "https://api.openai.com/v1/chat/completions");
  assert.equal(req.init.headers.Authorization, "Bearer sk-test");
  const body = JSON.parse(req.init.body) as { model: string; messages: unknown[] };
  assert.equal(body.model, "gpt-4o-mini");
  assert.equal(body.messages.length, 1);
});

test("parses AI responses, stripping code fences", () => {
  const parsed = parseAiResponse("```\nfeat: add export helper\n\nBody line.\n```");
  assert.equal(parsed.subject, "feat: add export helper");
  assert.equal(parsed.body, "Body line.");
});
