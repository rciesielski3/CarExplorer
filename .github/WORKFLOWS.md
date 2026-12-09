# GitHub workflows

| Workflow | File | Trigger | Purpose |
|---|---|---|---|
| PR Validation | `pr-validate.yml` | PR to `main` | `validate` (version check vs base, `npm ci`, `tsc`, eslint ratchet, unit tests), `gitleaks` (full history) |
| PR Title | `pr-title.yml` | PR opened/edited/synchronize/reopened | commitlint of the PR title (own workflow so a title edit reruns only this) |
| Android Build Check | `android-build-check.yml` | PR touching `android/**`, `package*.json`, `app.json`, `app.config.js`, build actions | release `bundleRelease` with a throwaway keystore, no secrets; exercises R8. Path-filtered: **do not make it a required check** |
| Upload to Play Store | `upload-to-play-store.yml` | manual | guard, build once, verify signature and 16 KB alignment, artifacts, (real run) `publish` job in environment `play-release` uploads that AAB + `build-<versionCode>` tag + production GitHub Release |
| Dependabot | `.github/dependabot.yml` | weekly | actions: one group, all updates; npm: minor/patch grouped, majors separate. Ignored: Expo SDK / React Native stack, AdMob SDK, `react-native-web`, jest and `react-native-*` majors (incl. `react-native-purchases`), typescript minor/major |

Composite actions (`.github/actions`): `setup-android` (JDK 17 + SDK), `build-aab` (requires every signing/AdMob/API-key input, with ads on rejects test-ads mode (unless `allow-test-ads`, used by the PR check), test ad IDs and a missing banner ID or RevenueCat key, builds the AAB, removes the keystore), `verify-aab-signature` (SHA1 check), `install-gitleaks` (pinned version + sha256).

## Conventions

- Every third-party action is pinned to a full commit SHA with a `# vX` comment; Dependabot bumps both. Verify a pin with `gh api repos/<owner>/<repo>/git/ref/tags/<tag>` (dereference annotated tags).
- Permissions are minimal (`contents: read`; `write` only on the tag and release jobs). Untrusted values (PR title, inputs) reach scripts only through `env:`, never `${{ }}` inside `run:`.
- `dry_run` is a boolean input compared as a string: `github.event.inputs.dry_run == 'false'` is the only publish condition.
- Node comes from `.nvmrc` everywhere.

## Release gates (`scripts/version/deploy-guard.js`)

Fails when version sources disagree, when a real run is not from `refs/heads/main`, when no `build-*` tag exists on a real run (checkout uses `fetch-depth: 0`, `fetch-tags: true`), or when `versionCode` is not greater than the highest `build-<N>` tag. A dry run only warns about an already uploaded versionCode.

## Repository settings (outside the code)

`main` is protected: required checks `validate`, `pr-title`, `gitleaks` (not `android-build`), branch up to date before merge, linear history, no force-push or deletion, applies to admins too. A pull request is not itself required. Check with `gh api repos/<owner>/<repo>/branches/main/protection`.

Also set: the ruleset `protect-build-tags` blocks deletion and updates of `build-*` tags (creation stays open for `tag-build`), workflow runs from forks need approval for all external contributors, and the environment `play-release` is limited to `main`.

Still open (owner):

- Add `PLAY_STORE_SERVICE_ACCOUNT_JSON` to the environment `play-release`; after one real release has passed through it, delete the repository secret of the same name. Until then the environment does not protect the credential.

No CODEOWNERS on purpose: with a single maintainer, requiring code owner review would block every PR, and without that requirement the file does nothing. For the same reason do not enable the disabled ruleset `base`.
