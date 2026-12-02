# Arcade tilt controls: development test

In Arcade, open **Flight settings**, hold the phone in a comfortable neutral
position, tap **Turn tilt on**, and grant motion access if prompted. Once
“Tilt on” appears, close settings. **Recenter** uses the current grip.
The controls default to off each time you leave Arcade. Touch and keyboard
controls remain available; local input samples are neither saved nor sent.

In portrait or landscape, tilt past 3° on either axis for full input. Tilt
toward the top or bottom to use the ship’s main thrust or reverse trim;
tilt left or right to strafe relative to the ship’s heading. Diagonals use
the existing flight limits. Returning to neutral coasts, and opposite tilt
counters existing momentum. Facing, auto aim and firing stay independent.
Tilt does not control autopilot or the Resolute cannon.

## Checks

`node --test tests/arcade-tilt.test.cjs tests/arcade.test.cjs`

On a physical iPhone and Android phone, use an HTTPS test build, start
Arcade from the main menu, and confirm neutral, both directions on each
axis, both landscape rotations, simultaneous fire and strafe, pause,
and manual input following the handoff. Deny permission in a fresh session
and verify that all normal controls still work. Do not use a production
deployment for the development handoff.
