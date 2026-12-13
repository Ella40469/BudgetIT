# BudgetIT

A React student budget app with allowances, expenses, savings goals, weekly summaries, analytics, and history. Google authentication identifies account owners; guest records remain local until explicitly imported. There are no simulated student/admin logins or administrator privileges.

## Project structure

```text
src/
  App.tsx               Application shell
  main.tsx              React entrypoint
  index.css             Global styles and Tailwind
  assets/               App illustrations
  components/           Shared app components
    sheets/             Form and settings sheets
    ui/                 Reusable UI primitives
  hooks/                Shared React hooks
  lib/
    analytics/          Spending summaries, coaching, affordability
    budget/             Budget calculations, validation, actions, history, sessions
    services/           Authentication, Firebase, cloud and device storage
    *.ts                Shared types, metadata, formatting, downloads and toasts
  state/                React providers and app state
  views/                Main app screens
tests/
  unit/                 Unit and regression tests
  security/             Firebase emulator integration tests
  fixtures/             Reference data and calculations
  helpers.ts            Shared test helpers
docs/                   Feature, account and security guides
scripts/                Development and verification scripts
public/                 Files served without processing
.local/                 Ignored local backups, screenshots and logs
```

Root configuration files stay alongside `package.json` for Vite, TypeScript, ESLint, Firebase and Figma Make. `node_modules/` and `dist/` are generated. Run all commands below from the project root.

## Guides

- [Spending coach and affordability](docs/spending-coach.md)
- [Account data, security and release checks](docs/accounts-and-security.md)

## Requirements and setup

- Node.js 22 and pnpm 10.34.3 (see `.mise.toml` and `packageManager`).
- A JDK 21+ for Firebase Emulator tests. `scripts/security-tests.mjs` checks `BUDGETIT_JAVA_HOME`, then `JAVA_HOME`, then installed Windows JDKs. Only its child process environment changes. If Java is missing, install a JDK in a workspace-local `.tmp-tools/` directory and point `BUDGETIT_JAVA_HOME` at it.
- Run `pnpm install --frozen-lockfile`.
- For a real Firebase project, copy `.env.example` to `.env.local` and supply the four Firebase **web app configuration** values. Personal `.env.local` files are ignored. Never place service account keys or administrator credentials in a `VITE_` variable.
- `pnpm dev` uses the normal preview on port 8443; use the existing Figma preview server when it is already running.

## Safe local testing

Run these in separate terminals:

```text
pnpm emulators
pnpm dev:emulator
```

Open `http://127.0.0.1:8444/`. The committed `.env.emulator` contains dummy settings and selects only `demo-budgetit`. Auth binds to `127.0.0.1:9099` and Firestore to `127.0.0.1:8080`. Google sign-in in this mode uses Firebase's simulated provider UI, not real Google accounts.

Emulator connections require the explicit `emulator` mode, a loopback website, and the exact demo project ID. Inconsistent configuration throws before opening a Firebase connection. Test commands pass `--project demo-budgetit` explicitly, overriding the project's live deployment alias. They must never fall back to live resources when an emulator is unavailable.

```text
pnpm test
pnpm test:security
pnpm typecheck
pnpm lint
pnpm build
```

`test:security` starts and stops both emulators around the tests. Initial runs download Firebase's emulator binary and need network access. No Firebase login or live project is required. Unit tests cover calculations, history, validation, storage recovery, imports, authentication state, stale callbacks, queued saves, and undo isolation. Emulator tests exercise actual rules and Auth/Firestore interactions with disposable identities.

Cleanup regression coverage in `tests/unit/cleanup.test.ts` checks rejected action results, Undo failure feedback, independent toast hover/focus pauses, and zero-budget settings. Forms download on first use and stay mounted afterward so closing animations and form resets still work; pending downloads can be cancelled and failed downloads retried.

The existing oxfmt 0.2 formatter can remove separators in inline TypeScript types. Avoid blanket formatting; always run typecheck and build after using it.

