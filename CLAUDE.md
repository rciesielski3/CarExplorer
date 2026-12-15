# CarExplorer: contributor and agent guide

Expo SDK 53 / React Native, TypeScript strict, committed `android/` (Gradle releases), package `com.adateo.carexplorer`.

## Workflow

1. Branch `type/NNN-short-name` (NNN = next number after the highest existing branch/PR branch).
2. Conventional commits (`feat:`, `fix:`, `chore:`, `ci:`, `docs:`, `test:`), subject not capitalised. The PR title is linted the same way.
3. Bug fix = failing test first. New logic = unit tests (colocated `__tests__`).
4. Open a PR to `main`; squash-merge with an empty body. Never push or merge without the owner's say-so.
5. Review before merge: a fresh reviewer (CI changes: security review). No unresolved comments.
6. No trace of AI participation in commits or PRs (trailers, footers, mentions). The `commit-msg` hook rejects the common shapes (it is a deny-list and does not see PR titles or bodies), so check yourself.

## Local gates

Node 22 (`.nvmrc`; CI uses it too).

```bash
npm run typecheck && npm run lint && npm run test:unit
npm run version:check
```

- `lint` is a ratchet (`eslint . --max-warnings=45`): lower the number when warnings are fixed, never raise it.
- Hooks (husky, installed by `npm install` via `prepare`): `pre-commit` = lint-staged (`eslint --fix`) + gitleaks on staged changes (gitleaks is required: without it the hook fails, install with `brew install gitleaks`); `commit-msg` = commitlint + `.husky/no-ai-trailers.sh`; `pre-push` = `tsc` + unit tests.
- A new git worktree needs `npm install` (or `npm run prepare`) once, otherwise its hooks silently do not run (`prepare` ends in `|| true`, so a failed install is silent too).

## Version bump

Version lives in 7 places that must agree: `package.json`, `package-lock.json` (two entries), `app.json` (`version`, `android.versionCode`), `android/app/build.gradle` (`versionName`, `versionCode`).

```bash
npm run bump -- patch|minor|major   # edits all of them atomically, versionCode +1
npm run version:check               # sources agree
```

Versions are 3-part (`2.2.9`), never 4-part. Never edit these by hand. PR CI runs `version:check --base origin/main`: if any version field changes, `versionCode` must increase.

## Release

Workflow: `.github/workflows/upload-to-play-store.yml` (manual only). Details: `.github/WORKFLOWS.md`, secrets and troubleshooting: `.github/RELEASE_WORKFLOW_SETUP.md`.

1. `npm run bump`, PR, merge to `main`.
2. Actions → Upload to Play Store → run with `dry_run=true` (default): builds, verifies the signing SHA1 and the 16 KB page alignment (`scripts/verify-16kb.sh`), stores the AAB (14 days) and the R8 mapping (90 days), uploads nothing.
3. A new run with `dry_run=false`, branch picker on `main` (the guard refuses any other ref): uploads to the track (`status` defaults to `draft`), tags `build-<versionCode>`; `production` also creates the GitHub Release.
4. Every uploaded versionCode is tagged `build-<N>` (the deploy guard reads these tags). Do not delete or move them.

Nothing goes to Google Play without the owner's explicit approval; test workflow changes with `dry_run=true` only.

## Android release notes

- R8 and resource shrinking are on (`android/gradle.properties`), `debugSymbolLevel FULL` in `android/app/build.gradle`. `npx expo prebuild --clean` would revert these: re-apply them.
- Phones are locked to portrait in `MainActivity.kt`, large screens (sw600dp+) rotate; `prebuild --clean` would drop that.
- Unused permissions (`READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW`) are removed twice: `tools:node="remove"` in `AndroidManifest.xml` and `android.blockedPermissions` in `app.json` (the latter survives `prebuild --clean`). Change both lists together.
- Smoke-test an internal-track build on a device after any R8/dependency change (ads and consent, remove-ads purchase and restore, Lottie, SVG, WebView, language switch, favorites persistence).
- `scripts/patch-android-release-dependencies.js` runs on `postinstall`: do not reinstall with `--ignore-scripts` before building.

## Secrets

Never in code. Local: `.env`, `.env.release.local` (ignored). CI: GitHub Secrets (`ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`, `PLAY_STORE_SERVICE_ACCOUNT_JSON`, `EXPO_PUBLIC_ADMOB_ANDROID_APP_ID`, `EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`, `CAR_IMAGES_API_KEY`). Signing is all-or-nothing: a missing input fails the build. The release builds with real ads: it also fails on test ad IDs, an empty banner ID or an empty RevenueCat key.
