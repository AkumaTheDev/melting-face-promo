// node wd.mjs jobs.json — headed Firefox on Xvfb with software WebGL
import fs from 'fs';
const B='http://127.0.0.1:4455';
const j=async(m,p,b)=>(await fetch(B+p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined})).json();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const s=await j('POST','/session',{capabilities:{alwaysMatch:{pageLoadStrategy:'none','moz:firefoxOptions':{args:['--kiosk'],prefs:{'layout.css.devPixelsPerPx':process.env.DPR||'2.4','webgl.force-enabled':true,'webgl.disabled':false,'gfx.webrender.software':true,'widget.use-xdg-desktop-portal.settings':0,'ui.useOverlayScrollbars':1,'general.useragent.override':'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'}}}}});
if(!s.value.sessionId){console.log('ERR',JSON.stringify(s).slice(0,400));process.exit(1)}
const id=s.value.sessionId,S=(m,p,b)=>j(m,`/session/${id}${p}`,b);
try{
 await S('POST','/window/fullscreen',{});
 for(const k of JSON.parse(fs.readFileSync(process.argv[2],'utf8'))){
  if(k.url){S('POST','/url',{url:k.url});await sleep(k.wait||8000)} else await sleep(k.wait||100);
  if(k.js){const r=await S('POST','/execute/sync',{script:k.js,args:[]});console.log(Math.round(performance.now()/1000)+'s js',JSON.stringify(r.value).slice(0,1500));await sleep(k.after||500)}
  if(k.out){const r=await S('GET','/screenshot');fs.writeFileSync('shots/'+k.out,Buffer.from(r.value,'base64'));console.log('ok',k.out)}
 }
}finally{await j('DELETE',`/session/${id}`)}
