# GR8SKUL integration preview

The source baseline is GitHub commit `ab6b8a2526bd4bb05b76e1ca5b1fa71afd7ea1a0`. The backup branch is `backup/live-before-publisher-integration-2026-12-10`. The integration branch adds `integration-preview.html` alongside the original homepage. It preserves the original player element and the existing gallery and game frames. The Video Publisher is loaded once, on first selection, using the browser adapter and HTML recovered from `GR8SKUL_Unified_Private_Test.zip`.

## Build and private staging

Build from the integration branch with `node integration-tests/build-pages-preview.mjs`. The output directory is `stage-output`. The Cloudflare Pages Functions directory is `functions` at the repository root. Use a separate Pages project or protected preview deployment, with Access enabled for the entire staging hostname before real account tests. The existing Publisher project remains the fallback.

The preview asset list is scoped to the four integrated sections. For production, keep the GitHub repository and existing automation. Route inventory and any asset size exceptions must be tested before moving the production origin. The current MuseScore WASM file is 88,027,787 bytes, above the 25 MiB Pages asset limit. Keep its existing route working through the current origin or provision equivalent hosting before any cutover. The preview does not require an apex DNS change.

## Authorization contract

Video and its authorization endpoints share the preview origin. Google authorization starts in a separate top-level tab. The existing Pages binding delegates to the existing Worker API shape and checks the host, paths, methods, and mutation request headers.

Set `PUBLISHER_STAGE_ORIGIN` to the exact HTTPS origin of the protected deployment in both Pages and the staging Worker. The Pages proxy fails closed without that setting and a service binding named `AUTH`. The adapted source is `publisher-auth-stage/worker.mjs` and the fresh database schema is `publisher-auth-stage/migrations/0001_initial.sql`. Create a separate D1 database bound to the Worker as `DB`. The schema is for a fresh staging database. Never apply it to the currently deployed Publisher database.

Keep both public Worker routes and Worker preview URLs disabled. Supply a Google test Web OAuth client ID via `GOOGLE_CLIENT_ID` and put its secret and a fresh 32-byte base64 encryption key in Worker secrets. Register the exact private-origin callback URL at `/api/auth/callback` in Google. Use a separate Google test project for revocation tests so those tests cannot affect an existing production grant. The Worker rejects the live and existing development hostnames and returns to `/publisher-stage/connected.html` after callback. It adds an opaque account ID derived from the server session to status and token responses. It retains user-scoped encrypted refresh tokens, hashed sessions, browser-bound single-use state, PKCE, and host-only cookies.

Add only the chosen staging origin to the existing `listener-audio-url` CORS allowlist after the hostname is known. This does not require moving media to public storage. The existing development origin returned a successful CORS preflight during inspection.

## Verification

Run `node integration-tests/auth-bridge.mjs` for the bridge contract and `node publisher-auth-stage/worker.test.mjs` under Node 22.13 or later for the Worker contract. The Worker test runs its SQL on local SQLite with simulated Google responses for two users, including account switching and both logout and disconnect. The Playwright test in `preview.mjs` expects a local static server and a directory containing the site’s Supabase client bundle, VexFlow Leland 4.2.5 bundle, and a test WAV. Set `TEST_ORIGIN` and `TEST_FIXTURES_DIR`; set `CHROMIUM_PATH` when using an external Chromium binary. The test intercepts all Google, Supabase, and media requests and uses fixture data only.

Before any production switch, repeat on real desktop and iPhone Safari against the private staging hostname. Check continuous signed audio and gallery behavior, keyboard and touch gameplay, Google reconnect and browser restart, sign-out and account changes, and two separately authorized accounts. Use test videos on both accounts to verify library visibility and ownership enforcement for uploads, metadata, deletion, thumbnails, and captions. Test independent preferences and caption drafts, including access to the same Brand Account if representative. Avoid owner videos in mutation tests.

The prototype requests short-lived Google access tokens for the existing browser adapter. Usage and subscription limits cannot be securely enforced solely by that adapter. When commercial enforcement is implemented, enforce entitlements server-side at the privileged operation boundary. Review Google OAuth verification for the architecture and callback changes, update the privacy policy for server-side refresh-token handling, and complete the YouTube quota/compliance review before public release.

## Cutover and rollback

Keep the approved staged revision and the live-site backup as distinct Git references. Confirm the deployment reproduces all production routes, automation, signed media, and OAuth before choosing any DNS or routing changes. Prefer a reversible, narrowly scoped Cloudflare routing change if retaining GitHub Pages makes legacy routes simpler. If moving the origin, verify a way to serve large legacy assets and test the original GitHub route as a fallback.

If a production release fails verification, restore the previous origin or routing configuration and restore the approved backup revision of the homepage if needed. Disable the new application route and binding while retaining the existing development Publisher. Recheck the live homepage and original OAuth callback independently.

## References

- [Cloudflare Pages preview deployments and Access](https://developers.cloudflare.com/pages/configuration/preview-deployments/)
- [Cloudflare Pages service bindings](https://developers.cloudflare.com/pages/functions/bindings/)
- [Cloudflare Pages asset limits](https://developers.cloudflare.com/pages/platform/limits/)
- [Google OAuth web-server flow](https://developers.google.com/identity/protocols/oauth2/web-server)
- [Google OAuth policies](https://developers.google.com/identity/protocols/oauth2/policies)
- [YouTube quota and compliance audits](https://developers.google.com/youtube/data/guides/quota_and_compliance_audits)
