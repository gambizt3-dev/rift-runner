# Production source baseline

This import is based on the 100% production Rift Runner Worker version
`7999e795-678b-490e-ae00-f4d7686866ac`, verified against the staged source
of that same version. No deployed service, migration, or saved game is
changed by the import.

- Browser files keep their production URLs and repository-root paths.
- `server/live-release-manifest.json` records bundled asset digests, MIME types, encodings and redirect
  destinations. The version and source digest identify the original import;
  bundled asset digests can be refreshed for subsequent repository builds. The 93 redirects remain
  pinned as in production; this import does not rehost those binaries.
- `server/live-worker-body.mjs` is the extracted production server body,
  without the embedded static payload. It is an exact recovery baseline,
  **not** a new server implementation. Existing standalone server modules
  remain for history and regression coverage; compare any overlapping
  behavior against the Worker body before promoting a module into the build.
- No Cloudflare bindings, secrets, player records or database exports are
  included. Building locally never deploys. Do not point a local test at
  the production D1 database.

Rebuild the Worker with `node tools/build-worker.mjs` (Node 22+), or add
`--verify-baseline` on the import commit to check that the files and server
body match their original digests. The compressed bundle may differ in
byte representation from Cloudflare's original; decoded served bytes are
verified by `node --test tests/live-release.test.mjs`.
