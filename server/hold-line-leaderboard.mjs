export async function handleHoldLine(request,env){
 const url=new URL(request.url);
 if(url.pathname!=='/api/hold-line')return null;
 const send=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 const db=env.GALAXY_DB;
 try{
  if(request.method==='GET'){
   const {results}=await db.prepare('SELECT name, wave FROM rift_hold_line_scores ORDER BY wave DESC, recorded_ms ASC, id ASC LIMIT 25').all();
   return send({scores:results});
  }
  if(request.method!=='POST')return send({error:'Method not allowed.'},405);
  if(request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site')return send({error:'Open the leaderboard from the game.'},403);
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))return send({error:'Invalid request.'},415);
  const reader=request.body?.getReader();
  if(!reader)return send({error:'Missing score.'},400);
  let bytes=0,raw='',data;
  const dec=new TextDecoder('utf-8',{fatal:true});
  try{
   for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;
    if(bytes>1024){await reader.cancel();return send({error:'Score entry too large.'},413);}
    raw+=dec.decode(value,{stream:true});}
   data=JSON.parse(raw+dec.decode());
  }catch{return send({error:'Invalid score.'},400);}
  const name=typeof data?.name==='string'?data.name.trim().normalize('NFC'):'';
  if(!/^[a-f0-9]{48}$/.test(data?.id??'')||!Number.isSafeInteger(data.wave)||data.wave<1||data.wave>1e6)return send({error:'Invalid score.'},400);
  if(!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,19}$/u.test(name))return send({error:'Use 1–20 letters or numbers, with optional spaces, hyphens or underscores.'},400);
  const now=Date.now(),digest=async(value)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
  const [id,bucket]=await Promise.all([digest('hold-line-device:'+data.id),digest('hold-line-quota:'+Math.floor(now/86400000)+':'+(request.headers.get('cf-connecting-ip')||'other'))]);
  const entry=await db.prepare(`INSERT INTO rift_hold_line_scores(id,name,wave,recorded_ms,bucket)
   SELECT ?1,?2,?3,?4,?5 WHERE EXISTS(SELECT 1 FROM rift_hold_line_scores WHERE id=?1)
    OR (SELECT COUNT(*) FROM rift_hold_line_scores WHERE bucket=?5)<12
   ON CONFLICT(id) DO UPDATE SET name=excluded.name,wave=excluded.wave,recorded_ms=excluded.recorded_ms
   WHERE excluded.wave>rift_hold_line_scores.wave`).bind(id,name,data.wave,now,bucket).run();
  if(!entry.meta.changes&&!(await db.prepare('SELECT 1 AS ok FROM rift_hold_line_scores WHERE id=?').bind(id).first()))return send({error:'Posting limit reached for today.'},429);
  return send({saved:true});
 }catch{return send({error:'Leaderboard temporarily unavailable.'},503);}
}
