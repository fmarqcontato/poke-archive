// Single-owner access via Cloudflare Access JWT, verified against the team JWKS.
const headers={'Content-Type':'application/json','Cache-Control':'no-store'};
const reply=(v,status=200)=>new Response(JSON.stringify(v),{status,headers});
const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
async function identity(request,env){
 if(!env.ACCESS_TEAM_DOMAIN||!env.ACCESS_AUD||!env.OWNER_SUB)return null;
 const token=request.headers.get('Cf-Access-Jwt-Assertion');if(!token)return null;
 try{
 const parts=token.split('.');if(parts.length!==3)return null;
 const [h,p,s]=parts,head=JSON.parse(new TextDecoder().decode(decode(h))),claims=JSON.parse(new TextDecoder().decode(decode(p)));
 const issuer='https://'+env.ACCESS_TEAM_DOMAIN;
 if(head.alg!=='RS256'||claims.iss!==issuer||!Array.isArray(claims.aud)||!claims.aud.includes(env.ACCESS_AUD)||!Number.isFinite(claims.exp)||claims.exp<=Date.now()/1000||claims.sub!==env.OWNER_SUB)return null;
 const res=await fetch(issuer+'/cdn-cgi/access/certs');if(!res.ok)return null;
 const jwk=(await res.json()).keys.find(k=>k.kid===head.kid);if(!jwk)return null;
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(s),new TextEncoder().encode(h+'.'+p))?claims.sub:null;
 }catch{return null}
}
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
