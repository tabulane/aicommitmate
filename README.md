# AiCommitMate — BYOK Commit Message Generator for VS Code

Generate Conventional Commits messages from your staged diff, right in VS Code.

## Modes

- **Template (Free)** — deterministic heuristics from the changed files:
  `feat: add export.ts`, `docs: update documentation`, and so on, with a file list body
- **AI (Pro, BYOK)** — send the staged diff to *your own* OpenAI-compatible
  endpoint with *your own* API key and get a proper Conventional Commits message.
  You always confirm before anything is sent.

## Free vs Pro

| Feature | Free | Pro |
|---|:---:|:---:|
| Template message from staged diff | ✓ | ✓ |
| AI message with your API key | — | ✓ |
| Custom models / OpenAI-compatible endpoints | — | ✓ |

Pro is a one-time purchase licence sold through Gumroad:
<https://tabulane.gumroad.com/l/aicommitmate-pro>. Buy the licence there,
then run **AiCommitMate: Activate License Key** and paste the key from your receipt.
You also bring your own LLM API key (usage is billed by your provider to you).
The Marketplace listing itself never asks for your legal name or address.

## Commands

- `AiCommitMate: Generate Commit Message (Template)`
- `AiCommitMate: Generate with AI (Pro, BYOK)`
- `AiCommitMate: Set API Key`
- `AiCommitMate: Copy Last Generated Message`
- `AiCommitMate: Activate License Key`
- `AiCommitMate: Show License Status`

Settings: `aicommitmate.apiBaseUrl` (default `https://api.openai.com/v1`)
and `aicommitmate.model` (default `gpt-4o-mini`) — any OpenAI-compatible
endpoint works (local servers, OpenRouter, Azure OpenAI gateways, …).

## Privacy

- Template mode is fully local.
- AI mode sends **only the staged diff you confirm** to the provider **you**
  configured, using **your** API key. Nothing goes to Tabulane's servers
  (there are none).
- Your API key and the Gumroad license key live in VS Code **SecretStorage**.
- Gumroad is the merchant of record; buyers see only the store/profile name
  and a support email.

## License & Terms

The source code in this repository is MIT licensed (see `LICENSE`).

Pro features are commercial software licensed to the purchaser through Gumroad:
one license key per purchaser (or per seat, where seat purchase is enabled),
for use on your own machines. Redistributing the packaged extension (.vsix),
sharing or reselling license keys, and removing copyright notices are not
permitted. Gumroad can revoke keys for purchases that are refunded or charged back.

## More from Tabulane

- [DataConvert](https://marketplace.visualstudio.com/items?itemName=tabulane.dataconvert) — Convert JSON, CSV, TSV and YAML locally.
- [MdTable](https://marketplace.visualstudio.com/items?itemName=tabulane.mdtable) — Format and convert Markdown tables.
- [EnvManager](https://marketplace.visualstudio.com/items?itemName=tabulane.envmanager-pro) — Mask and validate .env files.
- [RegexLab](https://marketplace.visualstudio.com/items?itemName=tabulane.regexlab) — Test regex, highlight matches and generate code.
- [CronExplain](https://marketplace.visualstudio.com/items?itemName=tabulane.cronexplain) — Explain cron expressions and preview next runs.
- [PortDeck](https://marketplace.visualstudio.com/items?itemName=tabulane.portdeck) — See listening ports and free busy ports.
- [DriftGuard](https://marketplace.visualstudio.com/items?itemName=tabulane.driftguard) — Scan for leaked secrets and .env drift.
- [ReleaseNote](https://marketplace.visualstudio.com/items?itemName=tabulane.releasenote) — Generate release notes from git history.
- [ApiDeck](https://marketplace.visualstudio.com/items?itemName=tabulane.apideck-runner) — Run .http requests and inspect API responses.
- [LogLens](https://marketplace.visualstudio.com/items?itemName=tabulane.loglens-plus) — Filter, summarize and export log files.
- [TeamConfigSync](https://marketplace.visualstudio.com/items?itemName=tabulane.teamconfigsync) — Share and compare VS Code settings with your team.
- [UpdateRadar](https://marketplace.visualstudio.com/items?itemName=tabulane.updateradar) — Check npm dependencies against the registry.

All run locally, with optional Pro licenses via Gumroad.
