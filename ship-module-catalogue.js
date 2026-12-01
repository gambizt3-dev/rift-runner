'use strict';
((root)=>{
 const module=(name,group,art,alt)=>Object.freeze({name,group,art:'./'+art,alt});
 const modules=Object.freeze({
  'stock-thruster':module('Stock Thruster','Drive','shop-stock-thruster.webp','Teal engine nozzle in a steel cylinder'),
  'test-thruster':module('Test Thruster','Drive','shop-test-thruster.webp','Compact test thruster with an exposed engine body'),
  'surge-7-thruster':module('Surge-7 Thruster','Drive','shop-surge-7-thruster.webp','High-output thruster with a reinforced exhaust collar'),
  'weifer-he3-core':module('Weifer He3 Generator','Generator','weifer-he3-core.webp','Weifer power generator with visible induction hardware'),
  'weifer-he3-core-mk2':module('Weifer He3 Generator Mk II','Generator','shop-weifer-mk2.webp','Weifer generator with a purple induction chamber'),
  'weifer-he3-core-mk3':module('Weifer He3 Generator Mk III','Generator','shop-weifer-mk3.webp','Heavily armoured Weifer generator'),
  'kestrel-h20-reserve-cell':module('Kestrel H20 He3 Storage Cell','Reserve','kestrel-h20-cell.webp','Compact Kestrel battery module'),
  'kestrel-h30-reserve-cell':module('Kestrel H30 He3 Storage Cell','Reserve','shop-kestrel-h30.webp','Amber storage windows in a reinforced Kestrel battery'),
  blaster:module('Sterling C.32 Laser','Weapon','sterling-module.webp','Compact Sterling laser housing'),
  ballistic:module('A-Alkine Ballistic Repeater','Weapon','alkine-module.webp','A-Alkine weapon housing'),
  ak77:module('AK77 Gatling Ballistic','Weapon','ak77-module.webp','Rotary AK77 game weapon'),
  'sparrow-s2':module('Sparrow S2 Gimbal Laser','Weapon','sparrow-s2-gimbal-laser.webp','Dark gimbal laser with a green lens'),
  'aegis-s3':module('Aegis S-3 Shield Generator','Shield','shop-aegis-s3.webp','Teal field emitter in a rectangular protective case'),
  'rifter-engine':module('Rifter Engine','Drive','shop-stock-thruster.webp','Rifter drive using shared thruster reference art'),
  'rifter-regenerator':module('Rifter Regenerator','Generator','weifer-he3-core.webp','Rifter generator using shared induction hardware art'),
  'rifter-cell':module('Rifter Cell','Reserve','kestrel-h20-cell.webp','Rifter storage using shared reserve cell art'),
  'rifter-shield':module('Rifter Shield','Shield','shop-aegis-s3.webp','Rifter shield using shared emitter art'),
  'hauler-drive':module('Hauler Drive','Drive','module-hauler-drive.webp','Industrial thruster with orange reinforcement rails'),
  'carrier-main-drive':module('Pegasus Sublight Drive','Drive','module-carrier-main-drive.webp','Navy carrier engine with teal exhaust outlets'),
  'bifrost-main-drive':module('Bifrost Sublight Drive','Drive','module-bifrost-main-drive.webp','Bronze-and-plum engine with a violet exhaust collar'),
  'capital-hyperdrive':module('Fleet Hyperdrive','Drive','module-capital-hyperdrive.webp','Armored jump-drive body with concentric glowing rings'),
  'carrier-he3-plant':module('Carrier He3 Power Plant','Generator','module-carrier-he3-plant.webp','Armored naval generator with teal induction windows'),
  'carrier-he3-bank':module('Carrier He3 Reserve Bank','Reserve','module-carrier-he3-bank.webp','Large storage bank with amber cell windows'),
  'carrier-deflector':module('Carrier Deflector','Shield','module-carrier-deflector.webp','Blue field emitters inside a navy guard'),
  'corvette-keel-drive':module('Keel Drive','Drive','module-corvette-keel-drive.webp','Resolute drive with ivory rails and cyan exhaust'),
  'corvette-keel-he3-generator':module('Keel He3 Generator','Generator','module-corvette-keel-he3-generator.webp','Navy power unit with twin induction windows'),
  'corvette-keel-reserve-cell':module('Keel Reserve Cell','Reserve','module-corvette-keel-reserve-cell.webp','Naval storage block with blue-green status windows'),
  'corvette-twin-s4':module('Twin S4 Turret','Weapon','module-corvette-twin-s4.webp','Low naval turret with two separate prongs'),
  'reactive-shield':module('Reactive Shield','Shield','module-reactive-shield.webp','Luminous blue Reactive Shield system'),
  'astral-shield':module('Astral Shield','Shield','module-astral-shield.webp','Gold hexagonal Astral Shield system'),
  'frigate-drive':module('Frigate Drive','Drive','module-frigate-drive.webp','Heavy industrial engine with a reinforced exhaust bell'),
  'frigate-he3-generator':module('Frigate He3 Generator','Generator','module-frigate-he3-generator.webp','Frigate power module with a glowing induction chamber'),
  'frigate-reserve-cell':module('Frigate Reserve Cell','Reserve','module-frigate-reserve-cell.webp','Industrial power bank with caged amber status cells'),
  'frigate-shield-generator':module('Frigate Shield Generator','Shield','module-frigate-shield-generator.webp','Frigate shield emitter with a faceted blue window'),
  'crosswind-broadside':module('Crosswind Broadside','Weapon','module-crosswind-broadside.webp','Wide teal housing for the Crosswind broadside'),
  'red-grin-broadside':module('Red Grin Broadside Cannons','Weapon','module-red-grin-broadside.webp','Dark red armored broadside array'),
  'hammerdrive-v1':module('Hammerdrive V-1','Drive','module-hammerdrive-v1.webp','Salvaged thruster with a heavy amber exhaust collar'),
  'blackwake-gimbal':module('Blackwake Gimbal Turret','Weapon','blackwake-gimbal-turret.webp','Weathered Blackwake turret with orange highlights'),
  'repillian-twinbeam':module('Repillian Twinbeam','Weapon','vandul-twinbeam-module.webp','Violet twinbeam emitters in a curved alien housing'),
  'repillian-phase-drive':module('Repillian Scout Drive','Drive','module-repillian-phase-drive.webp','Dark alien drive with a violet exhaust ring'),
  'repillian-lattice-core':module('Repillian Lattice Core','Generator','module-repillian-lattice-core.webp','Violet power crystals protected by black spines')
 });
 const entry=(id,note,state='existing',quantity=1)=>Object.freeze({id,note,state,quantity});
 const ship=(name,craft,parts,note='')=>Object.freeze({name,craft,parts:Object.freeze(parts),note});
 const mkSystems=(fighter=true)=>[
  entry('stock-thruster','Standard drive option.','compatible'),
  entry('weifer-he3-core','Standard generator option.','compatible'),
  entry('kestrel-h20-reserve-cell','Standard He3 storage option.','compatible'),
  ...(fighter?[entry('aegis-s3','Optional; not installed by this catalogue.','compatible')]:[])
 ];
 const navyPower=()=>[
  entry('carrier-he3-plant','Proposed carrier-scale hardware for the existing power system.','concept'),
  entry('carrier-he3-bank','Proposed carrier-scale hardware for the existing reserves.','concept'),
  entry('carrier-deflector','Proposed equipment design; no new defensive behaviour.','concept')
 ];
 const frigateSystems=()=>[
  entry('frigate-drive','Crosswind-class drive.','reference'),
  entry('frigate-he3-generator','Shared Crosswind-class generator.','reference'),
  entry('frigate-reserve-cell','Shared Crosswind-class storage.','reference'),
  entry('frigate-shield-generator','Shared Crosswind-class shield module.','reference')
 ];
 const ships=Object.freeze({
  'rift-fighter':ship('Rift-3 Fighter','Player fighter',[...mkSystems(),entry('blaster','Standard Size 3 laser option.','compatible'),entry('ballistic','Standard Size 3 ballistic option.','compatible'),entry('ak77','Compatible Size 3 alternative.','compatible')],'Reference equipment. Your individual fitted modules are shown in the Hangar.'),
  'stocky-light-fighter':ship('Bison-2 Light Fighter','Player fighter',[...mkSystems(),entry('sparrow-s2','The Bison comes with two Size 2 gimbal lasers.','existing',2)],'Twin wing mounts; no Size 3 nose gun.'),
  'bastion-9':ship('Swift-2 Fleet Fighter','Player fighter',[...mkSystems(),entry('sparrow-s2','The Swift comes with two Size 2 gimbal lasers.','existing',2)],'Twin wing mounts; no Size 3 nose gun.'),
  'civilian-freighter':ship('Civilian Freighter','Player cargo vessel',[entry('hauler-drive','Standard cargo loaner drive.'),entry('weifer-he3-core','Standard cargo loaner generator.'),entry('kestrel-h20-reserve-cell','Standard cargo loaner storage.')],'The cargo loaner remains unarmed.'),
  pegasus:ship('Pegasus','Sol Republic Navy carrier',[entry('carrier-main-drive','Proposed hardware for Pegasus’s existing sublight drive.','concept'),entry('capital-hyperdrive','Shared fleet drive in the capital-ship flight test.','test'),...navyPower()]),
  bifrost:ship('Bifrost','Sol Republic Navy carrier',[entry('bifrost-main-drive','Proposed Bifrost-specific hardware with bronze and plum casing.','concept'),...navyPower()],'The visual design is separate from the existing carrier systems and controls.'),
  resolute:ship('Resolute · RN:002','Corvette',[entry('corvette-keel-drive','Listed Corvette engine.','reference'),entry('corvette-keel-he3-generator','Listed Corvette generator.','reference'),entry('corvette-keel-reserve-cell','Listed Corvette storage.','reference'),entry('corvette-twin-s4','The RN:002 equipment bench uses four detachable mounts.','test',4),entry('reactive-shield','Inner-layer shield in the Resolute flight test.','test'),entry('astral-shield','Outer-layer shield in the Resolute flight test.','test'),entry('capital-hyperdrive','Shared fleet drive in the capital-ship flight test.','test')],'Base, civilian and navy paint variants share the same equipment reference.'),
  crosswind:ship('Crosswind','Free People frigate',[...frigateSystems(),entry('crosswind-broadside','Existing broadside in the capital-ship flight test.','test'),entry('capital-hyperdrive','Shared fleet drive in the capital-ship flight test.','test')]),
  'crosswind-civilian':ship('Crosswind Civilian','Civilian flight-deck frigate',frigateSystems(),'Older unarmed hull. Separate ship ID from Crosswind.'),
  'red-grin':ship('Red Grin','Pirate frigate',[...frigateSystems(),entry('red-grin-broadside','Red Grin replaces the standard broadside with its own cannon array.','test')]),
  blackwake:ship('Blackwake','Pirate freighter',[entry('hammerdrive-v1','Blackwake’s installed patrol and surge drive.'),entry('weifer-he3-core','Modified utility generator.'),entry('kestrel-h20-reserve-cell','Matched port and starboard reserve cells.','existing',2),entry('blackwake-gimbal','Existing aft weapon mount.')]),
  'repillian-scout':ship('Repillian Scout','Hostile scout',[entry('repillian-phase-drive','Proposed housing for the scout’s existing flight system.','concept'),entry('repillian-lattice-core','Proposed alien power system visual.','concept'),entry('repillian-twinbeam','Existing scout weapon concept art.')])
 });
 // Fit identifiers are separate from purchase, tuning and saved ownership.
 // Owner-provided slots are exact: an empty slot must never fabricate a module.
 const defaults=Object.freeze(Object.fromEntries(Object.entries({
  'rift-fighter':['stock-thruster','weifer-he3-core','kestrel-h20-reserve-cell','blaster','ballistic'],
  'stocky-light-fighter':['stock-thruster','weifer-he3-core','kestrel-h20-reserve-cell','sparrow-s2','sparrow-s2'],
  'bastion-9':['stock-thruster','weifer-he3-core','kestrel-h20-reserve-cell','sparrow-s2','sparrow-s2'],
  'civilian-freighter':['hauler-drive','weifer-he3-core','kestrel-h20-reserve-cell'],
  pegasus:['carrier-main-drive','carrier-he3-plant','carrier-he3-bank'],
  bifrost:['bifrost-main-drive','carrier-he3-plant','carrier-he3-bank'],
  resolute:['corvette-keel-drive','corvette-keel-he3-generator','corvette-keel-reserve-cell','corvette-twin-s4'],
  crosswind:['frigate-drive','frigate-he3-generator','frigate-reserve-cell','crosswind-broadside'],
  'crosswind-civilian':['frigate-drive','frigate-he3-generator','frigate-reserve-cell'],
  'red-grin':['frigate-drive','frigate-he3-generator','frigate-reserve-cell','red-grin-broadside'],
  blackwake:['hammerdrive-v1','weifer-he3-core','kestrel-h20-reserve-cell','blackwake-gimbal'],
  'repillian-scout':['repillian-phase-drive','repillian-lattice-core','repillian-lattice-core','repillian-twinbeam']
 }).map(([id,ids])=>[id,Object.freeze(ids)])));
 const slots=['drive','generator','storage','primary','secondary','shield','secondaryShield','jump'];
 function flightLoadout(id,fit,spec={},equipment={}){
  const hull=id==='winged'?'rift-fighter':id,ship=Object.hasOwn(ships,hull)?ships[hull]:null;
  if(!ship)return null;
  const ids=fit??{...Object.fromEntries(slots.map((slot,i)=>[slot,defaults[hull][i]])),...equipment};
  const result=Object.fromEntries(slots.flatMap(slot=>{
   const part=ids[slot],definition=Object.hasOwn(modules,part)?modules[part]:null;
   return definition?[[slot,Object.freeze({id:part,...definition,spec:spec[slot]??null})]]:[];
  }));
  return Object.freeze({hull,name:ship.name,...result});
 }
 const arcadeRepairPod=Object.freeze({assetId:'arcade.repair-pod',name:'Rifter Repair Pod',path:'./serein-prop-small-crate.webp',behavior:'Arcade only · restores all hull HP on contact.'});
 const api=Object.freeze({modules,ships,flightLoadout,arcadeRepairPod,getShip:id=>Object.hasOwn(ships,id)?ships[id]:null,getModule:id=>Object.hasOwn(modules,id)?modules[id]:null});
 if(typeof exports==='object')exports.ShipModuleCatalogue=api;else root.RiftShipModuleCatalogue=api;
})(typeof window==='object'?window:globalThis);
