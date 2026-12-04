import {identity} from './auth.js';
const reply=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function onRequest({request,env}){
 const url=new URL(request.url),kind=url.searchParams.get('kind');
 if(!['collection','available'].includes(kind))return reply({error:'Invalid kind'},400);
 const row=await env.DB.prepare('SELECT payload FROM collection_state WHERE owner=?').bind('owner').first();
 const state=row?JSON.parse(row.payload):{};
 if(request.method==='GET'){
 const token=url.searchParams.get('token');
 if(!token||state.sharing?.[kind]!==token)return reply({error:'Not found'},404);
 const cards=(state.cards||[]).filter(c=>kind==='collection'||c.available===true).map(c=>({name:String(c.name),set:String(c.set),number:String(c.number),variant:String(c.variant||''),lang:String(c.lang),condition:String(c.condition),qty:Number(c.qty),image:typeof c.image==='string'&&c.image.startsWith('https://images.pokemontcg.io/')?c.image:''}));
 return reply({kind,cards});
 }
 return reply({error:'Method not allowed'},405);
}
