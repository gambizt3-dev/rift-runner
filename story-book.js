'use strict';
// Authoring data only. Do not define controls, ship stats, repair rules or save mutations here.
(()=>{
 const freeze=data=>{if(data&&typeof data==='object'&&!Object.isFrozen(data)){Object.values(data).forEach(freeze);Object.freeze(data);}return data;};
 window.RiftStoryBook=freeze({
  "version": 1,
  "chapters": {
    "starter": {
      "id": "starter",
      "title": "Earn Your Rift-3",
      "kicker": "Mission 01 · Admiral Bishop",
      "briefing": {
        "text": "“You’re a mechanic. There’s a damaged Rift-3 on a Hangar pad. If you can repair it and fit it for flight, it’s yours. Mara has the parts you’ll need. Get it ready, then report back to me.”",
        "audio": "./captain-starter-ship-rift-four.mp3?v=90"
      },
      "call": {
        "eventId": "bishop-starter-summons",
        "condition": "starter-unbriefed",
        "vessel": "rift-carrier",
        "caller": "Admiral Bishop",
        "portrait": "./admiral-bishop-intercom.webp?v=1",
        "openAtMs": 5000,
        "ringAtMs": [
          1450,
          2350,
          3250,
          4150
        ],
        "cueOffsetMs": 5500,
        "noVoiceHoldMs": 8500,
        "text": "Mechanic. This is Admiral Bishop. There’s a ship in the hangar I want you to look at. Report to the bridge. I’ll brief you myself. You know the way up? Check your deck map if you need it. I’ll be waiting.",
        "audio": "./bishop-deck-intro.mp3?v=1",
        "guidance": {
          "menu": "carrier-interior",
          "destination": "carrier-bridge"
        }
      },
      "objectives": {
        "complete": {
          "label": "Completed · Rift-3 earned",
          "href": null
        },
        "awaitCall": {
          "label": "Await Admiral Bishop’s call on the Pegasus Deck Map",
          "href": "./carrier.html?vessel=rift-carrier"
        },
        "meet": {
          "label": "Meet Admiral Bishop on the Pegasus Bridge",
          "href": "./carrier-bridge.html?vessel=rift-carrier"
        },
        "repairing": {
          "label": "Repair underway · Check the Hangar pad",
          "href": "./index.html?hangar=carrier"
        },
        "repair": {
          "label": "Start the free repair on the Hangar pad",
          "href": "./index.html?hangar=carrier"
        },
        "claim": {
          "label": "Claim the damaged Rift-3 in the Hangar",
          "href": "./index.html?hangar=carrier"
        },
        "turnIn": {
          "label": "Report back to Admiral Bishop to earn the Rift-3",
          "href": "./carrier-bridge.html?vessel=rift-carrier"
        },
        "fit": {
          "label": "Fit the four required parts in the Hangar",
          "href": "./index.html?hangar=carrier"
        },
        "shop": {
          "label": "Get the parts from Mara, then fit them in the Hangar",
          "href": "./carrier-shop.html"
        },
        "fallback": {
          "label": "Check the starter assignment with Admiral Bishop",
          "href": "./carrier-bridge.html?vessel=rift-carrier"
        }
      }
    },
    "rendezvous": {
      "title": "Wing Rendezvous",
      "lines": [
        [
          "Ah, there you are, pilot. Come in. I’m glad you’ve got a ship of your own now.",
          "./Order6wingman1.mp3?v=191"
        ],
        [
          "Time to find you a wing. Look for Leena by the Common Room pinboard and Tomas behind the table in the Observation Lounge.",
          "./Order6wingman2.mp3"
        ],
        [
          "Tell them I’m putting the three of you together. Ask them to saddle up, then meet them in the Refuelling Bay to get acquainted and talk through your formation.",
          "./Order6wingman3.mp3"
        ]
      ],
      "pilots": [
        {
          "id": "aya",
          "name": "Leena",
          "rest": "common",
          "idle": "Just taking a breather between flights.",
          "join": "I’m in. I’ll get my Rift-3 ready.",
          "ready": "I’m ready when you are."
        },
        {
          "id": "ellis",
          "name": "Tomas",
          "rest": "observation",
          "idle": "It’s quiet here between shifts. I’m making the most of it.",
          "join": "Count me in. I’ll be ready to fly with you.",
          "ready": "I’m checked in and ready to fly."
        }
      ]
    },
    "supply": {
      "title": "Supply Run",
      "escortBanter": {"rendezvous":[{"id":"serein-player-rendezvous","actor":"player","text":"I see you. Coming up on your wing.","hold":2.70,"recordings":{"male":"serein-player-wing-male.mp3","female":"serein-player-wing-female.mp3"}},{"id":"serein-escort-rendezvous-ack","actor":"escort","text":"I’ve got you. Nice and easy. We’ve got plenty of room.","recording":"serein-escort-rendezvous-ack.mp3","end":3.57,"hold":3.78,"voiceWindows":"111111000011111110000011111111111000"}],"approach":[{"id":"serein-player-piece-of-cake","actor":"player","text":"Piece of cake.","hold":3.35},{"id":"serein-escort-parked-tag","actor":"escort","text":"Say that again once you’re parked.","recording":"serein-escort-parked-tag.mp3","end":1.78,"hold":2.06,"voiceWindows":"001111111111011000"}]},
      "escortScenes": {
        "greeting": {"id":"serein-escort-greeting","title":"Pegasus · Escort check-in","text":"Freighter, escort here. Stay with me. I’ll be escorting you to Serein Resupply Station.","recordedText":"Freighter, escort here. Stay with me. I’ll be escorting you to Serein Resupply Station.","recording":"serein-escort-follow-me.mp3","offset":0,"end":5.36,"hold":5.8,"captions":[[0,"Freighter, escort here. Stay with me."],[2.68,"I’ll be escorting you to Serein Resupply Station."]],"voiceWindows":"011100011111110000111110000111111111101111111110111000"},
        "reveal": {"id":"serein-escort-reveal","title":"Serein · Look ahead","text":"Look ahead, Freighter. See that ring catching the light? That’s Serein Resupply Station. Most of what keeps Pegasus flying comes through those docks. Fuel, spare parts, rations. The cargo bays are built into the ring, so freighters can load up without going anywhere near the hub. See those amber lights along the lower rim? That’s our approach. Stay on my wing until Serein Control calls you in.","recordedText":"Look ahead, Freighter. See that ring catching the light? That’s Serein Resupply Station. Most of what keeps Pegasus flying comes through those docks. Fuel, spare parts, rations. The cargo bays are built into the ring, so freighters can load up without going anywhere near the hub. See those amber lights along the lower rim? That’s our approach. Stay on my wing until Serein Control calls you in.","recording":"serein-escort-look-ahead.mp3","offset":0,"end":22.96,"hold":23.4,"art":"serein-donut-horizontal.webp","captions":[[0,"Look ahead, Freighter. See that ring catching the light?"],[3.18,"That’s Serein Resupply Station."],[5.3,"Most of what keeps Pegasus flying comes through those docks."],[8.53,"Fuel, spare parts, rations."],[11.19,"The cargo bays are built into the ring, so freighters can load up without going anywhere near the hub."],[16.63,"See those amber lights along the lower rim?"],[18.94,"That’s our approach."],[20.13,"Stay on my wing until Serein Control calls you in."]],"voiceWindows":"11111111110000111111111111100001111111111111111000000111111101111011111111111111000000111110011011000011111000001111111111101111111000111111111111111101111111111000000111111111111111111100011111110000001111111111111111111111111000","pilotLegFraction":0.25,"departureAfterVoice":1.7,"exteriorAt":0.16,"exteriorHold":5,"exteriorFadeOut":1.35}
      },
      "cargoBriefing": {
        "id": "serein-cargo-briefing",
        "revision": 1,
        "kind": "intercom",
        "title": "Serein · Cargo worker briefing",
        "events": [
          {
            "id": "hand-loading",
            "type": "dialogue",
            "speaker": "cargo-worker",
            "text": "Tap a crate to grab it by hand. Then take it to the marked spot behind your ship. Load three crates, then head back to the cockpit.",
            "recording": "Serein-Cargo-Worker-Hand-Loading-Draft.mp3",
            "duration": 9.7,
            "gestureAt": 0.82,
            "gestureUntil": 3.92
          }
        ]
      },
      "sereinRadio": {
        "id": "serein-supply-radio",
        "revision": 1,
        "title": "Tessa · Serein Supply Run",
        "pegasus": {
          "traffic": {
            "file": "Tessa-Serein-Traffic-Clearance.mp3",
            "seconds": 12,
            "beats": [
              [
                0,
                "Pegasus freighter, this is Tessa at Serein Control. You’re cleared into our traffic zone. Keep your speed down near the ring. Call me again when you have the side airlock in sight, and I’ll get you a berth.",
                "neutral"
              ]
            ]
          },
          "dock": {
            "file": "Tessa-Serein-Docking-Clearance.mp3",
            "seconds": 24.26775,
            "beats": [
              [
                0.0,
                "Hang on, those crates are for Pegasus. Leave them by the side berth, would you?",
                "irritated"
              ],
              [
                4.78,
                "Sorry about that. Busy shift.",
                "neutral"
              ],
              [
                7.24,
                "I’ve got you, Pegasus. I’ve opened the side airlock for you.",
                "neutral"
              ],
              [
                10.68,
                "Follow the lights in and bring her to a stop over the marker.",
                "neutral"
              ],
              [
                13.95,
                "The loading crew’s already down there with your metal and helium-three, so you can stay in the cockpit.",
                "neutral"
              ],
              [
                18.78,
                "We’ll let you know when the last crate’s aboard.",
                "neutral"
              ],
              [
                21.1,
                "Oh, right. Pegasus freighter, you’re cleared to dock.",
                "neutral"
              ]
            ]
          },
          "farewell": {
            "file": "Serein-Farewell.mp3",
            "seconds": 11.075875,
            "beats": [
              [
                0.0,
                "That’s the last crate aboard. You’re clear to undock.",
                "neutral"
              ],
              [
                3.53,
                "Take it slow through the airlock, and give the ring a little room on your way out.",
                "neutral"
              ],
              [
                8.18,
                "Safe flight back to Pegasus. See you next run.",
                "neutral"
              ]
            ]
          },
          "apology": {
            "file": "Tessa-Serein-Hot-Mic-Apology.mp3",
            "seconds": 7.079125,
            "beats": [
              [
                0.0,
                "Oh, you heard all that, didn’t you?",
                "relieved"
              ],
              [
                3.0,
                "Sorry, Pegasus. I keep forgetting to switch this thing off.",
                "relieved"
              ]
            ]
          }
        },
        "bifrost": {
          "traffic": {
            "file": "Tessa-Bifrost-Traffic-Draft.mp3",
            "seconds": 12,
            "beats": [
              [
                0,
                "Bifrost freighter, this is Tessa at Serein Control. You are cleared into our traffic zone. Keep your speed down near the ring. Call me again when the side airlock is in sight.",
                "neutral"
              ]
            ]
          },
          "dock": {
            "file": "Tessa-Bifrost-Docking-Draft.mp3",
            "seconds": 9.24,
            "beats": [
              [
                0,
                "Bifrost freighter, you are cleared through the side airlock. Follow the lights and stop over the marker. Once you are docked, load the three crates by hand.",
                "neutral"
              ]
            ]
          },
          "farewell": {
            "file": "Tessa-Bifrost-Farewell-Draft.mp3",
            "seconds": 6.192,
            "beats": [
              [
                0,
                "Cargo confirmed, Bifrost. You are clear to undock. Take it slow through the airlock. Safe flight back.",
                "neutral"
              ]
            ]
          },
          "apology": {
            "file": "Tessa-Bifrost-Apology-Draft.mp3",
            "seconds": 6.144,
            "beats": [
              [
                0,
                "Oh, you heard all that, did you? Sorry, Bifrost. I keep forgetting to turn this thing off.",
                "relieved"
              ]
            ]
          }
        },
        "hotMic": {
          "file": "Serein-Hot-Mic-Angry-Man.mp3",
          "seconds": 5.746939,
          "beats": [
            [
              0.0,
              "[Open mic]",
              "irritated"
            ],
            [
              0.5,
              "[Voice in the control room] Tessa! Why is there a tug parked in my bay again? I put a sign up this time!",
              "irritated"
            ]
          ]
        }
      },
      "audio": "./Mission-Bishop-Supply-Run.mp3",
      "number": "05",
      "order": "Pegasus needs metal plates to repair the landing deck and He-3 to power its systems. Take the Civ-Freighter to collect both. Open the Galaxy Map and I’ll plot your course.",
      "chart": "Bishop here. You’re looking at the Galaxy Map. That moving marker is Pegasus. The dotted line shows our course. I’m bringing up {station} now. That’s your destination. Select Go To when you’re ready to prep the Civ Freighter. Wait for Pegasus to arrive before you launch. Take the freighter through the station’s side gate, load the metal ore and helium-three, and bring them back to Pegasus.",
      "chartAudio": "./Mission-Bishop-Galaxy-Map.mp3",
      "chartPanAt": 5.91,
      "waitCall": {
        "waitMs": 40000,
        "audio": "./Mission-Bishop-Explore-Ship.mp3",
        "portrait": "./admiral-bishop-intercom.webp?v=1",
        "text": "We’ve still got a way to go before we reach the station. Go have a look around the ship. Just be back in the hangar when we arrive."
      }
    },
    "intercept": {
      "audio": null,
      "title": "Repillian Intercept",
      "number": "04",
      "departureRadio": {
        "id": "intercept-rally",
        "revision": 1,
        "kind": "intercom",
        "title": "Repillian Intercept · Rally comms",
        "events": [
          {"id":"leena-rally","type":"dialogue","speaker":"leena","text":"Leena here. We’re off the side of {carrier}. Join up on the marker.","at":0.35,"duration":3.75,"fadeAt":3.78},
          {"id":"tomas-rally","type":"dialogue","speaker":"tomas","text":"Tomas here. Once you’re in formation, we’ll head north together.","at":4.35,"duration":3.5,"fadeAt":7.5}
        ]
      },
      "order": "“Two Repillian scouts are sweeping the asteroid field. Find them among the rocks, take them out, then report back to me.”"
    },
    "qualification": {
      "title": "{rank} Qualification",
      "wingmanOrder": "“One allied fighter will launch alongside you. Clear all six Repillian waves together, then report back to earn your Wingman badge.”",
      "rankOrder": "“You’re ready to qualify for the {rank} badge. Clear a fresh Repillian sortie, all six waves, then report back to me.”"
    }
  }
});
})();
