import {identity} from './auth.js';
const reply=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
export async function onRequest({request,env}){
 if(request.method!=='GET')return reply({error:'Method not allowed'},405);
 if(!await identity(request,env))return reply({error:'Unauthorized'},401);
 try{
 const result=await env.DB.batch([env.DB.prepare('SELECT revision FROM collection_state WHERE owner=?').bind('owner'),env.DB.prepare('SELECT COUNT(*) AS total FROM auth_attempts')]);
 return reply({database:true,collectionTable:true,authTable:true,revision:result[0].results[0]?.revision??0});
 }catch{return reply({database:false,error:'Database validation failed'},503)}
}
