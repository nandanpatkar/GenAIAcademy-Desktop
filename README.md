# GenAI Academy Desktop

A separate Eclipse Theia + Electron desktop IDE for GenAI Academy. This repository consumes the deployed Academy as remote web content and does not contain or modify the existing [`nandanpatkar/GenAIAcademy`](https://github.com/nandanpatkar/GenAIAcademy) web project.

This first foundation provides:

- a branded Theia/Electron desktop shell with Explorer, editor, terminal, tasks, debugging, SCM, and search;
- an Academy activity-bar contribution with a sandboxed embedded view and a reliable external-browser fallback;
- versioned Academy Desktop Bridge v1.0 contracts;
- exact-origin checks, deny-by-default message permissions, payload limits, replay protection, and learner confirmation;
- a Supabase-ready authentication abstraction with no copied secrets or production sessions;
- a safe local learning-workspace service that creates bounded starter projects and preserves learner edits;
- bridge, policy, filesystem-safety, and generated-desktop smoke checks.

## Architecture

```mermaid
flowchart LR
    A[Existing GenAI Academy\nremote React app] -->|sandboxed iframe| V[Academy view\nTheia renderer]
    A -. versioned postMessage .-> G[Bridge policy gateway]
    G -->|validated + user confirmed| W[Learning workspace proxy]
    W -->|Theia JSON-RPC| N[Local Node backend]
    N -->|bounded writes| F[Learning workspace root]
    V --> T[Theia workbench]
    T --> E[Editor / Explorer / Terminal / Git / Debug]

    A -. no access .-> N
    A -. no raw access .-> F
```

The trusted desktop and untrusted Academy page are intentionally separated. The iframe receives no Node or Electron API. It can request only two task-level capabilities: start a lesson and open Atlas. A lesson request must pass its schema and origin checks, then the learner must approve local creation. Desktop-only events such as `ide.workspace.open` and `ide.file.open` cannot be invoked by the remote page.

See [Bridge protocol](docs/BRIDGE.md) and [Security policy](SECURITY.md) for the complete boundary.

## Repository layout

```text
GenAIAcademy-Desktop/
├── applications/
│   └── electron/                 # Composed Theia Electron application
├── packages/
│   └── academy-extension/
│       └── src/
│           ├── browser/          # Academy view, commands, preferences, UI gateway
│           ├── common/           # Versioned contracts, policy, auth abstraction
│           ├── node/             # Safe local workspace implementation
│           └── test/             # Contract and workspace safety tests
├── docs/BRIDGE.md
├── scripts/verify-desktop.mjs
└── .github/workflows/ci.yml
```

## Prerequisites

- Node.js 22 LTS (the `.nvmrc` pins the recommended major)
- npm 10 or newer
- Git
- platform build tools required by Electron native modules

On Linux, Theia/Electron may additionally require system packages such as `libsecret-1-dev`. See the current [Eclipse Theia development prerequisites](https://github.com/eclipse-theia/theia/blob/master/doc/Developing.md) for your distribution.

## Setup and development

```bash
git clone https://github.com/nandanpatkar/GenAIAcademy-Desktop.git
cd GenAIAcademy-Desktop
nvm use
npm install
npm run build
npm start
```

Useful commands:

```bash
npm run build:extension  # compile the Academy extension
npm run build:app        # rebuild Electron modules and bundle the desktop app
npm run test             # run bridge, policy, and workspace tests
npm run verify           # tests + app build + generated-artifact smoke check
npm run start:debug      # start with Theia debug logging and port 9222
npm run clean
```

The initial build downloads a substantial Theia/Electron dependency graph and can take several minutes.

## Configuration

Open Theia Settings and search for `Academy`:

- `academy.url` defaults to `https://academy.genai.works`.
- `academy.allowedOrigins` defaults to the exact deployed origin. Only HTTPS origins are accepted, except `http://localhost` and `http://127.0.0.1` for development.
- `academy.embed` controls the sandboxed iframe. Turn it off if the Academy deployment sets a `frame-ancestors` or `X-Frame-Options` policy that prevents embedding; the activity view then provides an external-browser action.

Learning projects are created under `~/GenAI Academy Workspaces`. Set `GENAI_ACADEMY_WORKSPACES` to an absolute path before starting the app to use another dedicated root.

Copy `.env.example` only when working on a future native auth adapter. Do not copy credentials from the web repository. A Supabase service-role key must never ship in a desktop client.

## Workspace payload example

```json
{
  "lessonId": "intro-to-rag",
  "courseId": "rag-foundations",
  "title": "Build your first retriever",
  "starterFiles": [
    { "path": "src/main.py", "content": "print(\"ready\")\n" },
    { "path": "README.md", "content": "# Intro to RAG\n" }
  ],
  "openFile": "src/main.py",
  "metadata": { "difficulty": "beginner" }
}
```

The service caps file count and byte size, rejects path traversal and symbolic-link escapes, creates files with restrictive permissions, and never overwrites an existing learner file.

## Known foundation limitations

- The production Academy does not yet emit Bridge v1.0 messages. Its future web-side adapter belongs in the existing web repository and is deliberately not part of this first desktop change.
- Some deployments prohibit iframe embedding. External-browser mode is already present, but cross-window bridge handshaking is a later milestone.
- Atlas currently has a command/capability seam and acknowledgement, not a native chat implementation.
- The auth abstraction is ready for a public Supabase client adapter, OAuth callback handling, and OS keychain storage; this repository intentionally contains none of those credentials or flows yet.
- Installers, signing, auto-update, telemetry consent, and end-to-end GUI automation are not included in the foundation.
- VS Code extension installation is intentionally disabled in this foundation because the current Theia 1.74 plugin extraction chain has an unresolved critical archive-traversal advisory. Re-enable it only after the upstream chain is patched and the audit passes.
- Theia 1.74.1 pins Electron 42.3.0 exactly. The current audit reports high advisories in that Electron/install-time extraction chain; keep distribution internal until Theia adopts a patched compatible Electron release, then rebuild and re-audit.

## Next milestones

1. Add the small Bridge v1.0 web adapter to the existing Academy behind a feature flag.
2. Implement a nonce-based handshake so the web app can safely discover the desktop target origin.
3. Add native Supabase OAuth using public configuration and OS-backed secure token storage.
4. Open the requested starter file after workspace reload and sync lesson progress back through a minimal API.
5. Build the native Atlas chat view with explicit lesson/workspace context controls.
6. Add language runtime detection, curated VS Code extensions, and exercise test runners.
7. Package, sign, and publish macOS, Windows, and Linux installers.

## Relationship to the web project

`GenAIAcademy-Desktop` is an independent product and Git repository. The existing web repository remains deployable and maintainable on its own. Integration happens through the deployed HTTPS surface today and through the narrow, versioned bridge when its web adapter is added later.

No files, Git history, environment variables, or secrets are copied from `GenAIAcademy`.
