export function selectOffer(data,card){
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const n=String(card.number).split('/')[0].replace(/^0+(?=\d)/,'');
const aliases={'white flare':'wht','chama branca':'wht','fogo branco':'wht','black bolt':'blk','raio preto':'blk','destined rivals':'dri','rivais predestinados':'dri','delta reign':'dlr','reinado delta':'dlr'};
const setNorm=v=>aliases[norm(v)]||norm(v);
const lang=({'portugues':'PT','ingles':'EN','japones':'JP','ja':'JP','jp':'JP','pt':'PT','en':'EN'})[norm(card.lang)];
const edition=(data.editions||[]).filter(e=>[e.edition_code,e.edition_name].some(v=>setNorm(v)===setNorm(card.edition))&&String(e.number).replace(/^0+(?=\d)/,'')===n);
if(edition.length!==1||norm(data.card?.name)!==norm(card.name+' ('+card.number+')'))return null;
const variant=norm(card.variant);
if(!['foil','normal'].includes(variant))return null;
const offers=(data.offers||[]).filter(o=>o.edition_id===edition[0].edition_id&&String(o.number).replace(/^0+(?=\d)/,'')===n&&o.language===lang&&o.is_foil===(variant==='foil')&&!o.is_graded&&!o.store_on_vacation&&o.price_readable===true&&Number.isFinite(o.price_brl)&&o.price_brl>0&&o.quantity>0&&Array.isArray(o.extras)&&o.extras.every(x=>['foil','normal'].includes(norm(x)))).sort((a,b)=>a.rank-b.rank);
const exact=offers.find(o=>o.condition===card.condition);
const discount={SP:5,MP:10,HP:12,D:15}[card.condition];
const offer=exact||(discount&&data.offers_offset===0&&data.offers_matched===data.offers.length?offers.find(o=>o.condition==='NM'):null);
return offer?{value:Math.round(offer.price_brl*100*(exact?1:1-discount/100))/100,estimated:!exact,offerId:offer.offer_id,store:offer.store_name,condition:offer.condition,edition:offer.edition_code}:null;
}
