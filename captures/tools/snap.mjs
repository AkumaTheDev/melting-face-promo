// node snap.mjs url out.png [waitMs] [js]
import fs from 'fs';
const B='http://127.0.0.1:4444';
const j=async(m,p,b)=>(await fetch(B+p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined})).json();
const s=await j('POST','/session',{capabilities:{alwaysMatch:{'moz:firefoxOptions':{args:['-headless','--width=390','--height=844'],prefs:{'layout.css.devPixelsPerPx':'2','general.useragent.override':'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'}}}}});
const id=s.value.sessionId;const S=(m,p,b)=>j(m,`/session/${id}${p}`,b);
try{
 await S('POST','/window/rect',{width:500,height:1170});
 const jobs=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
 for(const k of jobs){
  if(k.url) await S('POST','/url',{url:k.url});
  await new Promise(r=>setTimeout(r,k.wait||8000));
  if(k.js){const r=await S('POST','/execute/sync',{script:k.js,args:[]});console.log('js',JSON.stringify(r.value).slice(0,4000));await new Promise(r=>setTimeout(r,k.after||3000));}
  if(k.out){const r=await S('GET','/screenshot');fs.writeFileSync('shots/'+k.out,Buffer.from(r.value,'base64'));console.log('ok',k.out);}
 }
}finally{await j('DELETE',`/session/${id}`);}
