'use strict';
(()=>{
 const dir='arcade-art/';
 const moods=['relaxed','smile','laugh','grin','surprised','confused','focused','serious'];
 const archivedFaces=Object.fromEntries(moods.map((mood,i)=>[mood,{id:'ARC-'+String(i+1).padStart(3,'0'),file:dir+'pilot-'+mood+'.webp',name:'Contractor original · '+mood}]));
 const previousCockpitFaces=Object.fromEntries(moods.map((mood,i)=>[mood,{id:'ARC-'+String(i+18).padStart(3,'0'),file:dir+'pilot-cockpit-'+mood+'.webp',name:'Rift-3 cockpit · '+mood}]));
 const intercomPortrait=Object.freeze({id:'NPC26',file:'arcade-art/rift-rider-centered-comms.webp',name:'Rift Rider · current helmet-off intercom'});
 const helmetOff=Object.freeze({id:'ARC-034',file:dir+'rift-rider-helmet-off.webp',name:'NPC26 · original tight helmet-off crop'});
 const previousIntercom=Object.freeze({id:'ARC-035',file:'free-people-rift-rider-hud.webp',name:'NPC26 · previous angled HUD portrait'});
 const pegasusOne=Object.freeze({id:'ARC-032',file:dir+'pegasus-steel-one.webp',name:'Pegasus Fighter 1 · comms'});
 const pegasusTwo=Object.freeze({id:'ARC-033',file:dir+'pegasus-steel-two.webp',name:'Pegasus Fighter 2 · comms'});
 const helmetFront=Object.freeze({id:'ARC-040',file:'free-people-rift-rider-front.webp',name:'NPC26 · front helmet archive'});
 const faces=Object.fromEntries(moods.map(mood=>[mood,intercomPortrait]));
 const art={
  pegasusOne,pegasusTwo,helmetOff,previousIntercom,helmetFront,
  previousOpenComms:{id:'ARC-045',file:dir+'rift-rider-open-comms.webp',name:'NPC26 · previous short-haired comms portrait'},
  mechanic:{id:'ARC-041',file:dir+'resolute-mechanic-comms.webp',name:'Rift Rider’s mechanic · Resolute bay comms'},
  darkside:{id:'ARC-042',file:'pirate-hideout-backdrop.webp',name:'Red asteroid backdrop · Darkside cave and Stargate'},
  resoluteShelf:{id:'ARC-043',file:'fleet-backdrop-ice-shelf.webp',name:'Ice shelf · Resolute defence background'},
  bayRepairClose:{id:'ARC-046',file:dir+'resolute-bay-close.webp',name:'Resolute fighter bay · mechanic repair close-up'},
  turretAccess:{id:'ARC-047',file:dir+'resolute-turret-entry.webp',name:'Resolute · Rift Rider enters the forward turret'},
  bayCutaway:{id:'ARC-044',file:dir+'resolute-bay-cutaway.webp',name:'Resolute fighter bay · Rift-3 repair cutaway'},
  previousPegasusOne:{id:'ARC-036',file:dir+'pegasus-fighter-one.webp',name:'Pegasus Fighter 1 · original olive gear'},
  previousPegasusTwo:{id:'ARC-037',file:dir+'pegasus-fighter-two.webp',name:'Pegasus Fighter 2 · original olive gear'},
  amberPegasusOne:{id:'ARC-038',file:dir+'pegasus-navy-one.webp',name:'Pegasus Fighter 1 · ivory and orange concept'},
  amberPegasusTwo:{id:'ARC-039',file:dir+'pegasus-navy-two.webp',name:'Pegasus Fighter 2 · ivory and orange concept'},
  dockSpar:{id:'ARC-031',file:dir+'varuk-dockyard-spar.webp',name:'Varuk dockyard spar · open-space clamps'},
  sharedDock:{id:'ARC-030',file:dir+'varuk-shared-dock.webp',name:'Varuk shared docking platform · five berths and circular hub'},
  stargate:{id:'ARC-027',file:dir+'varuk-stargate.webp',name:'Varuk Stargate · 80% built'},
  bishop:{id:'ARC-026',file:dir+'bishop-anime.webp',name:'Admiral Bishop · Arcade intercom'},
  portrait:{id:'ARC-009',file:dir+'pilot-hero.webp',name:'Contractor · illustrated portrait'},
  alternate:{id:'ARC-010',file:dir+'pilot-variant.webp',name:'Contractor · helmet-in-hand portrait'},
  profiles:{id:'ARC-011',file:dir+'pilot-profiles.webp',name:'Contractor · full-body turnaround'},
  angles:{id:'ARC-012',file:dir+'pilot-angles.webp',name:'Contractor · head angles'},
  varuk:{id:'ARC-013',file:dir+'varuk-comms.webp',name:'Varuk commander · intercom'},
  corvette:{id:'ARC-014',file:dir+'varuk-corvette.webp',name:'Varuk Corvette · overhead hull'},
  damaged:{id:'ARC-015',file:dir+'varuk-corvette-damaged.webp',name:'Varuk Corvette · damaged hull'},
  wreck:{id:'ARC-016',file:dir+'varuk-corvette-wreck.webp',name:'Varuk Corvette · disabled hull'},
  blueprint:{id:'ARC-017',file:dir+'varuk-blueprint.webp',name:'Varuk Corvette · design reference'}
 };
 const line=(speaker,start,end,text,expression,portrait)=>({speaker,start,fade:end-.25,end,text,expression,portrait});
 const scenes={
  opening:[
   line('bishop',.4,4.65,'Bishop: Rift Rider, an unknown ship entered New Sol. Our northbound patrol went silent.'),
   line('contractor',4.85,7.65,'Rift Rider: What’s the job?','focused'),
   line('bishop',7.85,11.7,'Bishop: Navy wings are tied up. You’re on contract. Follow the patrol’s last beacon.'),
   line('contractor',11.9,14.2,'Rift Rider: All right. Let’s get it over and done with.','serious')
  ],
  scout:[
   line('contractor',.4,3.5,'Rift Rider: Piece of cake.','grin'),
   line('bishop',3.8,7.2,'Bishop: Keep moving. More contacts dead ahead.')
  ],
  mayday:[
   line('rook',.45,4.75,'Naomi: Mayday, this is Resolute. Three hostiles inbound. No fighter cover.'),
   line('contractor',4.9,7.4,'Rift Rider: I’m on it.','focused'),
   line('bishop',7.6,10.6,'Bishop: Rift Rider, you’re their only backup. Break up that attack.')
  ],
  rescueArrival:[
   line('rook',.85,3.85,'Naomi: Wait. One Rift-3? You’re the reinforcements?')
  ],
  rescueFight:[
   line('rook',.15,3.35,'Naomi: I asked for Bisons. We barely fly Rift-3s anymore.'),
   line('contractor',3.62,5.18,'Rift Rider: Mine still flies.','serious')
  ],
  boarding:[
   line('rook',.4,5,'Naomi: Dock with us and take the forward turret. We’ll patch your fighter.')
  ],
  boardCutaway:[
   line('contractor',2.75,5.2,'Rift Rider: Chief, hurry up with my ship.','grin'),
   line('mechanic',5.38,7.65,'Mechanic: Go. I’ll get her flying.'),
   line('deck-chief',8.16,10.68,'Sato, Deck Chief: Forward turret. Through that hatch.')
  ],
  repair:[
   line('rook',.25,3.6,'Naomi: Welcome aboard. Sato runs the deck. Sato, he’s on your turret.'),
   line('rook',3.85,7.25,'Naomi: We lost our scout in the ambush. The others ran for the belt.'),
   line('deck-chief',7.5,10.9,'Sato, Deck Chief: Two damaged Bison-2s inbound. Keep their approach clear.'),
   line('mechanic',11.15,15.55,'Mechanic: I’ve got your Rift-3 and both Bisons. I’ll get all three flying.')
  ],
  resoluteContact5:[
   line('rook',.1,2.45,'Naomi: Contacts on scope. Here they come.')
  ],
  resoluteContact6:[
   line('rook',.1,2.55,'Naomi: Heads up, more is coming.')
  ],
  resoluteContact7:[
   line('rook',.1,2.55,'Naomi: Another group to the north. Stay on that gun.')
  ],
  resoluteContact8:[
   line('rook',.1,2.6,'Naomi: Three contacts. They’re hiding behind the rocks.')
  ],
  turretFight:[
   line('mechanic',.16,3.76,'Mechanic: She was built to explore New Sol. Never meant for combat.'),
   line('rook',4.03,5.31,'Naomi: Can you keep her flying?'),
   line('mechanic',5.58,10.18,'Mechanic: Parts are cheap. Mercs and freedom fighters keep spares everywhere.')
  ],
  bisonCover:[
   line('resolute-one',.1,3,'Pegasus Fighter 1: Bison One clear of the deck. I’m with you, Rider.')
  ],
  bisonFighting:[
   line('resolute-one',.2,2.9,'Pegasus Fighter 1: They’re on my tail. I can’t shake them.'),
   line('rook',3.12,6.2,'Naomi: Cover Bison One. Four more are coming for Resolute.')
  ],
  repairReady:[
   line('mechanic',.25,3.65,'Mechanic: All three fighters are green. Your Rift-3 is ready, Rider.'),
   line('deck-chief',3.9,6.8,'Sato, Deck Chief: Launch lane clear. You and both Bisons are good to go.')
  ],
  wrecks:[
   line('resolute-one',.4,2.85,'Pegasus Fighter 1: Rift Rider, I’ve got your left.'),
   line('resolute-two',3.05,5.7,'Pegasus Fighter 2: On your right. Repairs are holding.'),
   line('resolute-one',5.9,9.5,'Pegasus Fighter 1: Wrecks dead ahead. Those are Navy markings.'),
   line('rook',9.7,13.2,'Naomi: Expedition ships. Some made it into the belt.'),
   line('bishop',13.45,16.9,'Bishop: Take the gaps. Follow their beacon.')
  ],
  cave:[
   line('bishop',.2,3.98,'Bishop: Rift Rider, pull back. Pegasus can’t fit. Wait while I call for reinforcements.'),
   line('contractor',4.18,6.5,'Rift Rider: I’m going in.','serious'),
   line('resolute-two',6.66,7.86,'Pegasus Fighter 2: Right behind you.')
  ],
  cache:[
   line('resolute-two',.3,4.25,'Pegasus Fighter 2: Forty unmanned fighters. Some are still clamped to the spars.'),
   line('rook',4.45,8.1,'Naomi: Clear the first bank, then move up to the second.')
  ],
  rally:[
   line('rook',.1,3.6,'Naomi: We’ve found the patrol. The Varuk are falling back to their hideout.'),
   line('varuk',3.8,6.75,'Varuk Commander: Advance ships, rally on my signal.'),
   line('bishop',6.95,11,'Bishop: All wings, form on Rift Rider. That’s your official callsign now, kid.'),
   line('contractor',11.2,13.8,'Rift Rider: On my wing.','grin')
  ],
  corvetteSupport:[
   line('resolute-one',.25,3.65,'Pegasus Fighter 1: More fighters coming through the gate. Watch your flank.')
  ],
  wingFight:[
   line('resolute-one',.2,3.92,'Pegasus Fighter 1: Bishop, I thought we retired the Rift-3. Rider’s still keeping up.'),
   line('bishop',4.2,8.05,'Bishop: Most of them. Once New Sol was established, we built the Bison.'),
   line('resolute-two',8.35,10.5,'Pegasus Fighter 2: Save it for the debrief. I’m on Rider’s wing.')
  ],
  stargate:[
   line('resolute-two',.25,3.85,'Pegasus Fighter 2: Corvette’s down. The gate’s unfinished, but it’s still launching fighters.'),
   line('rook',4.05,8.5,'Naomi: That’s the invasion fleet’s gate. Keep the fighters busy. I’ll crack the shield.')
  ],
  gateSupport:[
   line('rook',.25,2.55,'Naomi: Shield’s down. Take your shot.'),
   line('bishop',2.8,6.1,'Bishop: Pegasus wing, you’re clear to come in.')
  ],
  gateArrival:[
   line('resolute-one',.25,3.2,'Pegasus Fighter 1: Three in formation, Rider. Resolute is backing us up.')
  ],
  gateCleanup:[
   line('resolute-one',.25,3.2,'Pegasus Fighter 1: Gate’s down. Clear the remaining fighters.')
  ],
  home:[
   line('rook',.25,4.3,'Naomi: They’ve stopped rallying. The ships coming in are turning back.'),
   line('bishop',4.55,8.5,'Bishop: New Sol holds. Bring our people home, Rift Rider.'),
   line('contractor',8.75,11,'Rift Rider: On my way.','relaxed','helmet-off')
  ],
  homeDock:[
   line('bishop',1.0,3.9,'Bishop: Pegasus has you on approach. Port lift is clear.'),
   line('bishop',8.05,10.25,'Bishop: Welcome home, Rift Rider.')
  ]
 };
 const portraitForCue=cue=>cue.speaker==='contractor'?(faces[cue.expression??'relaxed']):
  cue.speaker==='resolute-one'?pegasusOne:cue.speaker==='resolute-two'?pegasusTwo:
  cue.speaker==='varuk'?art.varuk:cue.speaker==='bishop'?art.bishop:cue.speaker==='mechanic'?art.mechanic:null;
 const expressions=Object.fromEntries(Object.entries(faces).map(([key,asset])=>[key,asset.file]));
 const preview=()=>{
  const events=Object.entries(faces).map(([expression,a],i)=>({id:'arcade-pilot-'+expression,type:'dialogue',speaker:'contractor',expression,text:['I’m ready when you are.','Well, this should be fun.','Ha! I owe you one.','Piece of cake.','Whoa. That’s a big ship.','That beacon’s moving?','All right. Stay with me.','Get our people clear.'][i],at:i*2.7,duration:2.45}));
  events.push({id:'arcade-varuk-rally',type:'dialogue',speaker:'varuk',expression:'neutral',text:'Advance ships, rally on my signal.',at:21.6,duration:3});
  return {id:'arcade-comms-preview',title:'Arcade: Contractor and Varuk comms',revision:1,kind:'intercom',cast:{contractor:{name:'Contractor',art:faces.relaxed.file,voice:'Contractor',expressions},varuk:{name:'Varuk Commander',art:art.varuk.file,voice:'Varuk Commander'}},events};
 };
 for(const scene of Object.values(scenes)){scene.forEach(Object.freeze);Object.freeze(scene);}
 window.RiftArcadeStory=Object.freeze({faces:Object.freeze(faces),archivedFaces:Object.freeze(archivedFaces),previousCockpitFaces:Object.freeze(previousCockpitFaces),intercomPortrait,portraitForCue,art:Object.freeze(art),scenes:Object.freeze(scenes),preview});
})();
