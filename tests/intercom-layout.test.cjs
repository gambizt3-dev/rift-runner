const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.env.RIFT_INTERCOM_ROOT||path.join(__dirname,'..'));
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const pages={
 'index.html':['landing-request-radio','supply-pilot-call','supply-dockmaster-call','docking-comms','wing-radio','serein-escort-radio','serein-leena-traffic'],
 'carrier.html':['bishop-incoming-call'],
 'fleet-space-beta.html':['dock-radio']
};
test('every gameplay radio HUD shares one fixed card and square portrait footprint',()=>{
 const css=read('intercom.css');
 const rules=[...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)].map(([,selector,declarations])=>({selector,declarations}));
 const card=rules.find(r=>r.declarations.includes('grid-template-columns:var(--rift-comms-portrait)'));
 const face=rules.find(r=>r.declarations.includes('aspect-ratio:1'));
 assert.match(card.declarations,/width:min\(var\(--rift-comms-width\), calc\(100% - 24px\)\)/);
 assert.match(card.declarations,/height:calc\(var\(--rift-comms-portrait\) \+ 16px\)/);
 for(const rule of ['width:var(--rift-comms-portrait)','height:var(--rift-comms-portrait)','object-fit:cover'])assert.ok(face.declarations.includes(rule),rule);
 for(const [file,ids] of Object.entries(pages)){
  const html=read(file);
  assert.match(html,/<link rel="stylesheet" href="\.\/intercom\.css\?v=1">/);
  for(const id of ids){
   assert.ok(card.selector.includes('#'+id),id);
   assert.ok(face.selector.includes('#'+id),id);
   const aside=html.match(new RegExp('<aside[^>]+id="'+id+'"[^>]*>'))?.[0];
   assert.match(aside,/\bhidden\b/,id+' starts hidden');
  }
 }
 assert.match(face.selector,/#serein-escort-portrait,#serein-player-portrait/);
 assert.ok(!css.includes('hangar-mission-call')&&!css.includes('stage-portrait'),'in-person dialogue and authoring canvas are not resized');
});
