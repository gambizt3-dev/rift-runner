'use strict';
(()=>{
 const assets=window.RiftUnallocatedAssets;
 const list=document.getElementById('unallocated-assets'), search=document.getElementById('asset-search');
 const status=document.getElementById('asset-results');
 const labels={audio:'Audio',image:'Image',video:'Video',other:'File'};
 function render(){
  const q=search.value.trim().toLowerCase();
  const results=(assets??[]).filter(a=>[a.id,a.title,labels[a.kind],a.file,a.note,'Not yet allocated'].some(s=>s?.toLowerCase().includes(q)));
  status.textContent=!assets?'Archive could not load.':results.length?results.length+' asset'+(results.length===1?'':'s'):
   q?'No assets match.':'No unallocated assets have been added yet.';
  list.replaceChildren();
  for(const asset of results){
   if(!asset.sourceOnly&&!/^[a-z0-9][a-z0-9_. -]*$/i.test(asset.file??''))continue;
   const li=document.createElement('li'), name=document.createElement('strong'), meta=document.createElement('small');
   const path='./assets/unallocated/'+encodeURIComponent(asset.file);
   li.dataset.assetId=asset.id;
   name.textContent=asset.title;
   meta.className='asset-meta';meta.textContent=asset.id+' · Not yet allocated · '+(labels[asset.kind]??labels.other);
   li.append(name,meta);
   if(asset.note){const note=document.createElement('p');note.textContent=asset.note;li.append(note);}
   if(asset.sourceOnly){list.append(li);continue;}
   const tag={audio:'audio',image:'img',video:'video'}[asset.kind];
   if(tag){
    const player=document.createElement(tag);
    if(tag==='img'){player.alt=asset.title;player.loading='lazy';}
    else{player.controls=true;player.preload='none';player.setAttribute('aria-label',asset.title);}
    player.src=path;li.append(player);
   }else{
    const file=document.createElement('a');file.href=path;file.download='';file.textContent='Download '+asset.file;li.append(file);
   }
   list.append(li);
  }
 }
 search.addEventListener('input',render);
 render();
})();
