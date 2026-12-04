const reply=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function onRequest({request,env}){
 if(request.method!=='GET')return reply({error:'Method not allowed'},405);
 const url=new URL(request.url),kind=url.searchParams.get('kind');
 if(!['collection','available'].includes(kind))return reply({error:'Invalid kind'},400);
 const row=await env.DB.prepare('SELECT payload FROM collection_state WHERE owner=?').bind('owner').first();
 const state=row?JSON.parse(row.payload):{};
 if(request.method==='GET'){
 const token=url.searchParams.get('token');
 if(!token||!/^[0-9a-f-]{36}$/i.test(token)||state.sharing?.[kind]!==token)return reply({error:'Not found'},404);
 const cards=(state.cards||[]).filter(c=>kind==='collection'||c.available===true).map(c=>({name:String(c.name),set:String(c.set),number:String(c.number),variant:String(c.variant||''),lang:String(c.lang),condition:String(c.condition),qty:Number(c.qty),image:approvedImage(c.image)?c.image:''}));
 return reply({kind,cards});
 }
 return reply({error:'Method not allowed'},405);
}

function approvedImage(value){try{const u=new URL(value);return u.protocol==='https:'&&['images.pokemontcg.io','assets.tcgdex.net'].includes(u.hostname)&&!u.username&&!u.password&&!u.port}catch{return false}}
