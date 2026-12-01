# Rift Runner development rules

Read [Core Gameplay Structure](docs/CORE-GAMEPLAY-STRUCTURE.md) and
[Runtime Ownership](docs/RUNTIME-OWNERSHIP.md) before changing a gameplay path.

- Build campaign play on Hangar → carrier Battle Fleet Map → the selected
  objective's marked exit. No objective is Free Flight. Ordinary boundaries
  are not mission triggers. Keep Concept and Test and Director rehearsal
  outside career progression.
- Find and trace all active consumers before changing shared assets, ship
  defaults, flight, combat, docking or audio. Reuse the existing definition
  and runtime. Document and test intentional mode-specific overrides.
- **Storage is part of shipping an asset.** Every new in-game NPC sprite and
  prop must appear in the appropriate in-game Storage catalogue in the same
  change. Register NPC sprites in **NPC Storage** (`npc-roster.json`) and
  props in **Asset Storage** under the relevant scene or mission collection
  (for example, the Serein collection in `serein-assets.js`). Use a stable
  asset ID and point Storage at the same asset the game uses. Keep new poses,
  outfits, directions, and other variants under the existing NPC or prop ID
  where appropriate. Verify the entry and its preview load before calling
  the asset complete; adding a file alone does not count. Archive each new approved
  music track, sound effect, ambience loop, or voice clip in the **Audio Room**
  catalogue and record its usage in `docs/AUDIO-LIBRARY.md` in the same change.
  Display each asset’s existing ID in Storage. Assign new audio entries the
  next unused `AUD-NNN` ID in `audio-room-catalog.js`; never renumber or reuse
  IDs when names, paths, ordering, or takes change.
- Keep hull definition IDs, persistent vessel/fighter identities, and live
  combat state separate. Never rename a saved ID or reset a player to make a
  test pass. Use isolated fixtures and maintain old-save compatibility.
- Author dialogue, objectives and triggers separately from movement and
  combat. Revise the existing scene by its stable ID so campaign, replay and
  rehearsal use the revision, not a copy. Director drafts are not releases.
- Run tests using the normal playable entry point when possible; exercise
  both carriers, old and new consumers, persistence and the preview
  isolation boundary. Say precisely which paths remain unverified.
- Compare GitHub and deployed provenance before deploying. Never deploy an
  older checkout over newer live work. Do not commit credentials, environment
  values, production database exports or real pilot data.
