'use strict';
(()=>{
 const catalogue=window.RiftShipModuleCatalogue;
 const select=document.getElementById('module-ship'),list=document.getElementById('module-list'),summary=document.getElementById('module-summary'),heading=document.getElementById('module-heading');
 if(!catalogue||!select||!list||!summary||!heading)return;
 const statuses={existing:'Existing equipment',compatible:'Compatible option',test:'Flight test',reference:'Equipment reference',concept:'Provisional concept'};
 for(const [id,ship] of Object.entries(catalogue.ships)){
  const option=document.createElement('option');
  option.value=id;option.textContent=ship.name;select.append(option);
 }
 function text(tag,className,value){
  const el=document.createElement(tag);
  if(className)el.className=className;
  el.textContent=value;
  return el;
 }
 function preview(module,ref){
  const row=document.createElement('li');row.className='module-card';
  const art=document.createElement('img');art.src=module.art;art.alt=module.alt;art.width=320;art.height=180;art.loading='lazy';art.decoding='async';
  row.append(art,text('p','module-group',module.group),text('h3','',module.name+(ref?.quantity>1?' ×'+ref.quantity:'')));
  if(ref){row.append(text('p','state',statuses[ref.state]),text('p','',ref.note));}
  return row;
 }
 function render(id){
  const ship=catalogue.getShip(id);
  heading.textContent=ship?ship.name:'All module artwork';
  summary.textContent=ship?(ship.craft+(ship.note?' · '+ship.note:'')):Object.keys(catalogue.modules).length+' module illustrations';
  const rows=ship?ship.parts.map(ref=>preview(catalogue.getModule(ref.id),ref)):Object.values(catalogue.modules).map(module=>preview(module));
  list.replaceChildren(...rows);
 }
 const requested=new URLSearchParams(window.location.search).get('ship');
 if(catalogue.getShip(requested))select.value=requested;
 select.addEventListener('change',()=>render(select.value));
 render(select.value);
})();
