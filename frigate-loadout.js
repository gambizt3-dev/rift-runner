'use strict';
(() => {
 const hull=window.RiftFrigateHulls?.crosswind, variants=window.RiftFrigateVariants;
 if(!hull||!variants)return;
 const variant=new URLSearchParams(location.search).get('vessel')==='red-grin'?variants.redGrin:variants.crosswind;
 const name=document.getElementById('frigate-name');
 name.textContent=variant.name;
 document.getElementById('frigate-top-label').textContent=variant.name+' · Top view';
 document.title=variant.name+' · Frigate Loadout · Rift Runner';
 document.getElementById('frigate-affiliation').textContent=variant.affiliation;
 document.getElementById('frigate-class').textContent=hull.classLabel+(variant.id==='crosswind'?' · Captain Nessa Rourke':'');
 const art=document.getElementById('frigate-art');art.src=variant.art??hull.art;art.alt=variant.name+' top view';
 const gallery=document.getElementById('frigate-module-gallery'),catalogue=window.RiftShipModuleCatalogue;
 if(gallery)gallery.href='./ship-modules.html?ship='+variant.id;
 const arts={engine:'frigate-drive',generator:'frigate-he3-generator',storage:'frigate-reserve-cell',
  weapons:variant.id==='red-grin'?'red-grin-broadside':'crosswind-broadside',shield:'frigate-shield-generator'};
 for(const node of document.querySelectorAll('[data-slot]')){
  const item=catalogue?.getModule(arts[node.dataset.slot]);
  node.textContent=item?.name??variant.loadout[node.dataset.slot]??'Not configured';
  if(item){
   const img=document.createElement('img');img.className='module-slot-art';img.src=item.art;img.alt='';
   img.width=160;img.height=90;img.loading='lazy';img.decoding='async';node.prepend(img);
  }
 }
})();