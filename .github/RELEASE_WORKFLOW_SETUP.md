# Release Workflow Setup

One workflow: `.github/workflows/upload-to-play-store.yml` (manual `workflow_dispatch` only).

1. **Guard** (`scripts/version/deploy-guard.js`): version sources agree; on a real run the ref is `main`, `build-*` tags exist and `versionCode` is higher than the highest tag.
2. **Build once**: `npm ci`, `tsc`, unit tests, signed `bundleRelease`.
3. **Verify** the AAB certificate SHA1 against the expected upload certificate (hard failure on mismatch or unsigned AAB).
4. **Artifact** `app-release-aab`, 14-day retention.
5. **Real run only** (`dry_run=false`, from `main`): upload to the chosen track (`status` defaults to `draft`), tag `build-<versionCode>`, GitHub Release on `production`.

`dry_run` defaults to `true`. A dry run uploads, tags and releases nothing.

**First real run:** the repo must already contain a `build-<N>` tag for the versionCode that is live on Play (currently `build-78`), otherwise the guard refuses.

## Required GitHub Secrets

Configure these under **Settings → Secrets and variables → Actions**:

| Secret | Description |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded release keystore (`@adateo__car-explorer.jks`). Generate with: `base64 -i /path/to/@adateo__car-explorer.jks` |
| `KEYSTORE_PASSWORD` | Keystore password from `.env.release.local` |
| `KEY_ALIAS` | Key alias from `.env.release.local` |
| `KEY_PASSWORD` | Key password from `.env.release.local` |
| `PLAY_STORE_SERVICE_ACCOUNT_JSON` | Service account JSON for Google Play. Store it as a secret of the environment `play-release` (limited to `main`), not as a repository secret. See https://github.com/r0adkll/upload-google-play#setup |
| `EXPO_PUBLIC_ADMOB_ANDROID_APP_ID` | Production AdMob App ID (`ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`). The build fails if it is empty. |
| `EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID` | Production AdMob banner ad unit ID (`ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ`). The release build runs with `enable-ads=true`, `use-test-ads=false` and fails if this is empty or a Google test ID (`3940256099942544`). |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` | RevenueCat Android public SDK key (`goog_...`). The release build fails if it is empty. |
| `CAR_IMAGES_API_KEY` | Car images API key, passed to the build as `EXPO_PUBLIC_CAR_IMAGES_API_KEY`. |

`eas.json` is not used by CI (Gradle `bundleRelease`); its `env` blocks only apply to local `eas build`, where ads stay off.

Keystore certificate SHA1 (for reference): `AC:F5:2A:DD:61:C8:8B:AA:B7:54:74:F9:B2:D5:6E:7E:9F:00:A4:E3`

---

---

## Troubleshooting

- *"versionCode already uploaded"* → `npm run bump -- patch`, merge, run again.
- *"Certificate mismatch"* / *"No signing certificate"* → a signing secret is wrong or missing; check `ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`.
- *"no build-<versionCode> tag found"* → shallow clone or unseeded repo; the workflow uses `fetch-depth: 0`, so seed the tag for the live versionCode.
