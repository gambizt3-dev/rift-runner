'use strict';
(()=>{
 const $=id=>document.getElementById(id),pfx='rift-runner.',profileKey=pfx+'pilot-profile.v1',generationKey=pfx+'character-generation.v1',sessionKey=pfx+'pilot-profile.unlocked.v1';
 const simple=['character-generation.v1','pilot-credits.v1','pilot-combat-assists.v1','selected-fighter.v1','fighter-fit.v1','engine-fit.v1','shield-fit.v1','mission-log.v1','starter-briefing.v1','fighter-parking-access.v1','squadron-formation.v1','company-duty.v1','corsair-wing.v1','wing-rendezvous.v1'];
 const allowed=k=>k.startsWith(pfx)&&(simple.includes(k.slice(pfx.length))||/^(?:hull-owned|ship-build|ship-active-gun|fighter-parking|solo-galaxy|intercom-event|bishop-intro-call|vale-clearance)\.v1(?:[.:][A-Za-z0-9_.:-]{1,140})?$/.test(k.slice(pfx.length)));
 const encode=new TextEncoder(),decode=new TextDecoder('utf-8',{fatal:true});
 const enc=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const dec=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
 const aes=secret=>crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt','decrypt']);
 const address=secret=>crypto.subtle.digest('SHA-256',secret).then(hex);
 const avatars={andy:'npc16',aya:'npc17',ellis:'npc18',nia:'npc19'};
 const status=$('transfer-status'),create=$('transfer-create'),form=$('transfer-import'),copy=$('transfer-copy');
 let output='';
 function current(){const raw=localStorage.getItem(profileKey);return raw===null?null:JSON.parse(raw);}
 function identity(p){
  if(!p||p.version!==2||typeof p.callsign!=='string'||p.callsign.length>24||!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,23}$/u.test(p.callsign))throw Error('This pilot profile is not supported.');
  const v={version:2,callsign:p.callsign};if(Object.hasOwn(avatars,p.avatar)){v.avatar=p.avatar;v.npcId=avatars[p.avatar];}
  if(['rift-carrier','bifrost'].includes(p.companyVesselId))v.companyVesselId=p.companyVesselId;
  return v;
 }
 async function api(payload){
  const r=await fetch('/api/pilot-transfer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store',credentials:'same-origin'});
  const j=await r.json();if(!r.ok)throw Error(j.error||'Cloud save could not be reached.');return j;
 }
 const walletKey=pfx+'pilot-credits.v1';
 function emptyStarterWallet(k,raw){
  if(k!==walletKey)return false;
  try{const w=JSON.parse(raw);
   return Object.keys(w).sort().join(',')==='balance,kills,origin,owned,version'&&w.version===3&&w.origin==='new'&&w.balance===250&&w.kills===0&&Array.isArray(w.owned)&&w.owned.length===0;
  }catch{return false;}
 }
 function noExisting(){
  if(localStorage.getItem(profileKey)!==null)throw Error('This browser already has a pilot. Open Rift Runner in a different browser or browser profile. Nothing was overwritten.');
  for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&allowed(k)&&k!==generationKey&&!emptyStarterWallet(k,localStorage.getItem(k)))throw Error('This browser already has game progress. Use a fresh browser profile.');}
 }
 function describe(){
  try{
   const p=current(),unlocked=p&&sessionStorage.getItem(sessionKey)===p.salt;
   $('pair-send').hidden=!unlocked;$('pair-receive').hidden=!!p&&(!unlocked||!!vaultLink(p));
   $('pair-open').textContent=p?'Show code to link this pilot':'Show 4-digit code';
   create.hidden=!unlocked;$('copy-info').hidden=!p;$('unlock-transfer').hidden=!p||unlocked;form.hidden=!!p;
   $('existing-transfer').hidden=!p;$('long-receive').hidden=!!p;$('long-send').hidden=!unlocked;
   drawVault();
   if(p){$('copy-info').textContent='This browser’s pilot: '+identity(p).callsign; if(!unlocked)$('unlock-transfer').textContent='Unlock pilot to make a code';}
  }catch{status.textContent='Existing browser profile could not be read. It will not be overwritten.';form.hidden=true;create.hidden=true;}
 }
 create.addEventListener('click',async()=>{
  create.disabled=true;copy.hidden=true;$('transfer-output').hidden=true;
  try{
   const p=current();if(!p||sessionStorage.getItem(sessionKey)!==p.salt)throw Error('Unlock your pilot first.');
   const identityData=identity(p),slots={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&allowed(k))slots[k]=localStorage.getItem(k);}
   const secret=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12)),id=await address(secret);
   const bytes=encode.encode(JSON.stringify({format:1,pilot:identityData,slots}));if(bytes.length>34500)throw Error('This save is too large to transfer.');
   const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encode.encode(id)},await aes(secret),bytes);
   await api({op:'create',id,envelope:enc(iv)+'.'+enc(encrypted)});
   output='RR1.'+enc(secret);$('transfer-output').value=output;$('transfer-output').hidden=false;copy.hidden=false;
   status.textContent='Code ready. It expires in 24 hours. Keep it private.';
  }catch(e){status.textContent=e.message||'Could not make a transfer code.';}finally{create.disabled=false;}
 });
 copy.addEventListener('click',async()=>{if(!output)return;try{await navigator.clipboard.writeText(output);status.textContent='Code copied. Paste it on your other device.';}catch{$('transfer-output').focus();$('transfer-output').select();status.textContent='Select and copy the code.';}});
 async function importSave(){
  noExisting();
  const code=$('transfer-code').value.trim(),pin=$('transfer-pin').value;
  if(!/^RR1\.[A-Za-z0-9_-]{43}$/.test(code))throw Error('Paste the full RR1 transfer code.');
  if(!/^[0-9]{4}$/.test(pin))throw Error('Choose a four-digit PIN for this device.');
  const secret=dec(code.slice(4));if(secret.length!==32||enc(secret)!==code.slice(4))throw Error('Invalid transfer code.');
  const id=await address(secret),{envelope}=await api({op:'read',id}),[iv,cipher]=envelope.split('.');
  const data=JSON.parse(decode.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(iv),additionalData:encode.encode(id)},await aes(secret),dec(cipher))));
  showRestored(await restoreData(data,pin));
 }
 async function restoreData(data,pin){
  noExisting();if(!/^[0-9]{4}$/.test(pin))throw Error('Choose a four-digit PIN for this device.');
  if(data?.format!==1||!data.slots||Array.isArray(data.slots)||typeof data.slots!=='object')throw Error('This transfer is not a valid Rift Runner save.');
  const pilot=identity(data.pilot),slots=Object.entries(data.slots);
  if(slots.some(([k,v])=>!allowed(k)||typeof v!=='string'))throw Error('This save contains unsupported data.');
  const salt=crypto.getRandomValues(new Uint8Array(16)),iterations=310000;
  const material=await crypto.subtle.importKey('raw',encode.encode(pin),'PBKDF2',false,['deriveBits']);
  const verifier=hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations,hash:'SHA-256'},material,256));
  const saved=JSON.stringify({...pilot,salt:hex(salt),verifier,iterations});
  const commit=()=>{
   noExisting();const written=[];
   try{
    for(const [k,v] of [...slots,[profileKey,saved]]){
     const before=localStorage.getItem(k);
     if(before!==null&&k!==generationKey&&!emptyStarterWallet(k,before))throw Error('The browser save changed. Nothing was overwritten.');
     localStorage.setItem(k,v);written.push([k,before,v]);
     if(localStorage.getItem(k)!==v)throw Error('The browser could not confirm the import.');
    }
   }catch(e){
    for(const [k,before,v] of written.reverse())try{if(localStorage.getItem(k)===v){if(before===null)localStorage.removeItem(k);else localStorage.setItem(k,before);}}catch{}
    throw e;
   }
  };
  if(navigator.locks?.request)await navigator.locks.request('rift-runner-pilot-transfer',commit);else commit();
  return pilot;
 }
 function showRestored(pilot){
  form.reset();form.hidden=true;$('long-receive').hidden=true;$('pair-receive').hidden=true;
  status.textContent=pilot.callsign+' is restored in this browser. Open Pilot Profile and unlock it with the PIN you just chose.';
  $('open-restored').hidden=false;
 }
 form.addEventListener('submit',async e=>{e.preventDefault();const b=$('transfer-submit');b.disabled=true;status.textContent='Restoring pilot…';try{await importSave();}catch(err){status.textContent=err.message||'Could not restore this save.';}finally{b.disabled=false;}});

 let pairReceive=null,pairTimer=0,pairedSave=null;
 const eachPair={name:'ECDH',namedCurve:'P-256'};
 const makePair=()=>crypto.subtle.generateKey(eachPair,false,['deriveKey']);
 const publicString=async key=>enc(await crypto.subtle.exportKey('raw',key));
 async function pairedKey(privateKey,publicText){
  const publicKey=await crypto.subtle.importKey('raw',dec(publicText),eachPair,false,[]);
  return crypto.subtle.deriveKey({name:'ECDH',public:publicKey},privateKey,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }
 const pairAad=(code,pub)=>encode.encode('RR-Pair-1:'+code+':'+pub);
 $('pair-send').addEventListener('submit',async e=>{
  e.preventDefault();const button=$('pair-send-button');button.disabled=true;
  try{
   const p=current();if(!p||sessionStorage.getItem(sessionKey)!==p.salt)throw Error('Unlock your pilot first.');
   const code=$('pair-input').value.trim();if(!/^[0-9]{4}$/.test(code))throw Error('Enter the four digits shown on the PC.');
   const {pub}=await api({op:'pair-key',code}),sender=await makePair(),iv=crypto.getRandomValues(new Uint8Array(12));
   const link=await ensureVault(p),row=await api({op:'cloud-read',token:await vaultToken(link.key)}),save=await vaultDecrypt(link.key,row.envelope);
   const cloud={key:link.key,rev:row.rev,fingerprint:await vaultFingerprint(save)};
   const bytes=encode.encode(JSON.stringify({...save,cloud}));if(bytes.length>34500)throw Error('This save is too large to transfer.');
   const key=await pairedKey(sender.privateKey,pub);
   const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:pairAad(code,pub)},key,bytes);
   await api({op:'pair-send',code,pub,envelope:[await publicString(sender.publicKey),enc(iv),enc(cipher)].join('.')});
   drawVault();status.textContent='Cloud save sent. Finish linking the PC.';e.target.reset();
  }catch(err){status.textContent=err.message||'Could not send the save.';}finally{button.disabled=false;}
 });
 function finishPair(hideCode=true){
  clearTimeout(pairTimer);if(hideCode)$('pair-code').hidden=true;
  if(pairReceive){const {id}=pairReceive;pairReceive=null;api({op:'pair-close',id}).catch(()=>{});}
 }
 function verifyPairDestination(req,data){
  if(!req.existing){noExisting();return;}
  const p=unlockedProfile();
  if(p.salt!==req.existing.salt||p.callsign!==req.existing.callsign||vaultLink(p)||localStorage.getItem(generationKey)!==req.existing.generation)throw Error('This browser’s pilot changed. Nothing was overwritten.');
  if(data){
   const samePilot=identity(data.pilot).callsign===p.callsign;
   const sameProgress=(data.slots?.[generationKey]??null)===req.existing.generation;
   if(!samePilot||!sameProgress||!data.cloud)throw Error('This save is not the same pilot already in this browser. Nothing was overwritten.');
  }
 }
 async function receiveTick(req){
  if(req!==pairReceive)return;
  if(Date.now()>=req.expires){finishPair();$('pair-open').disabled=false;status.textContent='Code expired. Make a new one on this PC.';return;}
  try{
   verifyPairDestination(req);
   const {envelope}=await api({op:'pair-receive',id:req.id});
   if(req!==pairReceive)return;
   if(envelope){
    const [sender,iv,cipher]=envelope.split('.'),key=await pairedKey(req.keys.privateKey,sender);
    const data=JSON.parse(decode.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(iv),additionalData:pairAad(req.code,req.pub)},key,dec(cipher))));
    const preview=identity(data.pilot);verifyPairDestination(req,data);
    $('pair-pin').disabled=!!req.existing;$('pair-pin-label').hidden=!!req.existing;$('pair-pin').hidden=!!req.existing;
    $('pair-restore').textContent=req.existing?'Link without replacing this save':'Restore and link pilot';
    pairedSave=data;clearTimeout(pairTimer);$('pair-code').hidden=true;
    $('pair-pin-form').hidden=false;$('pair-pilot').textContent='Received pilot: '+preview.callsign;
    status.textContent=req.existing?'The pilot matches. Linking will keep your local progress and PIN.':'Check the pilot name, then choose a PIN for this PC.';return;
   }
   pairTimer=setTimeout(()=>receiveTick(req),1800);
  }catch(e){if(req!==pairReceive)return;finishPair();$('pair-open').disabled=false;status.textContent=e.message||'Pairing could not continue.';}
 }
 $('pair-open').addEventListener('click',async()=>{
  const b=$('pair-open');b.disabled=true;pairedSave=null;$('pair-pin-form').hidden=true;status.textContent='';
  try{
   const p=current();if(p)unlockedProfile();else noExisting();
   const existing=p?{salt:p.salt,callsign:p.callsign,generation:localStorage.getItem(generationKey)}:null;
   if(existing&&vaultLink(p))throw Error('This pilot is already linked.');
   const keys=await makePair(),pub=await publicString(keys.publicKey),id=await address(crypto.getRandomValues(new Uint8Array(32)));
   const result=await api({op:'pair-open',id,pub});pairReceive={...result,id,pub,keys,existing};
   $('pair-code').textContent=result.code;$('pair-code').hidden=false;
   status.textContent='Enter these four digits on your iPhone. The code expires in 5 minutes.';
   receiveTick(pairReceive);
  }catch(e){b.disabled=false;status.textContent=e.message||'Could not start pairing.';}
 });
 $('pair-pin-form').addEventListener('submit',async e=>{
  e.preventDefault();const b=$('pair-restore');b.disabled=true;
  try{
   const req=pairReceive;if(!req||!pairedSave)throw Error('No pending connection.');
   verifyPairDestination(req,pairedSave);
   const pilot=req.existing?unlockedProfile():await restoreData(pairedSave,$('pair-pin').value);
   await linkRestoredPilot(pairedSave,pilot);drawVault();finishPair();pairedSave=null;$('pair-pin-form').reset();$('pair-pin-form').hidden=true;$('pair-receive').hidden=true;
   if(req.existing){status.textContent='Linked. Neither local save nor PIN was replaced.';$('open-restored').hidden=false;}else showRestored(pilot);
  }
  catch(err){status.textContent=err.message||'Could not restore pilot.';}finally{b.disabled=false;}
 });


 const cloudLinkKey=pfx+'cloud-pilot-link.v1';
 const vaultFingerprint=async snap=>address(encode.encode(JSON.stringify(snap)));
 function vaultSnapshot(p){
  const slots={};
  for(const k of Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k&&allowed(k)).sort()){
   const val=localStorage.getItem(k);if(val!==null)slots[k]=val;
  }
  return {format:1,pilot:identity(p),slots};
 }
 function unlockedProfile(){
  const p=current();if(!p||sessionStorage.getItem(sessionKey)!==p.salt)throw Error('Unlock your pilot first.');
  return p;
 }
 function vaultLink(p=current()){
  try{
   const link=JSON.parse(localStorage.getItem(cloudLinkKey));
   return p&&link?.callsign===p.callsign&&link.generation===localStorage.getItem(generationKey)&&/^[A-Za-z0-9_-]{43}$/.test(link.key)&&Number.isSafeInteger(link.rev)&&link.rev>0?link:null;
  }catch{return null;}
 }
 function setVaultLink(key,rev,fingerprint,p=current()){
  localStorage.setItem(cloudLinkKey,JSON.stringify({key,rev,fingerprint,callsign:p.callsign,generation:localStorage.getItem(generationKey)}));
 }
 const vaultToken=key=>address(encode.encode('Rift Runner cloud permission:'+key));
 const vaultAad=encode.encode('Rift Runner cloud save v1');
 async function vaultEncrypt(key,snap){
  const bytes=encode.encode(JSON.stringify(snap));if(bytes.length>34500)throw Error('This save is too large to sync.');
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const blob=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:vaultAad},await aes(dec(key)),bytes);
  return enc(iv)+'.'+enc(blob);
 }
 async function vaultDecrypt(key,blob){
  const [iv,cipher]=blob.split('.');
  return JSON.parse(decode.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(iv),additionalData:vaultAad},await aes(dec(key)),dec(cipher))));
 }
 async function ensureVault(p){
  let link=vaultLink(p);if(link)return link;
  const snap=vaultSnapshot(p),key=enc(crypto.getRandomValues(new Uint8Array(32))),token=await vaultToken(key);
  const {rev}=await api({op:'cloud-create',token,envelope:await vaultEncrypt(key,snap)});
  setVaultLink(key,rev,await vaultFingerprint(snap),p);return vaultLink(p);
 }
 async function linkRestoredPilot(data,p){
  const remote=data?.cloud;
  if(!remote||!/^[-_A-Za-z0-9]{43}$/.test(remote.key)||!Number.isSafeInteger(remote.rev)||remote.rev<1)return;
  const base={format:1,pilot:data.pilot,slots:data.slots};
  setVaultLink(remote.key,remote.rev,remote.fingerprint??await vaultFingerprint(base),p);
 }
 function drawVault(){
  const p=current(),link=vaultLink(p),ready=!!p&&sessionStorage.getItem(sessionKey)===p.salt;
  $('cloud-vault').hidden=!link;
  $('cloud-save').disabled=$('cloud-load').disabled=$('cloud-delete').disabled=!ready;
  $('cloud-caption').textContent=ready?'Save before switching devices. On your other device, use Continue from Cloud.':'Unlock this pilot to save or continue.';
 }
 function vaultApply(data,p){
  if(data?.format!==1||!data.slots||Array.isArray(data.slots)||typeof data.slots!=='object')throw Error('Invalid cloud save.');
  if(identity(data.pilot).callsign!==p.callsign||(data.slots[generationKey]??null)!==localStorage.getItem(generationKey))throw Error('That cloud save belongs to a different pilot.');
  const slots=Object.entries(data.slots);if(slots.some(([k,v])=>!allowed(k)||typeof v!=='string'))throw Error('Invalid cloud save fields.');
  const remote=identity(data.pilot),{avatar,npcId,companyVesselId,...credentials}=p;
  const wanted=new Map([...slots,[profileKey,JSON.stringify({...credentials,...remote})]]),all=new Set([...Object.keys(localStorage).filter(allowed),...wanted.keys()]),written=[];
  try{
   for(const k of all){const before=localStorage.getItem(k),after=wanted.get(k)??null;if(before===after)continue;
    if(after===null)localStorage.removeItem(k);else localStorage.setItem(k,after);
    written.push([k,before,after]);if(localStorage.getItem(k)!==after)throw Error('Could not confirm local save.');
   }
  }catch(e){
   for(const [k,before,after] of written.reverse())try{if(localStorage.getItem(k)===after){if(before===null)localStorage.removeItem(k);else localStorage.setItem(k,before);}}catch{}
   throw e;
  }
 }
 function cloudAction(id,fn){
  $(id).addEventListener('click',async()=>{const b=$(id);b.disabled=true;try{const p=unlockedProfile(),link=vaultLink(p);if(!link)throw Error('This browser is not linked.');await fn(p,link,await vaultToken(link.key));}catch(e){status.textContent=e.message||'Cloud save could not be reached.';}finally{drawVault();}});
 }
 cloudAction('cloud-save',async(p,link,token)=>{
  const snap=vaultSnapshot(p),fingerprint=await vaultFingerprint(snap);
  const {rev}=await api({op:'cloud-save',token,rev:link.rev,envelope:await vaultEncrypt(link.key,snap)});
  setVaultLink(link.key,rev,fingerprint,p);status.textContent='Progress saved. On your other device, tap Continue from Cloud.';
 });
 cloudAction('cloud-load',async(p,link,token)=>{
  const row=await api({op:'cloud-read',token});if(row.rev===link.rev){status.textContent='You already have the latest cloud save. Your local progress is unchanged.';return;}
  const data=await vaultDecrypt(link.key,row.envelope);
  if(await vaultFingerprint(vaultSnapshot(p))!==link.fingerprint&&!confirm('This device has unsaved changes. Replace them with the newer cloud save?')){status.textContent='Local progress was kept.';return;}
  if(current()?.salt!==p.salt||sessionStorage.getItem(sessionKey)!==p.salt||vaultLink(p)?.rev!==link.rev)throw Error('Local pilot changed. Try again.');
  vaultApply(data,p);const saved=current();setVaultLink(link.key,row.rev,await vaultFingerprint(vaultSnapshot(saved)),saved);
  $('open-restored').hidden=false;status.textContent='Latest cloud save loaded. Open Pilot Profile to continue.';
 });
 cloudAction('cloud-delete',async(p,link,token)=>{
  if(!confirm('Delete the shared cloud copy? Local saves on your devices will stay.'))return;
  await api({op:'cloud-delete',token,rev:link.rev});localStorage.removeItem(cloudLinkKey);status.textContent='Cloud copy deleted. Local progress was kept.';
 });

 describe();
})();
