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
