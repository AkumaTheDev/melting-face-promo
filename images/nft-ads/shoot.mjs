import fs from 'fs';
const B='http://127.0.0.1:4444';
const j=async(m,p,b)=>(await fetch(B+p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined})).json();
const s=await j('POST','/session',{capabilities:{alwaysMatch:{'moz:firefoxOptions':{args:['-headless'],prefs:{'layout.css.devPixelsPerPx':'2'}}}}});
const id=s.value.sessionId;const S=(m,p,b)=>j(m,`/session/${id}${p}`,b);
try{await S('POST','/window/rect',{width:1100,height:1500});
 for(const job of process.argv[2].split(',')){const [ad,f]=job.split(':');
  await S('POST','/url',{url:`http://127.0.0.1:8799/ad.html?ad=${ad}&f=${f}`});
  for(let i=0;i<50;i++){const r=await S('POST','/execute/sync',{script:'return !!window.ready',args:[]});if(r.value)break;await new Promise(r=>setTimeout(r,200));}
  const e=await S('POST','/element',{using:'css selector',value:'#c'});const eid=Object.values(e.value)[0];
  const r=await S('GET',`/element/${eid}/screenshot`);fs.writeFileSync(`out/MeltingFace-social-market-${ad}-${f==='p'?'2160x2700':'2160x2160'}.png`,Buffer.from(r.value,'base64'));console.log('ok',ad,f);}
}finally{await j('DELETE',`/session/${id}`);}
