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
  sato:{id:'NPC29',file:dir+'sato-deck-control.webp',name:'Sato, Deck Chief · Resolute deck control intercom'},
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
 const recorded=(id,file,inPoint,outPoint)=>Object.freeze({id,file,inPoint,outPoint});
 const line=(speaker,start,end,text,expression,portrait,recording)=>({speaker,start,fade:end-.25,end,text,expression,portrait,recording});
 const scenes={
  opening:[
   line('bishop',.4,5.85,'Bishop: Pilot, an unknown ship entered New Sol. Our northbound patrol went silent.',undefined,undefined,recorded('ARC-VO-01','arcade-audio/ARC-VO-01.mp3',.06,5.45)),
   line('contractor',6.05,7.95,'Pilot: What’s the job?','focused',undefined,recorded('ARC-VO-02','arcade-audio/ARC-VO-02.mp3',.125,1.438)),
   line('bishop',8.15,13.1,'Bishop: Navy wings are tied up. You’re on contract. Follow the patrol’s last beacon.',undefined,undefined,recorded('ARC-VO-03','arcade-audio/ARC-VO-03.mp3',.045,4.89)),
   line('contractor',13.3,16.5,'Pilot: All right. Let’s get it over and done with.','serious',undefined,recorded('ARC-VO-04','arcade-audio/ARC-VO-04.mp3',.17,3.115))
  ],
  scout:[
   line('contractor',.4,3.5,'Pilot: A piece of cake.','grin',undefined,recorded('ARC-VO-05','arcade-audio/ARC-VO-05.mp3',.045,1.38)),
   line('bishop',3.8,7.2,'Bishop: Keep moving! More contacts dead ahead!',undefined,undefined,recorded('ARC-VO-06','arcade-audio/ARC-VO-06.mp3',.07,2.66))
  ],
  mayday:[
   line('rook',.45,4.75,'Naomi: Mayday, this is Resolute. Three hostiles inbound. No fighter cover.',undefined,undefined,recorded('ARC-VO-07','arcade-audio/ARC-VO-07.mp3',0.035,4.1)),
   line('contractor',4.9,7.4,'Pilot: I’m on it.','focused',undefined,recorded('ARC-VO-08','arcade-audio/ARC-VO-08.mp3',0.114,0.916)),
   line('bishop',7.6,11.65,'Bishop: Pilot, you’re their only backup. Break up that attack now!',undefined,undefined,recorded('ARC-VO-09','arcade-audio/ARC-VO-09.mp3',.05,4.02))
  ],
  rescueArrival:[
   line('rook',0.850,4.430,'Naomi: Wait. One Rift-3? You’re the reinforcements?',undefined,undefined,recorded('ARC-VO-53','arcade-audio/ARC-VO-53.mp3',0.037,3.491))
  ],
  rescueFight:[
   line('rook',.15,4.61,'Naomi: I asked for the Bison fighters. We barely fly Rift-3s anymore.',undefined,undefined,recorded('ARC-VO-54','arcade-audio/ARC-VO-54.mp3',0.075,4.395)),
   line('contractor',4.88,6.54,'Pilot: Mine still flies.','serious',undefined,recorded('ARC-VO-55','arcade-audio/ARC-VO-55.mp3',0.177,1.727))
  ],
  boarding:[
   line('rook',0.400,5.000,'Naomi: Dock with us and take the forward turret. We’ll patch your fighter.',undefined,undefined,recorded('ARC-VO-10','arcade-audio/ARC-VO-10.mp3',0.015,3.494))
  ],
  boardCutaway:[
   line('contractor',2.750,5.200,'Pilot: Chief, hurry up with my ship.','grin',undefined,recorded('ARC-VO-11','arcade-audio/ARC-VO-11.mp3',0.047,1.996)),
   line('mechanic',5.400,7.670,'Mechanic: Go. I’ll get her flying.',undefined,undefined,recorded('ARC-VO-12','arcade-audio/ARC-VO-12.mp3',0.084,1.868)),
   line('deck-chief',8.160,10.680,'Sato, Deck Chief: Forward turret. Through that hatch.',undefined,undefined,recorded('ARC-VO-13','arcade-audio/ARC-VO-13.mp3',0.086,2.137))
  ],
  repair:[
   line('rook',0.250,3.600,'Naomi: Welcome aboard. Sato runs the deck. Sato, he’s on your turret.',undefined,undefined,recorded('ARC-VO-14','arcade-audio/ARC-VO-14.mp3',0.033,4.487)),
   line('rook',3.85,7.25,'Naomi: We lost our scout in the ambush. The others ran for the belt.',undefined,undefined,recorded('ARC-VO-15','arcade-audio/ARC-VO-15.mp3',0.152,3.901)),
   line('deck-chief',7.5,10.9,'Sato, Deck Chief: Two damaged Bison-2s inbound. Keep their approach clear.',undefined,undefined,recorded('ARC-VO-16','arcade-audio/ARC-VO-16.mp3',0.158,3.566)),
   line('mechanic',11.15,15.55,'Mechanic: I’ve got your Rift-3 and both Bisons. I’ll get all three flying in no time.',undefined,undefined,recorded('ARC-VO-17','arcade-audio/ARC-VO-17.mp3',0.083,4.548))
  ],
  resoluteContact5:[
   line('rook',.1,2.45,'Naomi: Contacts on scope! Here they come!',undefined,undefined,recorded('ARC-VO-18','arcade-audio/ARC-VO-18.mp3',0.087,2.150))
  ],
  resoluteContact6:[
   line('rook',.1,2.55,'Naomi: Heads up, more is coming.',undefined,undefined,recorded('ARC-VO-19','arcade-audio/ARC-VO-19.mp3',0.024,1.662))
  ],
  resoluteContact7:[
   line('rook',.1,2.55,'Naomi: Another group to the north. Stay on that gun.',undefined,undefined,recorded('ARC-VO-20','arcade-audio/ARC-VO-20.mp3',0.075,2.715))
  ],
  resoluteContact8:[
   line('rook',.1,2.6,'Naomi: Three contacts. They’re hiding behind the rocks.',undefined,undefined,recorded('ARC-VO-21','arcade-audio/ARC-VO-21.mp3',0.09,3.076))
  ],
  turretFight:[
   line('mechanic',0.160,4.765,'Mechanic: She was built to explore New Sol. Never meant for combat.',undefined,undefined,recorded('ARC-VO-56','arcade-audio/ARC-VO-56.mp3',0,4.445)),
   line('rook',5.035,6.731,'Naomi: Can you keep her flying?',undefined,undefined,recorded('ARC-VO-57','arcade-audio/ARC-VO-57.mp3',0.03,1.566)),
   line('mechanic',7.001,11.679,'Mechanic: Affirmative. Parts are cheap. Mercs and freedom fighters keep spares everywhere.',undefined,undefined,recorded('ARC-VO-58','arcade-audio/ARC-VO-58.mp3',0.082,4.6))
  ],
  bisonCover:[
   line('resolute-one',.1,3,'Pegasus Fighter 1: Bison One clear of the deck. I’m with you.',undefined,undefined,recorded('ARC-VO-22','arcade-audio/ARC-VO-22.mp3',0.069,2.791))
  ],
  bisonFighting:[
   line('resolute-one',.2,2.9,'Pegasus Fighter 1: Varuk fighters on my tail. I can’t shake them.',undefined,undefined,recorded('ARC-VO-23','arcade-audio/ARC-VO-23.mp3',0.049,3.274)),
   line('rook',3.12,6.2,'Naomi: Cover Bison One. Four more Varuk fighters are coming for Resolute.',undefined,undefined,recorded('ARC-VO-24','arcade-audio/ARC-VO-24.mp3',0,3.999))
  ],
  repairReady:[
   line('mechanic',.25,3.65,'Mechanic: All three fighters are green. Your Rift-3 is ready.',undefined,undefined,recorded('ARC-VO-25','arcade-audio/ARC-VO-25.mp3',0.089,3.565)),
   line('deck-chief',3.9,6.8,'Sato, Deck Chief: Launch lane clear. You and both Bisons are good to go.',undefined,undefined,recorded('ARC-VO-26','arcade-audio/ARC-VO-26.mp3',0.105,3.581))
  ],
  wrecks:[
   line('resolute-one',.4,2.85,'Pegasus Fighter 1: I’ve got your left.',undefined,undefined,recorded('ARC-VO-27','arcade-audio/ARC-VO-27.mp3',0.074,1.184)),
   line('resolute-two',3.05,5.7,'Pegasus Fighter 2: On your right. Repairs are holding.',undefined,undefined,recorded('ARC-VO-28','arcade-audio/ARC-VO-28.mp3',0.031,2.258)),
   line('resolute-one',5.9,9.5,'Pegasus Fighter 1: Wrecks dead ahead. Those are Navy markings.',undefined,undefined,recorded('ARC-VO-29','arcade-audio/ARC-VO-29.mp3',0.094,3.016)),
   line('rook',9.7,13.2,'Naomi: Expedition ships. Some made it into the belt.',undefined,undefined,recorded('ARC-VO-30','arcade-audio/ARC-VO-30.mp3',0.08,4.267)),
   line('bishop',13.45,17.65,'Bishop: The Bison came after New Sol was founded. It’s our standard now.',undefined,undefined,recorded('ARC-VO-62','arcade-audio/ARC-VO-62.mp3',0.158,4.243)),
   line('bishop',17.95,21.2,'Bishop: Take the gaps. Follow their beacon.',undefined,undefined,recorded('ARC-VO-31','arcade-audio/ARC-VO-31.mp3',0.028,2.523))
  ],
  cave:[
   line('bishop',0.200,4.730,'Bishop: Pull back. Pegasus can’t fit. I’ll call for reinforcements.',undefined,undefined,recorded('ARC-VO-32','arcade-audio/ARC-VO-32.mp3',0.048,4.428)),
   line('contractor',4.930,7.250,'Pilot: I’m going in.','serious',undefined,recorded('ARC-VO-33','arcade-audio/ARC-VO-33.mp3',0.093,1.273)),
   line('resolute-two',7.410,8.691,'Pegasus Fighter 2: Right behind you.',undefined,undefined,recorded('ARC-VO-34','arcade-audio/ARC-VO-34.mp3',0.142,1.273))
  ],
  cache:[
   line('resolute-two',0.300,5.050,'Pegasus Fighter 2: Forty unmanned Varuk fighters. Some are still clamped to the spars.',undefined,undefined,recorded('ARC-VO-35','arcade-audio/ARC-VO-35.mp3',0.024,4.624)),
   line('rook',5.250,8.900,'Naomi: Clear the first bank, then move up to the second.',undefined,undefined,recorded('ARC-VO-36','arcade-audio/ARC-VO-36.mp3',0.075,3.191))
  ],
  rally:[
   line('rook',.1,4.6,'Naomi: Resolute picked up survivors from the patrol. They’re aboard.',undefined,undefined,recorded('ARC-VO-37','arcade-audio/ARC-VO-37.mp3',0.037,3.54)),
   line('varuk',4.85,7.8,'Varuk Commander: Advance ships, rally on my signal.',undefined,undefined,recorded('ARC-VO-38','arcade-audio/ARC-VO-38.mp3',0.077,3.172)),
   line('bishop',8,11.8,'Bishop: All wings, form on the Rift-3. The Varuk are falling back.',undefined,undefined,recorded('ARC-VO-39','arcade-audio/ARC-VO-39.mp3',0.085,4.29)),
   line('contractor',12,14.4,'Pilot: On my wing.','grin',undefined,recorded('ARC-VO-40','arcade-audio/ARC-VO-40.mp3',0.095,1.336))
  ],
  corvetteContact:[
   line('resolute-one',.15,2.65,'Pegasus Fighter 1: Varuk corvette, twelve o’clock!',undefined,undefined,recorded('ARC-VO-63','arcade-audio/ARC-VO-63.mp3',0.089,1.992))
  ],
  corvetteSupport:[
   line('resolute-one',.25,3.65,'Pegasus Fighter 1: Varuk fighters coming through the gate. Watch your flank.',undefined,undefined,recorded('ARC-VO-41','arcade-audio/ARC-VO-41.mp3',0,2.797))
  ],
  wingFight:[
   line('resolute-one',0.200,2.811,'Pegasus Fighter 1: Bishop, gate reinforcements confirmed.',undefined,undefined,recorded('ARC-VO-59','arcade-audio/ARC-VO-59.mp3',0.008,2.469)),
   line('bishop',3.081,5.855,'Bishop: Stay with the Rift-3. Cover his tail.',undefined,undefined,recorded('ARC-VO-60','arcade-audio/ARC-VO-60.mp3',0.056,2.68)),
   line('resolute-two',6.135,8.301,'Pegasus Fighter 2: Copy. I’m on his wing.',undefined,undefined,recorded('ARC-VO-61','arcade-audio/ARC-VO-61.mp3',0.064,2.08))
  ],
  stargate:[
   line('resolute-two',.25,3.85,'Pegasus Fighter 2: Varuk corvette’s down. The gate’s unfinished, but it’s still launching fighters.',undefined,undefined,recorded('ARC-VO-42','arcade-audio/ARC-VO-42.mp3',0,4.306)),
   line('rook',4.05,8.5,'Naomi: That’s the invasion fleet’s gate. Keep the fighters busy. I’ll crack the shield.',undefined,undefined,recorded('ARC-VO-43','arcade-audio/ARC-VO-43.mp3',0.014,4.613))
  ],
  gateSupport:[
   line('rook',.25,2.55,'Naomi: Shield’s down. Take your shot.',undefined,undefined,recorded('ARC-VO-44','arcade-audio/ARC-VO-44.mp3',0.09,2.076)),
   line('bishop',2.8,6.1,'Bishop: Pegasus wing, you’re clear to come in.',undefined,undefined,recorded('ARC-VO-45','arcade-audio/ARC-VO-45.mp3',0.062,2.381))
  ],
  gateArrival:[
   line('resolute-one',.25,3.2,'Pegasus Fighter 1: Three in formation. Resolute is backing us up.',undefined,undefined,recorded('ARC-VO-46','arcade-audio/ARC-VO-46.mp3',0.032,3.283))
  ],
  gateCleanup:[
   line('resolute-one',.25,3.2,'Pegasus Fighter 1: Gate’s down. Clear the remaining Varuk fighters.',undefined,undefined,recorded('ARC-VO-47','arcade-audio/ARC-VO-47.mp3',0.032,2.94))
  ],
  home:[
   line('rook',.25,4.3,'Naomi: The Varuk are turning back. The patrol survivors are ready to come home.',undefined,undefined,recorded('ARC-VO-48','arcade-audio/ARC-VO-48.mp3',0.014,4.909)),
   line('bishop',4.55,8.5,'Bishop: New Sol holds. You earned a name today. Rift Rider. Bring them home.',undefined,undefined,recorded('ARC-VO-49','arcade-audio/ARC-VO-49.mp3',0.159,6.21)),
   line('contractor',8.75,11,'Rift Rider: On my way.','relaxed','helmet-off',recorded('ARC-VO-50','arcade-audio/ARC-VO-50.mp3',0.054,1.248))
  ],
  homeDock:[
   line('bishop',1.000,4.363,'Bishop: Pegasus has you on approach. Port lift is clear.',undefined,undefined,recorded('ARC-VO-51','arcade-audio/ARC-VO-51.mp3',0.13,3.333)),
   line('bishop',10.000,12.294,'Bishop: Good to have you back, Rift Rider.',undefined,undefined,recorded('ARC-VO-52','arcade-audio/ARC-VO-52.mp3',0.04,2.174))
  ]
 };
 const portraitForCue=cue=>cue.speaker==='contractor'?(faces[cue.expression??'relaxed']):
  cue.speaker==='resolute-one'?pegasusOne:cue.speaker==='resolute-two'?pegasusTwo:
  cue.speaker==='varuk'?art.varuk:cue.speaker==='bishop'?art.bishop:cue.speaker==='mechanic'?art.mechanic:cue.speaker==='deck-chief'?art.sato:null;
 const expressions=Object.fromEntries(Object.entries(faces).map(([key,asset])=>[key,asset.file]));
 const preview=()=>{
  const events=Object.entries(faces).map(([expression,a],i)=>({id:'arcade-pilot-'+expression,type:'dialogue',speaker:'contractor',expression,text:['I’m ready when you are.','Well, this should be fun.','Ha! I owe you one.','Piece of cake.','Whoa. That’s a big ship.','That beacon’s moving?','All right. Stay with me.','Get our people clear.'][i],at:i*2.7,duration:2.45}));
  events.push({id:'arcade-varuk-rally',type:'dialogue',speaker:'varuk',expression:'neutral',text:'Advance ships, rally on my signal.',at:21.6,duration:3});
  return {id:'arcade-comms-preview',title:'Arcade: Contractor and Varuk comms',revision:1,kind:'intercom',cast:{contractor:{name:'Contractor',art:faces.relaxed.file,voice:'Contractor',expressions},varuk:{name:'Varuk Commander',art:art.varuk.file,voice:'Varuk Commander'}},events};
 };
 for(const scene of Object.values(scenes)){scene.forEach(Object.freeze);Object.freeze(scene);}
 window.RiftArcadeStory=Object.freeze({faces:Object.freeze(faces),archivedFaces:Object.freeze(archivedFaces),previousCockpitFaces:Object.freeze(previousCockpitFaces),intercomPortrait,portraitForCue,art:Object.freeze(art),scenes:Object.freeze(scenes),preview});
})();
