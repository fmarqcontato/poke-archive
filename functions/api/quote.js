import {identity} from './auth.js';
import {selectOffer} from '../../lib/reef-offer.js';
const reply=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
export async function onRequest({request,env}){
 if(!await identity(request,env))return reply({error:'Unauthorized'},401);
 if(request.method==='GET'&&new URL(request.url).searchParams.get('diagnostic')==='1')return reply({version:'reef-diagnostic-1',reefKey:typeof env.REEF_API_KEY==='string'&&env.REEF_API_KEY.trim().length>0,ownerPassword:!!env.OWNER_PASSWORD,sessionSecret:!!env.SESSION_SECRET,database:!!env.DB,liveEnabled:env.REEF_QUOTES_ENABLED==='true'});
 if(!env.REEF_API_KEY)return reply({error:'Chave não configurada'},503);
 const headers={'x-api-key':env.REEF_API_KEY,'content-type':'application/json'};
 try{
 if(request.method==='GET'){
 const r=await fetch('https://api.reefapi.com/account/v1/credits',{headers,redirect:'error'});
 const j=await r.json();const b=j.data??j;
 if(!r.ok||!Number.isFinite(b.remaining))return reply({error:'Saldo indisponível'},502);
 return reply({remaining:b.remaining});
 }
 if(request.method!=='POST')return reply({error:'Method not allowed'},405);
 if(request.headers.get('Origin')!==new URL(request.url).origin)return reply({error:'Forbidden'},403);
 if(env.REEF_QUOTES_ENABLED!=='true')return reply({error:'Consultas ainda não habilitadas'},503);
 const input=await request.json();
 const row=await env.DB.prepare('SELECT payload FROM collection_state WHERE owner=?').bind('owner').first();
 const card=JSON.parse(row?.payload??'{}').cards?.find(c=>c.id===input.id);
 if(!card)return reply({error:'Carta não encontrada'},404);
 const u=new URL(card.ligaUrl);
 if(u.protocol!=='https:'||!['ligapokemon.com.br','www.ligapokemon.com.br'].includes(u.hostname)||u.username||u.password||u.port||u.searchParams.get('view')!=='cards/card'||!u.searchParams.get('card'))return reply({error:'URL inválido'},400);
 if(!['foil','normal'].includes(String(card.variant).toLowerCase().trim()))return reply({error:'Confirme acabamento Normal ou Foil'},400);
 const b=await fetch('https://api.reefapi.com/account/v1/credits',{headers,redirect:'error'});
 const j=await b.json();const balance=j.data??j;
 if(!b.ok||!Number.isFinite(balance.remaining)||balance.remaining<4)return reply({error:'Saldo insuficiente ou indisponível'},402);
 const day=new Date().toISOString().slice(0,10);
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS reef_attempts (card_key TEXT PRIMARY KEY, attempted_at INTEGER NOT NULL)').run();
 const key=JSON.stringify([u.searchParams.get('card'),card.set,card.lang,card.condition,card.variant]);
 const now=Date.now();
 const attempt=await env.DB.prepare('INSERT INTO reef_attempts(card_key,attempted_at) VALUES (?,?) ON CONFLICT(card_key) DO UPDATE SET attempted_at=excluded.attempted_at WHERE reef_attempts.attempted_at<=?').bind(key,now,now-7*86400000).run();
 if(!attempt.meta.changes)return reply({error:'Carta já consultada nos últimos sete dias'},429);

 await env.DB.prepare('CREATE TABLE IF NOT EXISTS reef_budget (day TEXT PRIMARY KEY, calls INTEGER NOT NULL)').run();
 const lock=await env.DB.prepare('INSERT INTO reef_budget(day,calls) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET calls=calls+1 WHERE calls<10').bind(day).run();
 if(!lock.meta.changes)return reply({error:'Limite diário atingido'},429);
 const r=await fetch('https://api.reefapi.com/ligapokemon/v1/card',{method:'POST',headers,redirect:'error',body:JSON.stringify({url:u.href})});
 const result=await r.json();
 if(!r.ok||!result.ok)return reply({error:'Consulta indisponível'},502);
 const quote=selectOffer(result.data,{...card,edition:card.set});
 return reply({quote,observedAt:new Date().toISOString(),remaining:r.headers.get('X-Credits-Remaining')});
 }catch{return reply({error:'Falha na consulta'},502)}
}
