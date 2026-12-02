# Arcade prototype (issue #9)

**Main Menu → Arcade Mode** immediately starts the single-stage Battle Map.
No pilot profile, Hangar or mission selection is needed. Rift Rider flies
a supplied Rift-4 with the Rifter Engine, Regenerator, Cell and Shield,
all with stable `rifter-*` IDs and shared baseline tuning and reference art.
Sterling and A-Alkine use their unchanged base-game weapon IDs. The Arcade loaner has 30 hull HP
(50% over stock), with a 680-unit-wide arena and a wider camera view.

The intro follows Pegasus into the asteroid field for five seconds before
the Rift-4 lifts from the aft pad at 33% scale and eases into full-size flight.
After the briefing and logo, the player has ten seconds of manual test flight
before the first enemy.
Admiral Bishop's two captioned comms explain the lost northbound wing. The
Rift Rider logo follows the briefing. The existing Allies Formation Theme
(AUD-032) scores the opening and fades into the standard flight music when
manual test flight starts. No new spoken take is used. After the handoff Arcade
shows only forward Thruster and ship-relative left/right strafe for movement.
The Rifter Engine carries lateral drift longer and responds more slowly to
opposite strafe; its firing and aim controls remain independent.
Stars and asteroid cover scroll continuously south, in one scrolling frame
that never reloads the map or refits the fighter during a run.

Four **Alien Swarm** waves enter from forward flank lanes, never from the
center. They use the existing alien fighter
art, AI, projectiles, and collision system. The neutral name is presentation
only; stable asset identifiers are unchanged. Tune enemy counts, health,
firing grace and spacing between waves in `arcadeWaves` in `game.js`.

Victory or loss offers **Restart Arcade** or **Main Menu**. The normal flight
music, weapon sounds and flight controls use the existing runtime. No kills,
fits, damage or map state are written to the campaign. The drifting repair
pod restores all hull HP on contact and is listed in Asset Storage → Overview
as `arcade.repair-pod`, using an existing crate sprite.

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

Arcade asteroid art pivots on its opaque-pixel centroid. A larger radius gives
more mass and rotational inertia: shots nudge, fighter rams push farther, and
Resolute sends rocks aside without interrupting its course. Asteroid gates
allow only small offsets so the intended flight gaps remain open.

The Pegasus launch and Resolute arrival use shallow cinematic framing without
lengthening the existing handoff or hiding the controls. Music crossfades
between the shared formation cue (AUD-032) and flight cue at sector beats;
ordinary waves, docking and turret changes do not restart the score. Bishop
and other comms stay captioned until approved recordings are available.
