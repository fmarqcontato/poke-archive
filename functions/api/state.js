import {identity} from './auth.js';
const headers={'Content-Type':'application/json','Cache-Control':'no-store'};
const reply=(v,status=200)=>new Response(JSON.stringify(v),{status,headers});
export async function onRequest({request,env}){
 const owner=await identity(request,env);if(!owner)return reply({error:'Unauthorized'},401);
 if(request.method==='GET'){const row=await env.DB.prepare('SELECT payload, revision FROM collection_state WHERE owner=?').bind(owner).first();return reply(row?{state:JSON.parse(row.payload),revision:row.revision}:{state:null,revision:0})}
 if(request.method!=='PUT')return reply({error:'Method not allowed'},405);
 if(request.headers.get('Origin')!==new URL(request.url).origin)return reply({error:'Invalid origin'},403);
 const raw=await request.text();if(raw.length>2000000)return reply({error:'Payload too large'},413);
 let data;try{data=JSON.parse(raw)}catch{return reply({error:'Invalid JSON'},400)}
 const {state,revision}=data||{};if(!state||!Array.isArray(state.cards)||!Array.isArray(state.binders)||!Array.isArray(state.wishes)||!Number.isSafeInteger(revision)||revision<0)return reply({error:'Invalid state'},400);
 const payload=JSON.stringify(state);
 const result=revision===0?await env.DB.prepare('INSERT INTO collection_state(owner,payload) VALUES(?,?) ON CONFLICT(owner) DO NOTHING').bind(owner,payload).run():await env.DB.prepare('UPDATE collection_state SET payload=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE owner=? AND revision=?').bind(payload,owner,revision).run();
 if(result.meta.changes!==1)return reply({error:'Revision conflict'},409);
 return reply({revision:revision+1});
}
