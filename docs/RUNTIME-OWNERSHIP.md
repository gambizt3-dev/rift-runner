# Runtime ownership

See [the issue #8 audit](https://github.com/gambizt3-dev/rift-runner/issues/8#issuecomment-7268919585)
for the existing implementation, exceptions and known gaps.

| Path | Entry and runtime | Ownership and isolation |
| --- | --- | --- |
| Free Flight, Pegasus or Bifrost | `cockpitOrders` → `launchSoloScenario` → shared `freeFlightFleetLayer` and `start` in `game.js` | No objective or combat payouts. Carrier/berth state remains separate from the fighter fit. |
| Intercept and its normal Replay, rendezvous, qualifications | Hangar → `stageCarrierSortie` → same Fleet Map → `transferCarrierSortie` at the objective gate | Mission state stays in `pilot-missions.js`; Replay does not re-award the story bonus. |
| Serein Supply Run | Mission Civ-Freighter → `stageSupplyRun` → Fleet Map → Serein Battle Interest Map | Story-only border transit and hand-loading. Serein dock concept and Cargo Recovery simulator are not career cargo. |
| Private Cross-map Battle | `startPrivateCrossMap` begins in Free Flight; `solo-cross-map.js` handles linked regions | Run state is temporary; personal kill awards remain distinct. |
| Cockpit simulator | Loaner in the common fighter engine; eligible routes stage a carrier departure | Do not transfer career rewards, owned-hull damage or fits. |
| Concept and Test shortcuts and observer | `launchRedGrinSimulator` starts these directly, not via career staging | This is an intentional exception, as are Sandbox's alternate helm and large-battle AI paths. |
| Director | Intercom-only rehearsal or isolated Free Flight with authored events | Never writes pilot progression. The Intercept rally reads the actual Story Book; Tessa's current preview is still separate from Supply Run. |
| Shared online modes | `rift-multiplayer.js`, `online-battle-client.js` and authoritative Worker; separate fleet beta | Do not reuse solo save or physics assumptions for real shared sessions. |

Identifiers: `pegasus` and `resolute` are definitions; `rift-carrier`,
`bifrost`, and `RN:002` are vessel identities. `federal-navy` is the
legacy saved guild key. Keep these stable. The fighter registry currently
namespaces per-model slots under a pilot generation, rather than supporting
several copies of the same model per pilot.

## First shared scene: Intercept rally
`story-book.js` → `chapters.intercept.departureRadio` is the only authored
copy of `intercept-rally`. Director's **Campaign: Intercept rally** loads it
for rehearsal. Both campaign and Replay call the same radio cue adapter
after takeoff. Keep the scene ID stable when revising the dialogue; retain
`{carrier}` if the line names the carrier. Export revisions from Director
and apply the validated replacement to that field in source control.
Local editing or voice files in Director do not change the deployed game.

Run `node --test tests/live-release.test.mjs tests/story-rally.test.cjs`.
The production import includes a much older test harness: run the complete
suite separately and record results, but do not treat a pass on the release
or rally tests as a gameplay-wide pass.
