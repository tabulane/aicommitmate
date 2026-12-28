import { execFile } from "node:child_process";
import * as vscode from "vscode";
import {
  buildChatRequest,
  buildPrompt,
  parseAiResponse,
  parseDiffFiles,
  templateMessage,
} from "./gitmsg";
import { LicenseManager } from "./license";

const API_KEY_SECRET = "aicommitmate.apiKey";
const LAST_MESSAGE_KEY = "aicommitmate.lastMessage";

function execGit(cwd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile("git", args, { cwd, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }, (err, stdout) => {
      if (err) reject(err);
      else resolve(stdout);
    });
  });
}

export function activate(context: vscode.ExtensionContext): void {
  const license = new LicenseManager(
    {
      get: (key) => context.secrets.get(key),
      store: (key, value) => context.secrets.store(key, value),
      delete: (key) => context.secrets.delete(key),
    },
    () => vscode.workspace.getConfiguration("aicommitmate").get<string>("gumroadProductId", ""),
    fetch,
    () => vscode.workspace.getConfiguration("aicommitmate").get<string>("allAccessProductId", "")
  );

  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBar.command = "aicommitmate.showLicenseStatus";
  context.subscriptions.push(statusBar);

  const refreshStatusBar = async (): Promise<void> => {
    statusBar.text = (await license.isPro()) ? "$(key) AiCommitMate Pro" : "$(key) AiCommitMate Free";
    statusBar.tooltip = "AiCommitMate license status";
    statusBar.show();
  };
  void refreshStatusBar();
  void license.recheckStored().then(refreshStatusBar, refreshStatusBar);

  const promptUpgrade = async (reason: string): Promise<void> => {
    const purchase = await vscode.window.showWarningMessage(reason, "Buy Pro", "Enter License Key");
    if (purchase === "Buy Pro") {
      await vscode.commands.executeCommand("aicommitmate.openPurchasePage");
    } else if (purchase === "Enter License Key") {
      await vscode.commands.executeCommand("aicommitmate.activateLicense");
    }
  };

  const stagedDiff = async (): Promise<{ cwd: string; diff: string } | undefined> => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      void vscode.window.showErrorMessage("Open a workspace folder first.");
      return undefined;
    }
    let cwd = folder.uri.fsPath;
    try {
      const top = await execGit(cwd, ["rev-parse", "--show-toplevel"]);
      cwd = top.trim() || cwd;
    } catch {
      // Fall back to the workspace folder; git commands below will report errors.
    }
    let diff = "";
    try {
      diff = await execGit(cwd, ["diff", "--cached"]);
    } catch (err) {
      void vscode.window.showErrorMessage(
        `git diff failed: ${err instanceof Error ? err.message : String(err)}`
      );
      return undefined;
    }
    if (!diff.trim()) {
      void vscode.window.showWarningMessage(
        "No staged changes found. Run `git add` first, then try again."
      );
      return undefined;
    }
    return { cwd, diff };
  };

  const present = async (subject: string, body: string): Promise<void> => {
    const full = body ? `${subject}\n\n${body}\n` : `${subject}\n`;
    await context.globalState.update(LAST_MESSAGE_KEY, full);
    const doc = await vscode.workspace.openTextDocument({ content: full, language: "plaintext" });
    await vscode.window.showTextDocument(doc, { preview: true });
    void vscode.window.showInformationMessage(
      "Generated message opened. Use \"AiCommitMate: Copy Last Generated Message\" to copy it."
    );
  };

  context.subscriptions.push(
    vscode.commands.registerCommand("aicommitmate.generateTemplate", async () => {
      const staged = await stagedDiff();
      if (!staged) return;
      const files = parseDiffFiles(staged.diff);
      const msg = templateMessage(files);
      await present(msg.subject, msg.body);
    }),
    vscode.commands.registerCommand("aicommitmate.generateAi", async () => {
      if (!(await license.isPro())) {
        await promptUpgrade("AI commit generation is a Pro feature (bring your own API key).");
        return;
      }
      const staged = await stagedDiff();
      if (!staged) return;

      const apiKey = await context.secrets.get(API_KEY_SECRET);
      if (!apiKey) {
        void vscode.window.showWarningMessage(
          "No API key saved. Run \"AiCommitMate: Set API Key\" first (your key stays in VS Code SecretStorage)."
        );
        return;
      }

      const config = vscode.workspace.getConfiguration("aicommitmate");
      const baseUrl = config.get<string>("apiBaseUrl", "https://api.openai.com/v1");
      const model = config.get<string>("model", "gpt-4o-mini");

      const confirmed = await vscode.window.showWarningMessage(
        `Send the staged diff (${staged.diff.length} characters) to ${baseUrl} using model ${model}?`,
        { modal: true },
        "Send"
      );
      if (confirmed !== "Send") return;

      const instructions = await vscode.window.showInputBox({
        title: "AiCommitMate",
        prompt: "Optional extra instructions for the commit message (Esc to skip)",
        ignoreFocusOut: true,
      });
      if (instructions === undefined) return;

      const messages = buildPrompt(staged.diff, instructions || undefined);
      const request = buildChatRequest(baseUrl, model, apiKey, messages);

      let content: string;
      try {
        const response: { choices?: { message?: { content?: string } }[] } = await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: "AiCommitMate: generating commit message...",
            cancellable: false,
          },
          async () => {
            const res = await fetch(request.url, {
              ...request.init,
              signal: AbortSignal.timeout(60_000),
            } as RequestInit);
            if (!res.ok) {
              throw new Error(`Provider returned HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
            }
            return (await res.json()) as { choices?: { message?: { content?: string } }[] };
          }
        );
        content = response.choices?.[0]?.message?.content ?? "";
      } catch (err) {
        void vscode.window.showErrorMessage(
          `AI request failed: ${err instanceof Error ? err.message : String(err)}`
        );
        return;
      }

      if (!content.trim()) {
        void vscode.window.showErrorMessage("The provider returned an empty message.");
        return;
      }
      const { subject, body } = parseAiResponse(content);
      await present(subject, body);
    }),
    vscode.commands.registerCommand("aicommitmate.setApiKey", async () => {
      const key = await vscode.window.showInputBox({
        title: "AiCommitMate",
        prompt: "Paste your OpenAI-compatible API key (stored in VS Code SecretStorage, only sent to your configured base URL)",
        password: true,
        ignoreFocusOut: true,
        validateInput: (value) => (value.trim() ? undefined : "API key is required."),
      });
      if (!key) return;
      await context.secrets.store(API_KEY_SECRET, key.trim());
      void vscode.window.showInformationMessage("API key saved to SecretStorage.");
    }),
    vscode.commands.registerCommand("aicommitmate.copyLast", async () => {
      const last = context.globalState.get<string>(LAST_MESSAGE_KEY);
      if (!last) {
        void vscode.window.showWarningMessage("No message generated yet in this session.");
        return;
      }
      await vscode.env.clipboard.writeText(last);
      void vscode.window.showInformationMessage("Copied the last generated commit message.");
    }),
    vscode.commands.registerCommand("aicommitmate.openPurchasePage", async () => {
      const url = vscode.workspace.getConfiguration("aicommitmate").get<string>("purchaseUrl", "").trim();
      if (!url) {
        void vscode.window.showWarningMessage(
          "The purchase URL is not configured yet. Set aicommitmate.purchaseUrl (see LAUNCH_CHECKLIST.md)."
        );
        return;
      }
      await vscode.env.openExternal(vscode.Uri.parse(url));
    }),
    vscode.commands.registerCommand("aicommitmate.activateLicense", async () => {
      const key = await vscode.window.showInputBox({
        title: "AiCommitMate Pro",
        prompt: "Paste the license key from your Gumroad receipt",
        password: true,
        ignoreFocusOut: true,
        validateInput: (value) => (value.trim() ? undefined : "License key is required."),
      });
      if (!key) return;
      const outcome = await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: "Verifying license on Gumroad...", cancellable: false },
        () => license.verify(key, true)
      );
      if (outcome.ok) {
        void vscode.window.showInformationMessage("AiCommitMate Pro is activated. Thank you!");
      } else {
        void vscode.window.showErrorMessage(`Activation failed: ${outcome.reason}`);
      }
      await refreshStatusBar();
    }),
    vscode.commands.registerCommand("aicommitmate.deactivateLicense", async () => {
      await license.deactivate();
      await refreshStatusBar();
      void vscode.window.showInformationMessage("License key removed from this installation.");
    }),
    vscode.commands.registerCommand("aicommitmate.showLicenseStatus", async () => {
      if (await license.isPro()) {
        const state = await license.getState();
        void vscode.window.showInformationMessage(
          `AiCommitMate Pro is active.${state ? ` Verified at ${state.verifiedAt}.` : ""}`
        );
      } else {
        await promptUpgrade("AiCommitMate is running in Free mode.");
      }
    })
  );
}

export function deactivate(): void {
  // Nothing to dispose manually; SecretStorage persists the license.
}
