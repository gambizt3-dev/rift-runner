'use strict';
const from=new URLSearchParams(location.search).get('from');
const routes=new Map([['hangar','./index.html?hangar=carrier'],['pegasus','./index.html?hangar=carrier&vessel=rift-carrier'],['bifrost','./index.html?hangar=carrier&vessel=bifrost']]);
window.RiftRedGrinSortie.mount({solo:true,exitLabel:routes.has(from)?'Return to Hangar':'Main menu',onExit:()=>{location.href=routes.get(from)??'./';}});
