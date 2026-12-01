# Arcade prototype (issue #9)

**Main Menu → Arcade Mode** immediately starts the single-stage Battle Map.
No pilot profile, Hangar or mission selection is needed. Rift Rider flies
a supplied Rift-4 with the stock drive and power modules, Sterling and
A-Alkine weapons, and an Aegis S-3 shield.

The Rift-4 enters from beneath the camera using the existing carrier-arrival
motion. After this one handoff, the pilot keeps manual control between waves.
Stars and asteroid cover scroll continuously south, in one scrolling frame
that never reloads the map or refits the fighter during a run.

Four **Alien Swarm** waves enter from ahead, using the existing alien fighter
art, AI, projectiles, and collision system. The neutral name is presentation
only; stable asset identifiers are unchanged. Tune enemy counts, health,
firing grace and spacing between waves in `arcadeWaves` in `game.js`.

Victory or loss offers **Restart Arcade** or **Main Menu**. The normal flight
music, weapon sounds and flight controls use the existing runtime. No kills,
fits, damage or map state are written to the campaign. All assets are reused;
no new NPCs, props, music, or recordings require a Storage entry.

## Verification
- `node --test tests/arcade.test.cjs` exercises the production menu listener
  and flight loop with browser input, canvas and Web Audio test doubles. It
  checks visible ingress geometry, the one manual handoff, same-map waves,
  projectile damage, victory, defeat, restart, audio and save isolation.
- `node --test tests/live-release.test.mjs tests/serein-airlock-launch.test.cjs tests/story-rally.test.cjs tests/bifrost-fleet-parity.test.cjs`
  checks the existing Worker router and selected Story, Replay and fleet paths.
- Reinforcement encounters, further stages, standalone packaging and the
  live release are deferred. A friend-test on actual phones and balance
  tuning are separate from the automated checks.
