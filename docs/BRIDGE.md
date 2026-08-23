# Academy Desktop Bridge v1.0

The bridge is the only supported communication path between embedded Academy web content and the trusted desktop application. `window.postMessage` is the transport; this document defines the permission model above it.

## Envelope

Every message is a plain JSON object:

```json
{
  "version": "1.0",
  "id": "academy:request:01J...",
  "type": "academy.exercise.start",
  "payload": {}
}
```

The desktop validates the exact protocol version, ID, type, payload schema, sender window, and sender origin before dispatch. Invalid or replayed messages are ignored or answered with `bridge.error`.

## Messages and direction

| Type | Direction | Permission | Purpose |
| --- | --- | --- | --- |
| `academy.exercise.start` | Academy → desktop | Prompted, task-scoped | Ask the learner to create/open a workspace from bounded starter files. |
| `atlas.chat.open` | Academy → desktop | UI-only | Open the Atlas surface with optional lesson context. It does not expose model keys. |
| `ide.workspace.open` | Desktop → Academy | Event-only | Confirm which lesson workspace the desktop opened. |
| `ide.file.open` | Desktop → Academy | Event-only | Report the lesson-relative file selected for opening. |
| `atlas.chat.opened` | Desktop → Academy | Event-only | Acknowledge the Atlas UI request. |
| `bridge.error` | Desktop → Academy | Event-only | Return a safe failure code without host internals. |

Remote content cannot invoke `ide.workspace.open` or `ide.file.open`. Those names deliberately describe trusted desktop events, not remote capabilities.

## Security invariants

- The iframe is cross-origin and sandboxed. It receives no Electron preload API, Node global, filesystem handle, terminal object, or Theia service.
- The event source must be the currently rendered Academy iframe.
- The event origin must exactly equal a locally configured HTTPS allowlist entry. Lookalike subdomains and path-based allowlist values fail closed.
- A remote lesson supplies only bounded UTF-8 starter files with normalized relative paths. Absolute paths, `..`, backslashes, NUL bytes, oversized payloads, and symlink traversal are rejected.
- Every workspace creation requires an explicit learner confirmation.
- Starter files use create-only semantics. Existing learner files are preserved.
- The workspace service writes only below `GENAI_ACADEMY_WORKSPACES` or the default `~/GenAI Academy Workspaces` root.
- Authentication tokens are outside bridge payloads. Supabase service-role credentials are never valid desktop configuration.

## Example: start a lesson

```js
academyFrame.postMessage({
  version: '1.0',
  id: crypto.randomUUID(),
  type: 'academy.exercise.start',
  payload: {
    lesson: {
      lessonId: 'intro-to-rag',
      courseId: 'rag-foundations',
      title: 'Build your first retriever',
      starterFiles: [
        { path: 'src/main.py', content: 'print("ready")\n' },
        { path: 'README.md', content: '# Intro to RAG\n' }
      ],
      openFile: 'src/main.py'
    }
  }
}, 'http://localhost:3000');
```

For production, the web application must target the desktop renderer origin learned during a future handshake. Do not use `*` as the target origin.
