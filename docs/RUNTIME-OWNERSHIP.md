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
| Director | Intercom-only rehearsal or isolated Free Flight with authored events | Never writes pilot progression. The Intercept rally, Tessa’s Supply Run radio and the cargo worker rehearse the actual Story Book. |
| Arcade prototype | Main Menu → Arcade Mode → shared `start`, flight and combat in `game.js` | One disposable Rift Rider run. No ownership, campaign rewards, map persistence, or online session. |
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

## Shared scene: Serein Supply Run radio
`story-book.js` → `chapters.supply.sereinRadio` owns the recordings and
timed captions for the traffic clearance, dock clearance, farewell,
open mic, and apology. The open mic is shared; the order-specific
recordings for Pegasus and Bifrost are intentionally separate. In Director,
**Supply Run: Pegasus** and **Supply Run: Bifrost** rehearse the same script
without simulating travel. Apply and export the original scene payload
(with both carrier variants) for source-control review. Replace that same
Story Book field to release a revision; local drafts cannot write to the
campaign. If a recording changes, check both its caption timing and
the existing voice-expression envelope before release.

Mission code still owns when each beat is allowed to start and when
clearance is granted. The cargo loading interaction, docking, rewards,
travel and simulator/story separation do not change.

## Cargo worker briefing
The same Story Book briefing is used by the campaign cargo room and
Director’s **Campaign: Cargo worker** rehearsal. It starts in the mission
when the player talks to the worker. The in-game pointing clock starts
with decoded audio rather than with the fetch request; a bounded wait
falls back to captions and gesture without restarting later. Standalone
Serein keeps its original briefing and does not load Story Book or Director.
The Story Director link is separate from Concept and Test.

Run `node --test tests/live-release.test.mjs tests/story-rally.test.cjs tests/fleet-layer-contract.test.cjs tests/serein-radio.test.cjs tests/serein-cargo-briefing.test.cjs`.
The Fleet Map contract exercises actual launch functions with an isolated
runtime fixture: one camera tuning reaches both carriers, mission starts,
Private Cross-map and Director, while the direct labs and observers bypass
it. The fighter test verifies separate saved slots across different models;
it does not claim that multiple fighters of the same model are supported.

The full legacy suite is not a release gate yet: 747 failures on the pure
production import and the same 747 after the first scene refactor. Common
failures are missing timer and DOM methods in the old test doubles. Triage
the assertions after updating the fixtures, before any live deployment. No
full browser or iPhone run has been verified in this branch.

## Serein landing presentation

On return to Pegasus or Bifrost with campaign cargo, the existing floating Hangar tally counts from current carrier stock to projected post-unload stock. The preview spans 2.25 seconds, respects reduced motion, and does not change the four-minute unload or award stock early. Confirmed stock is shown only after the existing save; Replay still gives no cargo reward.

The four playable characters use separate flight-comms images through `RiftPlayerRoster.selectedForComms()`. Normal profile portraits and voice selection stay the same. Serein Dock softly grades only the distant station layer, with a little extra separation as the freighter lifts; the foreground deck, ship, and standalone Concept remain sharp and unchanged.

Serein Story and Replay now prompt for Dock outside the side opening. The freighter reaches 33% visual scale before crossing the opening. From the cargo-bay exit it returns to the parked airlock position and waits for Launch. Launch follows the opening outward and returns to full scale before starting the existing departure radio and escort beats. Other ports and exterior pads keep their normal docking flow.

## Bifrost scale in the Battle Fleet Map

Regular streamed Battle Fleet flight and carrier handoffs use the same visible Bifrost hull dimensions as Sandbox. The moving hull, collision circles, docking approach and four existing pad positions transform together. The close view uses the Bifrost detail art rather than Pegasus art. This does not change Bifrost's shield loadout or vessel and pilot persistence. The explicitly labelled isolated Carrier Test retains its original geometry.

| Hold the Line | Main Menu → Arcade → Hold the Line | Isolated loaner run; fleet combat and repairs are session state. The opt-in scores endpoint only stores a public callsign and best wave per device. |
