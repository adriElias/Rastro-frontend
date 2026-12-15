# Frontend Agent Instructions

## Communication And Language

- Communicate with the user in Spanish.
- Write source code, identifiers, tests, comments, technical documentation, and commit messages in English.
- Explain important decisions and results in beginner-friendly Spanish.

## Specification And Testing Workflow

- Use Specification-Driven Development for new features: present scope, requirements, acceptance criteria, edge cases, design, affected files, and test strategy; wait for explicit approval before implementation.
- For approved implementation, follow TDD: RED -> GREEN -> REFACTOR.
- Write tests before behavior changes and verify RED failures are caused by missing behavior, not imports, tooling, or test configuration.
- Implement the minimum needed for GREEN, then refactor within the approved scope and rerun relevant tests.
- Ask for approval if implementation reveals a material ambiguity or a new architectural decision.

## Engineering Principles

- Apply SOLID, DRY, KISS, and YAGNI pragmatically; optimize for readable, maintainable code rather than theoretical purity.
- Reuse existing components, utilities, API clients, design tokens, and patterns when appropriate.
- Keep a Single Source of Truth for shared state and business rules; do not duplicate business logic across components or services.
- Use Separation of Concerns between UI, state, validation, and HTTP integration.
- Avoid premature abstractions, unnecessary dependencies, compatibility layers, and overengineering.
- Limit refactoring to the authorized scope. Do not use a feature as a reason for general cleanup.

## Scope And Git Ownership

- Work only in `rastro-frontend` unless the user explicitly includes another repository.
- Do not modify `Rastro-backend`, `Rastro-MainProject`, or workspace-level files unless explicitly authorized.
- Preserve staged, unstaged, untracked, and ignored local work. Never overwrite, discard, or repurpose existing changes without approval.
- Git write operations are managed manually by the user. Never run `git add`, `git commit`, `git push`, create or switch branches, reset, stash, clean, or create/merge pull requests.
- Git inspection is allowed. Run Git commands from this repository root and report the final branch and working-tree state.
- Do not change authentication, JWT persistence, `RequireAuth`, API interception, or route protection unless explicitly included in the approved specification.

## Initial Audit

Before implementation:

1. Check `git status --short --branch` and the current branch.
2. Review the existing diff and identify user changes that must be preserved.
3. Read relevant components, services, tests, and configuration before proposing edits.
4. Run relevant baseline tests and report pre-existing failures before changing behavior.
5. Confirm the task target and do not infer permission to modify sibling repositories.

An existing working-tree change is not a blocker by itself. Review it, preserve it, and continue when it can remain untouched without conflicting with the approved scope. Stop and report only if the branch is incorrect or existing changes cannot be preserved without a scope conflict.

## Frontend Architecture And Conventions

- `package.json` and the lockfile are the source of truth for dependency versions and available scripts; do not duplicate version inventories here.
- The application uses React, TypeScript, Vite, Tailwind CSS, and React Router. The entry point is `src/main.tsx`; Vite configuration is in `vite.config.ts`.
- `src/App.tsx` composes `BrowserRouter`, `AuthProvider`, and `AppRouter`. Preserve the existing routing and layout structure when extending it.
- Keep page and feature components in the existing `src/pages` and `src/components` structure. Put HTTP operations in feature services and use the shared `apiClient`.
- Reuse the Rastro design tokens and shared UI components. Keep feature-specific styling scoped; do not replace the global visual system for a local feature.
- Use semantic HTML, accessible names, keyboard-operable controls, visible focus, responsive layouts, and reduced-motion support where relevant.
- Prefer controlled React state for interactive forms and avoid parallel state copies of the same value.

## Authentication And Frontend Security

- Authentication state is managed through `AuthProvider` and `authTokenStore`.
- The approved MVP persists the access token under `rastro.accessToken` in `localStorage`. Do not persist passwords, password hashes, refresh tokens, or unrelated personal data.
- Frontend JWT parsing validates token structure and expiration only; it does not verify the signature. The backend remains authoritative for signature and authorization.
- Do not log, expose in UI, put in URLs, or commit passwords, access tokens, or authorization headers.
- Use the shared `apiClient`. It attaches Bearer tokens only to applicable same-origin `/api` requests and excludes the public login and registration POST requests.
- Preserve the existing safe `returnTo` behavior and token invalidation semantics. Do not add refresh tokens or change session persistence without an approved specification.
- `VITE_*` values are public browser configuration and are included in the client bundle; never put backend secrets in them. `.env.local` is ignored by Git and must not be inspected, modified, or committed without explicit authorization. Keep placeholders in `.env.example` only.

## Dependencies And Environment

- Do not install, upgrade, or remove dependencies unless explicitly approved.
- Use `npm ci` when a clean dependency installation is required and the lockfile is authoritative.
- Preserve the Vite `/api` proxy and existing frontend/backend integration conventions unless the approved task changes them.
- Do not call production or external APIs from automated tests. Mock HTTP, browser APIs, maps, and other external integrations as appropriate.

## Quality Gates

For code changes, run checks from the frontend repository root:

```bash
npm run test -- --run
npm run lint
npm run build
git diff --check
git status --short --branch
```

- `npm run test` starts Vitest in watch mode; use `npm run test -- --run` for a non-interactive full run. `npm run test:run` is also available.
- For TDD, run focused tests during RED/GREEN, then run the full suite and all final gates above.
- Compare final results with the recorded baseline. Do not hide failures, weaken tests, or claim success when a command failed.
- For documentation-only changes, review the complete text, verify referenced commands and paths, and run `git diff --check` plus `git status`; the full application suite is not required unless documentation changes affect executable behavior or verification instructions.
- Report build warnings and pre-existing failures without fixing unrelated issues.
- Do not claim visual/browser validation unless it was actually performed in a browser.

## Completion Report

At the end of each task, report in Spanish:

1. Baseline and pre-existing failures.
2. Requirements implemented.
3. Important technical decisions.
4. Files created and modified.
5. RED, GREEN, and REFACTOR evidence when TDD applies.
6. Quality-gate commands and actual results.
7. Acceptance criteria completed or remaining.
8. Limitations and manual/browser checks still pending.
9. Final Git branch and working-tree state.

Distinguish verified facts from assumptions. Stop at the approved scope and wait for authorization before starting a subsequent delivery.
