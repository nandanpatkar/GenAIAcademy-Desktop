# Security policy

## Trust boundary

The Eclipse Theia frontend and local Node backend are trusted desktop code. The Academy iframe is remote, untrusted content even when it is served from an official Academy domain.

Report security issues privately to the repository owner rather than opening a public issue. Do not include production credentials or learner data in a report.

## Credential rules

- Commit no `.env`, access token, refresh token, private API key, Supabase service-role key, or learner session.
- A future Supabase implementation may use the public project URL and anonymous key. It must rely on Row Level Security and OS-backed secure session storage.
- Remote Academy messages must never contain reusable credentials.
- Native OAuth callbacks and token storage are a later milestone and must receive a dedicated threat-model review.

## Desktop rules

- Keep Electron context isolation and Theia's main/renderer separation intact.
- Do not add a preload bridge to the Academy iframe.
- Add new bridge operations deny-by-default, with a payload validator, exact origin checks, a documented permission, and tests.
- Do not broaden the learning workspace root or accept caller-provided absolute paths.
