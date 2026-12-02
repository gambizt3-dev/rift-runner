# Rift Runner asset routing

| Assignment | Source of truth | In-game catalogue |
|---|---|---|
| Arcade-only voice, music, ambience, or effects | Arcade repository; keep a single original and register its stable audio ID | Repository → Audio Room → Arcade |
| Base-game or genuinely shared asset | Its owning base-game repository | Existing NPC, prop, ship, or Audio Room catalogue |
| Not assigned yet (any type) | This base-game repository, in `assets/unallocated/` | Repository → Unallocated Assets |

Archive new unallocated files alongside `assets/unallocated/catalog.js`. Add
one record per file: permanent `id`, display `title`, `kind` (`audio`,
`image`, `video`, or `other`), and plain `file` name. The library displays
**Not yet allocated** next to the ID automatically. Reserve IDs across both
repositories before adding a recording. Reuse the original ID when allocating
an asset; do not mint another ID or leave two source-of-truth entries. Archive
entries are not loaded by gameplay and must not be wired to cues while
unallocated.

When assigning an asset, transfer its catalogue entry and original file to
the owning collection. When assigning audio to Arcade, put the
original in the Arcade source repository and bring only the declared
game-ready copy into the release, then register it in the Audio Room with
`collection: "arcade"`. Preview the exact release file. Keep truly shared
sounds in the base game and reference them by their existing ID; for example,
AUD-033 is a shared track used by Arcade. Do not reclassify already-shipped
assets in bulk or auto-publish drafts. Keep unreleased or uncleared files
out of public Git and deployed archives unless publication is authorised.
