{
/* ======================= basics ======================= */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const clone=o=>JSON.parse(JSON.stringify(o)),uid=()=>Math.random().toString(36).slice(2,9);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),sleep=ms=>new Promise(r=>setTimeout(r,ms)),even=n=>Math.max(2,Math.round(n/2)*2);
const fmtT=t=>{t=Math.max(0,t||0);const m=Math.floor(t/60),s=t-m*60;return m+':'+s.toFixed(2).padStart(5,'0')};
function toast(msg,ms=3500){const t=$('#toast');t.textContent=msg;t.style.display='block';clearTimeout(toast.h);toast.h=setTimeout(()=>t.style.display='none',ms)}
let DL=null;try{if(window.claude&&typeof window.claude.use==='function')window.claude.use('downloads').then(d=>{DL=d}).catch(()=>{})}catch(e){}
const IN_FRAME=(()=>{try{return window.self!==window.top}catch(e){return true}})();
const COARSE=matchMedia('(pointer:coarse)').matches;let RES=null;
function directDownload(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),300000)}
function dlSave(blob,name){const fn=name.replace(/\.m4a$/i,'.mp4').replace(/\.srt$/i,'.srt.txt');return DL.save({filename:fn,data:blob}).then(()=>{toast('Saved '+fn);$('#resNote').textContent='Saved.'}).catch(e=>{const c=e&&e.code;const msg=c==='declined'?'Save cancelled.':c==='too_large'?'Too large for this app: pick a smaller export preset.':c==='host_unavailable'?'This app cannot save files: open the link in Safari or Chrome.':c==='rate_limited'?'Another save is still open: try again in a moment.':'Could not save ('+(e&&e.message||c)+').';$('#resNote').textContent=msg;toast(msg,7000)})}
function save(blob,name){window.__last={blob,name};if(RES?.url)URL.revokeObjectURL(RES.url);RES={blob,name,url:URL.createObjectURL(blob)};
 const isV=/\.(mp4|mov|webm)$/i.test(name)&&blob.type.startsWith('video'),isI=/\.(png|jpe?g|webp|gif)$/i.test(name);
 $('#resPrev').innerHTML=isV?`<video controls playsinline src="${RES.url}"></video>`:isI?`<img alt="" src="${RES.url}">`:'';$('#resName').textContent=name;$('#resInfo').textContent=(blob.size/1048576).toFixed(2)+' MB';
 const f=new File([blob],name,{type:blob.type||'application/octet-stream'});const canShare=!IN_FRAME&&navigator.canShare&&(()=>{try{return navigator.canShare({files:[f]})}catch(e){return false}})();$('#resShare').classList.toggle('hide',!canShare);RES.file=f;
 $('#resNote').textContent='';$('#result').classList.add('show');
 if(!DL&&!IN_FRAME&&!COARSE){directDownload(blob,name);$('#resNote').textContent='Saved to your Downloads folder. Use "Save to device" to save another copy.'}
 else if(!DL&&IN_FRAME)$('#resNote').textContent='Tap "Save to device". If nothing happens, open this editor in Chrome or Safari.'}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ======================= fonts ======================= */
const FONTS={'Tech & sci-fi':['Orbitron','Audiowide','Michroma','Russo One','Exo 2','Oxanium','Chakra Petch','Rajdhani','Share Tech Mono','Syncopate','Teko'],
 'Bold display':['Bebas Neue','Anton','Oswald','Archivo Black','Staatliches','Black Ops One','Bungee','Righteous','Bangers','Monoton','Press Start 2P'],
 'Clean':['Inter','Montserrat','Poppins','Manrope','Space Grotesk','Sora','Outfit'],
 'Elegant & script':['Cinzel','Playfair Display','Lobster','Pacifico','Dancing Script','Permanent Marker'],
 'Malayalam':['Noto Sans Malayalam','Noto Serif Malayalam','Anek Malayalam','Manjari','Baloo Chettan 2','Gayathri','Chilanka'],
 'System (offline)':['-apple-system','Arial Black','Impact','Georgia','Courier New']};
const famCss=f=>f==='-apple-system'?"-apple-system, 'Segoe UI', sans-serif":`'${f}', 'Noto Sans Malayalam', sans-serif`;
const userFonts=[];
function fontOptions(){return Object.entries(FONTS).map(([g,l])=>`<optgroup label="${g}">${l.map(f=>`<option value="${esc(famCss(f))}">${esc(f==='-apple-system'?'System sans':f)}</option>`).join('')}</optgroup>`).join('')+(userFonts.length?`<optgroup label="Your fonts">${userFonts.map(f=>`<option value="${esc(famCss(f))}">${esc(f)}</option>`).join('')}</optgroup>`:'')}
function fillFonts(){for(const sel of [$('#fontSel'),$('#subFont')]){const v=sel.value;sel.innerHTML=fontOptions();if(v)sel.value=v}}
async function ensureFonts(){const fams=new Set();(S.texts||[]).forEach(t=>fams.add(`${t.italic?'italic ':''}${t.weight} 40px ${t.font}`));if(S.subs)fams.add(`${S.subs.weight||700} 40px ${S.subs.font}`);
 await Promise.all([...fams].map(f=>document.fonts.load(f,'Aഅ').catch(()=>{})))}
document.fonts.ready.then(()=>draw());
document.fonts.onloadingdone=()=>draw();

/* ======================= state ======================= */
const LOOK={bright:0,contrast:0,sat:0,hue:0,temp:0,tint:0,colorAmt:0,color:'#8b5cf6',hl:0,sh:0,wh:0,bl:0,mid:0,sharpen:0,blur:0,vignette:0,grain:0,gray:0,sepia:0,invert:0,fade:0,rgb:0,glitch:0,scan:0,pixel:0,kbZoom:0,kbPanX:0,kbPanY:0,drift:0,tiltX:0,tiltY:0,par:0,parX:50,parY:45,parR:28,rays:0,raysX:70,raysY:8,raysLen:60,raysColor:'#ffe1a6',bokeh:0,dust:0,leak:0,bloom:0,halation:0,halftone:0,htMode:'color',duo:0,duoA:'#1b0a3c',duoB:'#ffb86b',split:0,splitS:'#1f6bff',splitH:'#ff9a3c',paper:0};
const MOTIONK=['kbZoom','kbPanX','kbPanY','drift','tiltX','tiltY','par','parX','parY','parR'];
const DEF={...LOOK,rot:0,flipH:false,flipV:false,crop:null,outW:0,frame:{ratio:0,mode:'blur',px:0,py:0,px2:0,py2:0,panAnim:false},
 zoom:0,straighten:0,kb:0,fadeIn:0,fadeOut:0,bars:0,clips:[],keys:[],texts:[],overlays:[],audio:[],
 master:{vol:100,afIn:0,afOut:0},subs:{on:true,cues:[],font:famCss('Noto Sans Malayalam'),weight:700,size:5,color:'#ffffff',y:90,box:60}};
const TDEF={value:'THE MASKED PRIME',font:"'Orbitron', 'Noto Sans Malayalam', sans-serif",weight:'800',italic:false,upper:false,size:8,color:'#ffffff',glow:'#8b5cf6',glowAmt:45,stroke:0,strokeColor:'#000000',spacing:4,lineH:118,align:'center',x:.5,y:.84,rot:0,box:false,boxColor:'#000000',boxAlpha:55,animIn:'fade',animOut:'fade',animDur:.6,from:0,to:0};
const ODEF={radius:0,border:0,borderColor:'#ffffff',loop:true,ovIn:0,cut:false,cutW:45,cutShadow:55,cutJit:0,scale:14,opacity:85,rot:0,blend:'source-over',anchor:'br',margin:3,x:.85,y:.85,tile:false,tileGap:60,key:'none',keyColor:'#00ff00',keyTol:35,keySoft:20,animIn:'none',animOut:'none',animDur:.6,from:0,to:0};
const ADEF={start:0,offset:0,len:0,vol:80,fadeIn:1,fadeOut:2,loop:false};
const ANIMS=[['none','None'],['fade','Fade'],['pop','Pop'],['slideUp','Slide up'],['slideDown','Slide down'],['slideLeft','Slide from right'],['slideRight','Slide from left'],['zoom','Zoom in'],['blur','Blur in'],['wipe','Wipe'],['type','Typewriter'],['glitch','Glitch'],['flicker','Neon flicker']];
const ANIMS_OUT=[['none','None'],['fade','Fade'],['slideDown','Slide down'],['slideUp','Slide up'],['zoom','Zoom out'],['blur','Blur out'],['wipe','Wipe'],['glitch','Glitch']];
const PRESETS={'None':{},'Violet night':{bright:-8,contrast:22,sat:10,hue:12,temp:-35,tint:40,vignette:55,grain:18,sharpen:15},'Cinematic':{bright:-4,contrast:18,sat:-12,temp:-10,tint:6,vignette:40,grain:22,sharpen:10,sh:10,hl:-10},
 'Teal & orange':{contrast:25,sat:22,temp:28,tint:-14,colorAmt:10,color:'#0e7c86',vignette:30,sharpen:10},'Cyberpunk':{contrast:30,sat:35,temp:-40,tint:55,rgb:3,vignette:45,colorAmt:12,color:'#ff2bd6'},
 'Matrix':{contrast:30,sat:-20,colorAmt:45,color:'#00ff66',scan:22,grain:20,vignette:50},'Hacker terminal':{contrast:40,gray:100,colorAmt:70,color:'#22ff88',scan:45,rgb:2,vignette:55,grain:25},
 'Glitch':{contrast:20,sat:15,glitch:55,rgb:8,scan:15},'VHS':{sat:-18,blur:3,fade:22,rgb:6,scan:40,grain:35,glitch:8,temp:8},'Noir':{bright:-6,contrast:45,vignette:60,grain:35,gray:100,sharpen:20},
 'Bleach bypass':{contrast:42,sat:-55,sharpen:20,vignette:25},'Duotone violet':{contrast:22,gray:100,colorAmt:75,color:'#8b5cf6',vignette:30},'Warm film':{bright:4,contrast:10,sat:-6,hue:-4,temp:38,tint:-6,vignette:30,grain:30,sepia:12,fade:12},
 'Vintage':{sepia:35,fade:30,grain:40,vignette:45,temp:20,sat:-10},'Punchy':{bright:3,contrast:28,sat:30,vignette:15,sharpen:30},'Cold steel':{contrast:20,sat:-30,temp:-45,sharpen:25,vignette:30},'Matte':{fade:35,contrast:-8,sat:-10,bl:-20},'Portra film':{temp:12,tint:-4,sat:-8,contrast:6,fade:10,hl:-10,sh:8,grain:18},'Velvia vivid':{sat:40,contrast:22,vignette:20,sharpen:15},
 'Moody blue':{temp:-30,sat:-20,contrast:20,bright:-8,vignette:45,split:40,splitS:'#123a7a',splitH:'#c9d6ff'},'Neon noir':{contrast:35,sat:20,tint:35,temp:-25,bloom:35,vignette:50,bright:-10},'Cross process':{contrast:25,sat:25,hue:-10,temp:-10,tint:-20,split:50,splitS:'#00b38f',splitH:'#ffe14d'},
 'Lomo':{contrast:35,sat:35,vignette:75,temp:5},'Infrared':{hue:180,sat:-30,contrast:20,bright:10,duo:60,duoA:'#2b0a1f',duoB:'#ffe6f2'},'Arctic':{temp:-45,sat:-35,bright:8,contrast:5,fade:10},'Autumn':{temp:35,hue:-12,sat:15,contrast:12,vignette:25},
 'Pastel':{sat:-25,bright:10,fade:30,contrast:-12,tint:10},'High key':{bright:18,contrast:-10,hl:-20,sh:30,fade:8},'Low key':{bright:-18,contrast:35,sh:-30,vignette:60},'Instant film':{temp:15,fade:25,sat:-12,contrast:-5,vignette:35,grain:20,tint:6},
 'Night vision':{gray:100,colorAmt:80,color:'#39ff6a',grain:55,scan:25,vignette:65,bloom:30},'Sunset':{temp:45,tint:15,sat:20,contrast:10,leak:20,vignette:25},'Forest':{tint:-25,sat:10,contrast:12,temp:5,vignette:30},'Retro 80s':{tint:30,temp:-10,sat:25,rgb:3,scan:20,bloom:25,grain:15},
 'Sepia classic':{sepia:80,contrast:12,vignette:45,grain:25},'Clean bright':{bright:6,contrast:8,sat:10,sharpen:20,hl:-15,sh:15},'Desert':{temp:30,sat:-10,contrast:10,fade:12,tint:5},'Cyber teal':{temp:-30,tint:-15,sat:20,contrast:25,split:45,splitS:'#00c2c7',splitH:'#ff7ac8',bloom:20},'Golden hour':{temp:28,contrast:12,sat:8,rays:60,raysX:78,raysY:6,leak:30,bloom:30,vignette:30},'Dreamy glow':{bloom:55,bokeh:45,fade:14,sat:-6,contrast:-6},'Cinema halation':{halation:65,bloom:18,contrast:16,grain:25,vignette:35},'Comic book':{halftone:38,htMode:'comic',contrast:30,sat:35},'Retro print':{halftone:24,htMode:'color',paper:55,grain:28,fade:16},'Black ink':{halftone:30,htMode:'mono',paper:40},'Duotone brand':{duo:100,duoA:'#1b0a3c',duoB:'#ffb86b',contrast:10},'Split tone':{split:65,contrast:10},'Vintage print':{paper:65,grain:45,vignette:55,sepia:25,fade:20,dust:35},'HDR pop':{sh:40,hl:-35,contrast:15,sat:20,sharpen:35}};
const REFRAMES=[['Original',0,0],['YouTube 1080p',16/9,1920],['YouTube 4K',16/9,3840],['Shorts / Reels',9/16,1080],['Instagram 4:5',4/5,1080],['Square',1,1080],['Thumbnail',16/9,1280],['Cinema 2.39',2.39,1920],['Twitter/X 16:9',16/9,1280]];
let S=clone(DEF),MEDIA={},mode=null,last=JSON.stringify(S),undoS=[],redoS=[],cropMode=false,draft=null,comparing=false,previewK=1,cancelFlag=false;
let lookScope='project',selClip=0,selText=-1,selOv=-1,selAud=-1,seqT=0,playing=false,curSrc=null;
const pv=$('#pv'),stage=$('#stage');
const R={s:()=>S,t:()=>S.texts[selText],o:()=>S.overlays[selOv],c:()=>S.clips[selClip],a:()=>S.audio[selAud]};
const getP=(o,p)=>p.split('.').reduce((a,k)=>a?.[k],o);
function setP(o,p,v){const ks=p.split('.');for(let i=0;i<ks.length-1;i++)o=o[ks[i]];o[ks.at(-1)]=v}
const bget=b=>{const[r,p]=b.split(':');if(r==='l')return lookShown()[p];const o=R[r]();return o?getP(o,p):undefined};
const bset=(b,v)=>{const[r,p]=b.split(':');if(r==='l'){setLook({[p]:v});return}const o=R[r]();if(o)setP(o,p,v)};

/* ======================= per-clip looks, keyframes, transitions ======================= */
const LK=Object.keys(LOOK),pickLook=o=>{const r={};for(const k of LK)r[k]=o[k]??LOOK[k];return r};
const lerpHex=(a,b,u)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-u)+parseInt(b.slice(i,i+2),16)*u).toString(16).padStart(2,'0')).join('');
function interpKeys(t){const K=S.keys;if(t<=K[0].t)return K[0].look;const L=K[K.length-1];if(t>=L.t)return L.look;let i=0;while(K[i+1].t<t)i++;const a=K[i],b=K[i+1];let u=(t-a.t)/Math.max(1e-6,b.t-a.t);u=u*u*(3-2*u);
 const r={};for(const k of LK){const x=a.look[k],y=b.look[k];r[k]=typeof x==='number'?x+(y-x)*u:(typeof x==='string'&&x[0]==='#'&&y&&y[0]==='#'?lerpHex(x,y,u):(u<.5?x:y))}return r}
function effLook(t,ci,ignoreClip){if(!ignoreClip&&ci>=0&&S.clips[ci]?.look)return S.clips[ci].look;if(S.keys.length)return interpKeys(t);return S}
function lookShown(){if(mode==='video'&&lookScope==='clip'){const c=S.clips[selClip];return c?.look||effLook(seqT,selClip,true)}const a=mode==='video'?clipAt(seqT):null;return effLook(seqT,-1)}
function lookTarget(create){if(mode==='video'&&lookScope==='clip'){const c=S.clips[selClip];if(!c)return null;if(!c.look&&create){c.look=pickLook(effLook(seqT,selClip,true));renderTimeline()}return c.look}
 if(mode==='video'&&S.keys.length){const f=1/fps0();let k=S.keys.find(k=>Math.abs(k.t-seqT)<f/2);if(!k&&create){k={t:+seqT.toFixed(3),look:pickLook(effLook(seqT,-1))};S.keys.push(k);S.keys.sort((a,b)=>a.t-b.t);renderKeys()}return k?.look}return S}
function setLook(patch){const t=lookTarget(true);if(t)Object.assign(t,patch)}
function frameState(i,t){const st={...S,...pickLook(effLook(t,i))};let tr=null;
 if(mode==='video'&&i>=0&&S.clips[i]){const c=S.clips[i],start=clipStart(i),L=clipLen(c),loc=t-start,n=S.clips[i+1];
  if(i>0&&c.trans&&c.trans.type!=='none'){const d=Math.min(c.trans.dur,L,clipLen(S.clips[i-1]));if(loc<d/2)tr={k:c.trans.type,p:.5+loc/d,side:'in',j:i-1,which:'last',tj:start-1e-3,key:stillKey(i-1)}}
  if(n&&n.trans&&n.trans.type!=='none'){const d=Math.min(n.trans.dur,L,clipLen(n));if(L-loc<d/2)tr={k:n.trans.type,p:.5-(L-loc)/d,side:'out',j:i+1,which:'first',tj:start+L+1e-3,key:stillKey(i+1)}}}
 let ct=null,cd=null;if(mode==='video'&&i>=0&&S.clips[i]){ct=t-clipStart(i);cd=clipLen(S.clips[i])}
 return{st,tr,ct,cd}}
const TRANS=[['none','Cut',-1],['cross','Crossfade',0],['fade','Dip to black',1],['white','Dip to white',2],['flash','Flash',3],['wipeR','Wipe →',4],['wipeL','Wipe ←',5],['wipeU','Wipe ↑',6],['wipeD','Wipe ↓',7],
 ['slide','Push ←',8],['pushR','Push →',9],['pushD','Push ↓',10],['pushU','Push ↑',11],['zoom','Zoom in',12],['zoomOut','Zoom out',13],['circle','Circle open',14],['circleIn','Circle close',15],['diamond','Diamond',16],
 ['blinds','Blinds',17],['checker','Checkerboard',18],['pixel','Pixelate',19],['swirl','Swirl',20],['ripple','Ripple',21],['warp','Warp',22],['burnLuma','Luma burn',23],['spin','Spin',24],['clock','Clock wipe',25],
 ['dissolve','Dissolve',26],['filmburn','Film burn',27],['heart','Heart',28],['squeeze','Squeeze',29],['door','Doorway',30],['glitch','Glitch',31],['blur','Dreamy blur',32]];
const TRK=Object.fromEntries(TRANS.map(t=>[t[0],t[2]]));
const stillKey=j=>{const c=S.clips[j];return c?c.id+'|'+c.in+'|'+c.out:''};
const STILLS={},stillPending={};
async function getStill(j,which){const c=S.clips[j];if(!c)return null;const key=stillKey(j)+'|'+which;if(STILLS[key])return STILLS[key];const m=MEDIA[c.media];if(!m)return null;
 if(m.kind==='image')return STILLS[key]={src:m.src,w:m.w,h:m.h};
 const el=m.el2||(m.el2=Object.assign(document.createElement('video'),{muted:true,playsInline:true,preload:'auto',src:m.url}));
 if(el.readyState<1)await new Promise(r=>{el.addEventListener('loadedmetadata',r,{once:true});setTimeout(r,8000)});
 const tt=which==='first'?c.in+.02:Math.max(c.in,c.out-.05);await new Promise(r=>{let d=0;const go=()=>{if(!d){d=1;r()}};el.addEventListener('seeked',go,{once:true});el.currentTime=tt;setTimeout(go,5000)});
 const cv=document.createElement('canvas');cv.width=m.w;cv.height=m.h;cv.getContext('2d').drawImage(el,0,0,m.w,m.h);return STILLS[key]={src:cv,w:m.w,h:m.h}}
function needStill(tr){if(stillPending[tr.key])return;stillPending[tr.key]=1;getStill(tr.j,tr.which).then(()=>{delete stillPending[tr.key];draw()})}
async function prepStills(){for(let i=1;i<S.clips.length;i++){const c=S.clips[i];if(c.trans&&c.trans.type!=='none'){await getStill(i-1,'last');await getStill(i,'first')}}}
function transBlend(cv,A,B,p,k,time){const W=cv.width,H=cv.height,x=cv.getContext('2d');
 if(GFX.init()){const g=GFX.trans(A,B,W,H,TRK[k]??0,p,time||0);x.save();x.globalCompositeOperation='copy';x.drawImage(g,0,0,W,H);x.restore();return}
 const a=tmp('trA',W,H),b=tmp('trB',W,H);a.x.drawImage(A,0,0,W,H);b.x.drawImage(B,0,0,W,H);x.save();x.globalCompositeOperation='copy';x.drawImage(a.cv,0,0);x.globalCompositeOperation='source-over';x.globalAlpha=clamp(p,0,1);x.drawImage(b.cv,0,0);x.restore()}
function renderFrame(cv,src,sw,sh,rot,st,o){const tr=o.tr,key=tr&&tr.key+'|'+tr.which,still=tr&&STILLS[key];
 if(!tr||!still){if(tr&&!still)needStill(tr);render(cv,src,sw,sh,rot,st,{...o,tr:null});return}
 render(cv,src,sw,sh,rot,st,{...o,tr:null,contentOnly:true});
 const fo=frameState(tr.j,tr.tj),t2=tmp('trOther',o.W,o.H);
 render(t2.cv,still.src,still.w,still.h,0,fo.st,{W:o.W,H:o.H,time:tr.tj,dur:o.dur,seed:o.seed,ct:fo.ct,cd:fo.cd,depth:MEDIA[S.clips[tr.j]?.media]?.depth,contentOnly:true});
 if(tr.side==='in')transBlend(cv,t2.cv,cv,tr.p,tr.k,o.time);else transBlend(cv,cv,t2.cv,tr.p,tr.k,o.time);
 drawLayers(cv.getContext('2d'),o.W,o.H,st,o)}
function renderKeysLite(){const el=$('#keyList');if(el&&el.childElementCount!==Math.max(1,S.keys.length))renderKeys()}
function renderKeys(){const el=$('#keyList');if(!el)return;el.innerHTML=S.keys.map((k,i)=>`<div class="item" data-ki="${i}"><span>◆ ${fmtT(k.t)}</span><button class="sm" data-kgo="${i}">Go</button><button class="sm" data-kx="${i}">×</button></div>`).join('')||'<p class="note">No keyframes: the look is the same for the whole video.</p>';
 el.querySelectorAll('[data-kgo]').forEach(b=>b.onclick=e=>{e.stopPropagation();setSeq(S.keys[+b.dataset.kgo].t);syncUI()});
 el.querySelectorAll('[data-kx]').forEach(b=>b.onclick=e=>{e.stopPropagation();S.keys.splice(+b.dataset.kx,1);renderKeys();syncUI();draw();commit()});renderTimeline()}
function scopeUI(){if(mode!=='video')return;$('#scProj').classList.toggle('on',lookScope==='project');$('#scClip').classList.toggle('on',lookScope==='clip');const c=S.clips[selClip];
 $('#scNote').textContent=lookScope==='clip'?(c?.look?`Editing clip ${selClip+1}'s own look. Other clips are not affected.`:`Move a slider or pick a look to give clip ${selClip+1} its own look.`):(S.keys.length?`${S.keys.length} keyframes: slider changes are recorded at the playhead.`:'Editing the look for the whole video.');
 $('#clipLookClear').classList.toggle('hide',!(lookScope==='clip'&&c?.look));$('#keyGrp').classList.toggle('dis',lookScope==='clip')}

/* ======================= media ======================= */
const clipLen=c=>Math.max(.04,(c.out-c.in)/(c.speed||1));
const seqDur=()=>S.clips.reduce((a,c)=>a+clipLen(c),0);
function clipAt(t){let s=0;for(let i=0;i<S.clips.length;i++){const L=clipLen(S.clips[i]);if(t<s+L-1e-6||i===S.clips.length-1)return{i,c:S.clips[i],start:s,len:L,local:clamp(t-s,0,L)};s+=L}return null}
const clipStart=i=>S.clips.slice(0,i).reduce((a,c)=>a+clipLen(c),0);
const VIDEXT=/\.(mp4|mov|m4v|webm|mkv|avi|wmv|flv|mpg|mpeg|ts|mts|m2ts|3gp|ogv|vob|mxf)$/i,AUDEXT=/\.(mp3|m4a|aac|wav|ogg|oga|flac|opus|wma|aiff?|amr)$/i;
const FF_OK=()=>!!window.TC_BUNDLE;const FFI={};let FF_MT_BAD=false;
async function getFF(st){if(!FF_OK())throw new Error('Built-in FFmpeg is part of the app bundle version');const mt=!st&&!FF_MT_BAD&&!!self.crossOriginIsolated,k=mt?'mt':'st';if(FFI[k])return FFI[k];
 FFI[k]=(async()=>{const{FFmpeg}=await import('./vendor/ffmpeg/ffmpeg/index.js');const ff=new FFmpeg(),base=new URL(mt?'./vendor/ffmpeg/core-mt/':'./vendor/ffmpeg/core/',document.baseURI).href;
  ff.on('progress',({progress})=>{ff.lastP=Date.now();if(progress>=0&&progress<=1)busy.p(progress,'FFmpeg '+(mt?'(all CPU cores) ':'')+Math.round(progress*100)+'%')});
  await ff.load({coreURL:base+'ffmpeg-core.js',wasmURL:base+'ffmpeg-core.wasm',...(mt?{workerURL:base+'ffmpeg-core.worker.js'}:{})});ff.mt=mt;return ff})();
 FFI[k].catch(()=>delete FFI[k]);return FFI[k]}
function ffArgs(inn,out,kind,mode){if(kind==='audio')return['-i',inn,'-vn','-ac','2','-ar','48000','-c:a','pcm_s16le',out];
 if(mode==='copy')return['-i',inn,'-map','0:v:0','-map','0:a:0?','-c:v','copy','-c:a','aac','-b:a','256k','-movflags','+faststart',out];
 return['-i',inn,'-map','0:v:0','-map','0:a:0?','-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','256k','-movflags','+faststart',out]}
async function ffRun(ff,f,args,inn,out){await ff.writeFile(inn,new Uint8Array(await f.arrayBuffer()));ff.lastP=Date.now();
 const job=ff.exec(args);let wd;const stall=new Promise((_,rej)=>{wd=setInterval(()=>{if(Date.now()-ff.lastP>90000)rej(new Error('FFmpeg stopped responding'))},2000)});
 try{const rc=await Promise.race([job,stall]);if(rc!==0)throw new Error('FFmpeg could not read this file');const data=await ff.readFile(out);ff.deleteFile(inn).catch(()=>{});ff.deleteFile(out).catch(()=>{});return data}finally{clearInterval(wd)}}
async function ffConvert(f,kind,mode){busy.show(kind==='audio'?'Extracting audio with built-in FFmpeg…':mode==='copy'?'Repackaging '+f.name+' (no quality loss)…':'Converting '+f.name+' to H.264…');busy.p(0,'Loading FFmpeg…');
 const inn='in'+((f.name.match(/\.[^.]+$/)||['.bin'])[0]).toLowerCase(),out=kind==='audio'?'out.wav':'out.mp4',type=kind==='audio'?'audio/wav':'video/mp4',base=f.name.replace(/\.[^.]+$/,''),args=ffArgs(inn,out,kind,mode);
 try{let data;try{data=await ffRun(await getFF(),f,args,inn,out)}
  catch(e){const ff=await FFI.mt?.catch(()=>null);if(ff&&ff.mt){try{ff.terminate()}catch(_){}delete FFI.mt;FF_MT_BAD=true;busy.p(0,'Retrying on the single-thread engine…');data=await ffRun(await getFF(true),f,args,inn,out)}else throw(e instanceof Error?e:new Error('FFmpeg failed on '+f.name))}
  return new File([data],base+(kind==='audio'?'.wav':'.mp4'),{type})}
 catch(e){throw(e instanceof Error?e:new Error('FFmpeg failed on '+f.name))}finally{busy.hide()}}
async function decOK(m){try{const mp=m.mp;return!!mp&&(await VideoDecoder.isConfigSupported({codec:mp.vt.codec,codedWidth:mp.rawW,codedHeight:mp.rawH,description:mp.vdesc})).supported}catch(e){return false}}
async function loadMedia(f){const isV=f.type.startsWith('video/')||VIDEXT.test(f.name),isA=!isV&&(f.type.startsWith('audio/')||AUDEXT.test(f.name));
 let m=null,why=null;try{m=await loadMedia0(f)}catch(e){why=e}
 const bad=!m?true:m.kind==='video'?(!!m.mpErr||!(await decOK(m))):m.kind==='audio'?!m.dur:false;
 if(!bad)return m;if(!FF_OK()){if(m)return m;throw why}
 if(m)delete MEDIA[m.id];
 if(isA||(m&&m.kind==='audio')){return loadMedia0(await ffConvert(f,'audio'))}
 toast('Converting '+f.name+' with the built-in FFmpeg…',4000);
 try{const r=await loadMedia0(await ffConvert(f,'video','copy'));if(!r.mpErr&&await decOK(r))return r;delete MEDIA[r.id]}catch(e){}
 return loadMedia0(await ffConvert(f,'video','h264'))}
async function audioFromVideo(m){let am=Object.values(MEDIA).find(x=>x.kind==='audio'&&x.fromVideo===m.id);if(am)return am;
 am={id:uid(),kind:'audio',file:m.file,name:m.name.replace(/\.[^.]+$/,'')+' (sound)',fromVideo:m.id,url:m.url};am.el=new Audio(am.url);am.el.preload='auto';
 const ok=await new Promise(r=>{am.el.onloadedmetadata=()=>r(true);am.el.onerror=()=>r(false);setTimeout(()=>r(false),8000)});
 if(!ok||!am.el.duration){if(!FF_OK())throw new Error('This browser cannot read the sound in '+m.name);const wav=await ffConvert(m.file,'audio');const a2=await loadMedia0(wav);a2.name=am.name;a2.fromVideo=m.id;audioPeaks(a2);return a2}
 am.dur=am.el.duration||m.dur;MEDIA[am.id]=am;audioPeaks(am);return am}
async function loadMedia0(f){
 const isV=f.type.startsWith('video/')||VIDEXT.test(f.name),isA=!isV&&(f.type.startsWith('audio/')||AUDEXT.test(f.name));
 const id=uid(),m={id,file:f,name:f.name};
 if(isA){m.kind='audio';m.url=URL.createObjectURL(f);m.el=new Audio(m.url);m.el.preload='auto';await new Promise(r=>{m.el.onloadedmetadata=r;m.el.onerror=r});m.dur=m.el.duration||0}
 else if(isV){m.kind='video';m.url=URL.createObjectURL(f);const el=document.createElement('video');el.playsInline=true;el.setAttribute('playsinline','');el.setAttribute('webkit-playsinline','');el.muted=true;el.preload='auto';el.src=m.url;
  await new Promise((res,rej)=>{el.onloadedmetadata=res;el.onerror=()=>rej(new Error('This browser cannot play '+f.name+(/hev|hvc|quicktime/i.test(f.type)?' (iPhone HEVC video? On Android/Windows choose "Most Compatible" in iPhone Settings › Camera › Formats)':'')));setTimeout(()=>rej(new Error('Timed out loading '+f.name)),20000)});
  await new Promise(res=>{let d=0;const go=()=>{if(!d){d=1;res()}};el.addEventListener('loadeddata',go,{once:true});el.addEventListener('seeked',go,{once:true});try{el.load&&el.readyState<2&&el.play().then(()=>el.pause()).catch(()=>{})}catch(e){}try{el.currentTime=.001}catch(e){}setTimeout(go,3000)});
  m.el=el;m.w=el.videoWidth;m.h=el.videoHeight;m.dur=el.duration;try{const tc=document.createElement('canvas'),th=96;tc.height=th;tc.width=Math.max(1,Math.round(th*el.videoWidth/el.videoHeight));tc.getContext('2d').drawImage(el,0,0,tc.width,th);m.thumb=tc.toDataURL('image/jpeg',.7)}catch(e){}el.addEventListener('seeked',()=>{if(el._pend!=null){const t=el._pend;el._pend=null;if(Math.abs(el.currentTime-t)>.008){el._ps=performance.now();el.currentTime=t}}if(curSrc===el)draw()});
  try{m.mp=await demux(f)}catch(e){m.mpErr=e.message||String(e)}}
 else{m.kind='image';if(/svg/.test(f.type)||/\.svg$/i.test(f.name)){const img=new Image();img.src=URL.createObjectURL(f);await img.decode();m.src=img;m.w=img.naturalWidth||1000;m.h=img.naturalHeight||1000;m.svg=true}
  else{const b=await createImageBitmap(f);m.src=b;m.w=b.width;m.h=b.height}m.dur=3;try{const tc=document.createElement('canvas'),th=96;tc.height=th;tc.width=Math.max(1,Math.round(th*m.w/m.h));tc.getContext('2d').drawImage(m.src,0,0,tc.width,th);m.thumb=m.thumb||tc.toDataURL('image/jpeg',.7)}catch(e){}}
 MEDIA[id]=m;return m}

/* ---- MP4 demux: reads only the index; frames are read from disk on demand (handles huge 4K files) ---- */
async function demux(file){const mp=MP4Box.createFile();let ready=false,info=null,err=null;
 mp.onError=e=>err=e;mp.onReady=i=>{ready=true;info=i};
 let pos=0;const CH=8<<20;
 while(pos<file.size){const buf=await file.slice(pos,pos+CH).arrayBuffer();buf.fileStart=pos;const next=mp.appendBuffer(buf);if(err)throw new Error(String(err));
  if(ready&&!info.isFragmented)break;pos=(typeof next==='number'&&next>pos)?next:pos+buf.byteLength}
 mp.flush();if(!ready)throw new Error('Not an MP4/MOV file');
 const vt=info.videoTracks[0],at=info.audioTracks[0];if(!vt)throw new Error('No video track');
 const out={vt,at,file};out.vs=mp.getTrackSamplesInfo(vt.id)||[];out.as=at?(mp.getTrackSamplesInfo(at.id)||[]):[];
 if(!out.vs.length)throw new Error('No video samples found');
 const ve=mp.getTrackById(vt.id).mdia.minf.stbl.stsd.entries[0],box=ve.avcC||ve.hvcC||ve.vpcC||ve.av1C;
 if(box){const ds=new DataStream(undefined,0,DataStream.BIG_ENDIAN);box.write(ds);out.vdesc=new Uint8Array(ds.buffer,8)}
 const c=vt.codec;out.mux=/^avc/.test(c)?'avc':/^(hvc|hev)/.test(c)?'hevc':/^vp09/.test(c)?'vp9':/^av01/.test(c)?'av1':null;
 if(at){const ae=mp.getTrackById(at.id).mdia.minf.stbl.stsd.entries[0];try{out.adesc=new Uint8Array(ae.esds.esd.descs[0].descs[0].data)}catch(e){}
  try{if(!out.adesc&&ae.dOps){const ds=new DataStream(undefined,0,DataStream.BIG_ENDIAN);ae.dOps.write(ds);out.adesc=new Uint8Array(ds.buffer,8)}}catch(e){}
  out.amux=/^mp4a/.test(at.codec)?'aac':/^opus/i.test(at.codec)?'opus':null;out.aRate=at.audio.sample_rate;out.aCh=at.audio.channel_count}
 const m=vt.matrix;out.rot=m?((Math.round(Math.atan2(m[1]/65536,m[0]/65536)*180/Math.PI)%360)+360)%360:0;
 const ts=out.vs[0].timescale||vt.timescale;out.ts=ts;out.v0=Math.min(...out.vs.slice(0,64).map(s=>s.cts));out.a0=out.as.length?Math.min(...out.as.slice(0,16).map(s=>s.cts)):0;
 const tot=out.vs.reduce((a,s)=>a+s.duration,0)/ts;out.fps=tot?out.vs.length/tot:30;out.rawW=ve.width||vt.video.width;out.rawH=ve.height||vt.video.height;
 out.kbps=tot?out.vs.reduce((a,s)=>a+s.size,0)*8/tot/1000:0;return out}
/* batched on-demand reads */
function makeReader(file,samples){let cache=null,cs=0,ce=-1;return async i=>{if(i<cs||i>ce){cs=i;ce=Math.min(samples.length-1,i+47);const lo=Math.min(...samples.slice(cs,ce+1).map(s=>s.offset)),hi=Math.max(...samples.slice(cs,ce+1).map(s=>s.offset+s.size));
  if(hi-lo>96e6){ce=cs}const L=Math.min(...samples.slice(cs,ce+1).map(s=>s.offset)),H=Math.max(...samples.slice(cs,ce+1).map(s=>s.offset+s.size));cache={lo:L,buf:new Uint8Array(await file.slice(L,H).arrayBuffer())}}
  const s=samples[i];return cache.buf.subarray(s.offset-cache.lo,s.offset-cache.lo+s.size)}}

/* ======================= renderer (shared by preview & export) ======================= */
function geom(sw,sh,baseRot,st){const r=(((baseRot+st.rot)%360)+360)%360,rw=r%180?sh:sw,rh=r%180?sw:sh,k=st.crop;
 const c=k?{x:k.x*rw,y:k.y*rh,w:Math.max(2,k.w*rw),h:Math.max(2,k.h*rh)}:{x:0,y:0,w:rw,h:rh};return{r,rw,rh,c}}
function frameDims(c,f){if(!f||!f.ratio)return{Ow:c.w,Oh:c.h};const R=f.ratio;
 if(f.mode==='fill'){let Oh=c.h,Ow=c.h*R;if(Ow>c.w){Ow=c.w;Oh=c.w/R}return{Ow,Oh}}return c.w/c.h>R?{Ow:c.w,Oh:c.w/R}:{Ow:c.h*R,Oh:c.h}}
function baseMedia(){return mode==='image'?MEDIA[S.image]:MEDIA[S.clips[0]?.media]}
function outSize(){const m=baseMedia();if(!m)return{w:2,h:2};const g=geom(m.w,m.h,0,S),{Ow,Oh}=frameDims(g.c,S.frame),w=S.outW>0?S.outW:Ow;let W=Math.round(w),H=Math.round(Oh*w/Ow);if(mode==='video'){W=even(W);H=even(H)}return{w:W,h:H,Ow,Oh,c:g.c}}
let toneKey='';
function toneActive(st){return st.hl||st.sh||st.wh||st.bl||st.mid}
function updateTone(st){const key=[st.hl,st.sh,st.wh,st.bl,st.mid].join();if(key===toneKey)return;toneKey=key;const n=48,v=[];
 const b=st.bl/100*.2,w=1-st.wh/100*.2,g=Math.pow(2,-st.mid/60);
 for(let i=0;i<n;i++){let x=i/(n-1);x=(x-b)/(w-b);x=clamp(x,0,1);x=Math.pow(x,g);
  x+=st.sh/100*.35*x*Math.pow(1-x,2)*2.2;x+=st.hl/100*.35*x*x*(1-x)*2.2;v.push(clamp(x,0,1).toFixed(4))}
 const s=v.join(' ');for(const id of['fR','fG','fB'])document.getElementById(id).setAttribute('tableValues',s)}
function filterStr(st,k){if(!CANVAS_FILTER)return'none';const f=[];if(toneActive(st)){updateTone(st);f.push('url(#tone)')}
 if(st.bright)f.push(`brightness(${1+st.bright/100})`);if(st.contrast)f.push(`contrast(${1+st.contrast/100})`);
 if(st.sat)f.push(`saturate(${1+st.sat/100})`);if(st.hue)f.push(`hue-rotate(${st.hue}deg)`);
 if(st.gray)f.push(`grayscale(${st.gray/100})`);if(st.sepia)f.push(`sepia(${st.sepia/100})`);if(st.invert)f.push(`invert(${st.invert/100})`);
 if(st.blur)f.push(`blur(${(st.blur/10*k).toFixed(3)}px)`);return f.join(' ')||'none'}
const grainTiles=[];
function grainTile(i){if(!grainTiles.length){for(let n=0;n<6;n++){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),d=x.createImageData(256,256);let s=1234+n*977;for(let p=0;p<d.data.length;p+=4){s=s*16807%2147483647;const v=128+((s%255)-127)*.9;d.data[p]=d.data[p+1]=d.data[p+2]=v;d.data[p+3]=255}x.putImageData(d,0,0);grainTiles.push(c)}}return grainTiles[i%6]}
function sharpen(x,W,H,amt){const a=amt/100*.9;if(a<=0)return;const id=x.getImageData(0,0,W,H),s=id.data,o=new Uint8ClampedArray(s),c=1+4*a,r=W*4;
 for(let y=1;y<H-1;y++){let i=y*r+4;for(let xx=1;xx<W-1;xx++,i+=4){o[i]=c*s[i]-a*(s[i-4]+s[i+4]+s[i-r]+s[i+r]);o[i+1]=c*s[i+1]-a*(s[i-3]+s[i+5]+s[i-r+1]+s[i+r+1]);o[i+2]=c*s[i+2]-a*(s[i-2]+s[i+6]+s[i-r+2]+s[i+r+2])}}
 id.data.set(o);x.putImageData(id,0,0)}
const tmps={};function tmp(n,W,H){let t=tmps[n];if(!t){const cv=document.createElement('canvas');t=tmps[n]={cv,x:cv.getContext('2d')}}if(t.cv.width!==W)t.cv.width=W;if(t.cv.height!==H)t.cv.height=H;const x=t.x;x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='source-over';x.globalAlpha=1;x.filter='none';x.shadowBlur=0;return t}
function snap(x,W,H){const t=tmp('snap',W,H);t.x.clearRect(0,0,W,H);t.x.drawImage(x.canvas,0,0);return t.cv}
function rng(seed){let s=Math.abs(Math.floor(seed*9301+49297))%233280+1;return()=>(s=s*16807%2147483647)/2147483647}
function rgbSplit(x,W,H,d){if(d<.5)return;const src=snap(x,W,H),ch=tmp('ch',W,H);x.globalCompositeOperation='source-over';x.fillStyle='#000';x.fillRect(0,0,W,H);
 for(const[col,dx]of[['#ff0000',-d],['#00ff00',0],['#0000ff',d]]){ch.x.globalCompositeOperation='source-over';ch.x.clearRect(0,0,W,H);ch.x.drawImage(src,0,0);ch.x.globalCompositeOperation='multiply';ch.x.fillStyle=col;ch.x.fillRect(0,0,W,H);x.globalCompositeOperation='lighter';x.drawImage(ch.cv,dx,0)}
 x.globalCompositeOperation='source-over'}
function glitch(x,W,H,amt,seed){const r=rng(seed+1);if(r()>.35+amt/160)return;const src=snap(x,W,H),n=Math.ceil(amt/9);
 for(let i=0;i<n;i++){const y=r()*H,h=Math.max(2,r()*H*.07),dx=(r()-.5)*W*amt/100*.18;x.drawImage(src,0,y,W,h,dx,y,W,h)}
 if(r()<amt/250){x.globalCompositeOperation='difference';x.fillStyle='rgba(139,92,246,.35)';x.fillRect(0,r()*H,W,H*.05*r());x.globalCompositeOperation='source-over'}
 if(r()<.5)rgbSplit(x,W,H,amt/100*W*.012)}
function scanlines(x,W,H,amt){const t=tmp('scan',1,4);t.x.clearRect(0,0,1,4);t.x.fillStyle='#000';t.x.fillRect(0,2,1,2);const p=x.createPattern(t.cv,'repeat'),sc=Math.max(1,H/720);p.setTransform(new DOMMatrix([1,0,0,sc,0,0]));x.globalAlpha=amt/100*.6;x.fillStyle=p;x.fillRect(0,0,W,H);x.globalAlpha=1}
function pixelate(x,W,H,amt){const b=Math.max(2,Math.round(amt/100*Math.max(W,H)/30)),w=Math.max(1,Math.round(W/b)),h=Math.max(1,Math.round(H/b)),t=tmp('pix',w,h);t.x.drawImage(x.canvas,0,0,w,h);x.imageSmoothingEnabled=false;x.drawImage(t.cv,0,0,w,h,0,0,W,H);x.imageSmoothingEnabled=true}
function coverScale(w,h,a){const c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));return Math.max((w*c+h*s)/w,(w*s+h*c)/h)}
const ease=p=>1-Math.pow(1-p,3),easeBack=p=>{const c=1.70158;return 1+(c+1)*Math.pow(p-1,3)+c*Math.pow(p-1,2)};
function animState(L,t,dur){const st={a:1,s:1,dx:0,dy:0,blur:0,frac:1,wipe:1,jit:0};if(t==null)return st;
 const rr=absRange(L,dur)||[0,dur],from=rr[0],to=rr[1],d=Math.max(.05,L.animDur||.6),p=clamp((t-from)/d,0,1),q=clamp((to-t)/d,0,1),e=ease(p),eo=ease(q);
 switch(L.animIn){case'fade':st.a*=p;break;case'pop':st.s*=.5+.5*easeBack(p);st.a*=Math.min(1,p*2);break;case'slideUp':st.dy+=(1-e)*.08;st.a*=p;break;case'slideDown':st.dy-=(1-e)*.08;st.a*=p;break;
  case'slideLeft':st.dx+=(1-e)*.12;st.a*=p;break;case'slideRight':st.dx-=(1-e)*.12;st.a*=p;break;case'zoom':st.s*=1.6-.6*e;st.a*=p;break;case'blur':st.blur+=(1-e)*24;st.a*=p;break;case'wipe':st.wipe=Math.min(st.wipe,e);break;
  case'type':st.frac=clamp((t-from)*18/Math.max(1,(L.value||'').length),0,1);break;case'glitch':if(p<1){const r=rng(Math.floor(t*30));st.jit=(1-p)*.03;st.dx+=(r()-.5)*st.jit;st.a*=r()>.25?1:.2}break;
  case'flicker':if(p<1){const r=rng(Math.floor(t*24));st.a*=r()>(1-p)*.7?1:.1}break}
 switch(L.animOut){case'fade':st.a*=q;break;case'slideDown':st.dy+=(1-eo)*.08;st.a*=q;break;case'slideUp':st.dy-=(1-eo)*.08;st.a*=q;break;case'zoom':st.s*=.6+.4*eo;st.a*=q;break;case'blur':st.blur+=(1-eo)*24;st.a*=q;break;case'wipe':st.wipe=Math.min(st.wipe,eo);break;
  case'glitch':if(q<1){const r=rng(Math.floor(t*30)+7);st.dx+=(r()-.5)*(1-q)*.03;st.a*=r()>.25?q:.1}break}
 return st}
function absRange(L,dur){const D=dur??seqDur();if(L.clip){const i=S.clips.findIndex(c=>c.id===L.clip);if(i<0)return null;const st=clipStart(i),len=clipLen(S.clips[i]);const a=st+Math.min(L.from||0,len-.02);return[a,Math.max(a+.02,Math.min(D,st+(L.to>0?L.to:len)))]}return[L.from||0,L.to>0?L.to:D]}
const visible=(L,t,dur)=>{if(t==null)return true;const r=absRange(L,dur);return!!r&&t>=r[0]-1e-6&&t<r[1]};
function parentSpan(L){if(L.clip){const i=S.clips.findIndex(c=>c.id===L.clip);return i<0?0:seqDur()-clipStart(i)}return seqDur()}
const layerEnd=L=>{if(L.clip){const c=S.clips.find(c=>c.id===L.clip);return L.to>0?L.to:(c?clipLen(c):0)}return L.to>0?L.to:seqDur()};
function parentStart(L){if(L.clip){const i=S.clips.findIndex(c=>c.id===L.clip);return i<0?0:clipStart(i)}return 0}
const keyCache={};
function orientFrame(f,rot,w,h,id){const t=tmp('ori'+id,w,h);t.x.save();t.x.translate(w/2,h/2);t.x.rotate(rot*Math.PI/180);const fw=f.displayWidth||f.width,fh=f.displayHeight||f.height;t.x.drawImage(f,-fw/2,-fh/2,fw,fh);t.x.restore();return t.cv}
function keyLive(ov,src,w0,h0){if(ov.key==='none'||!src)return src;const sc=Math.min(1,960/Math.max(w0,h0)),w=Math.max(2,Math.round(w0*sc)),h=Math.max(2,Math.round(h0*sc)),t=tmp('key'+ov.id,w,h);t.x.clearRect(0,0,w,h);t.x.drawImage(src,0,0,w,h);
 const d=t.x.getImageData(0,0,w,h),p=d.data,col=ov.key==='custom'?ov.keyColor:ov.key,kr=parseInt(col.slice(1,3),16),kg=parseInt(col.slice(3,5),16),kb=parseInt(col.slice(5,7),16),tol=ov.keyTol/100*255,soft=Math.max(1,ov.keySoft/100*255),green=kg>kr&&kg>kb&&ov.key!=='custom',blue=kb>kr&&kb>kg&&ov.key!=='custom';
 for(let i=0;i<p.length;i+=4){const dd=Math.hypot(p[i]-kr,p[i+1]-kg,p[i+2]-kb);if(dd<tol+soft){p[i+3]*=clamp((dd-tol)/soft,0,1);if(green&&p[i+1]>Math.max(p[i],p[i+2]))p[i+1]=Math.max(p[i],p[i+2]);if(blue&&p[i+2]>Math.max(p[i],p[i+1]))p[i+2]=Math.max(p[i],p[i+1])}}
 t.x.putImageData(d,0,0);return t.cv}
/* sequential decoder for video overlays during export: frames come out in order, so each one is decoded once */
class SeqFrames{constructor(m){this.m=m;this.mp=m.mp;this.rd=makeReader(m.file,m.mp.vs);this.q=[];this.cur=null;this.dec=null;this.pos=-1}
 start(t){this.close(true);const mp=this.mp,ts=mp.ts;this.dec=new VideoDecoder({output:f=>this.q.push(f),error:e=>this.err=e});this.dec.configure({codec:mp.vt.codec,codedWidth:mp.rawW,codedHeight:mp.rawH,description:mp.vdesc});
  let si=0;for(let i=0;i<mp.vs.length;i++){if(mp.vs[i].is_sync&&(mp.vs[i].cts-mp.v0)/ts<=t+1e-6)si=i;if((mp.vs[i].cts-mp.v0)/ts>t)break}this.i=si;this.flushed=false}
 async at(t){const mp=this.mp,ts=mp.ts;if(!this.dec||t<this.pos-1e-3)this.start(t);this.pos=t;const tus=t*1e6+mp.v0/ts*1e6;let guard=0;
  while(guard++<5000){while(this.q.length&&this.q[0].timestamp<=tus+500){if(this.cur)this.cur.close();this.cur=this.q.shift()}if(this.q.length||this.err)break;
   if(this.i<mp.vs.length){const s=mp.vs[this.i],data=await this.rd(this.i);this.i++;this.dec.decode(new EncodedVideoChunk({type:s.is_sync?'key':'delta',timestamp:Math.round(s.cts/ts*1e6),duration:Math.round(s.duration/ts*1e6),data}));if(this.dec.decodeQueueSize>3||this.i%4===0)await sleep(0)}
   else if(!this.flushed){this.flushed=true;await this.dec.flush()}else break}
  return this.cur}
 close(keep){this.q.forEach(f=>f.close());this.q=[];if(!keep&&this.cur){this.cur.close();this.cur=null}if(this.dec&&this.dec.state!=='closed')try{this.dec.close()}catch(e){}this.dec=null}}
async function ovFramesAt(P,t,D){const out={};for(const ov of S.overlays){const pr=P[ov.id];if(!pr)continue;const r=absRange(ov,D);if(!r||t<r[0]||t>=r[1])continue;const m=MEDIA[ov.media],sd=Math.max(.05,m.dur-(ov.ovIn||0)),loc=t-r[0];out[ov.id]=await pr.at((ov.ovIn||0)+(ov.loop?loc%sd:Math.min(loc,sd-.04)))}return out}
function syncOvVideos(force){if(mode!=='video')return;S.overlays.forEach(ov=>{const m=MEDIA[ov.media];if(m?.kind!=='video')return;const el=m.el,r=absRange(ov);if(!r||seqT<r[0]||seqT>=r[1]){if(!el.paused)el.pause();return}
 const sd=Math.max(.05,m.dur-(ov.ovIn||0)),loc=seqT-r[0],want=(ov.ovIn||0)+(ov.loop?loc%sd:Math.min(loc,sd-.04));el.muted=true;
 if(playing){if(el.paused)el.play().catch(()=>{});if(Math.abs(el.currentTime-want)>.3)el.currentTime=want}else{if(!el.paused)el.pause();if(force||Math.abs(el.currentTime-want)>.04)el.currentTime=want}})}
function keyed(ov,b){if(ov.key==='none')return b;const col=ov.key==='custom'?ov.keyColor:ov.key,k=ov.id+col+ov.keyTol+ov.keySoft;if(keyCache[ov.id]?.k===k)return keyCache[ov.id].c;
 const w=b.naturalWidth||b.width,h=b.naturalHeight||b.height,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0,w,h);
 const d=x.getImageData(0,0,w,h),p=d.data,kr=parseInt(col.slice(1,3),16),kg=parseInt(col.slice(3,5),16),kb=parseInt(col.slice(5,7),16),tol=ov.keyTol/100*255,soft=Math.max(1,ov.keySoft/100*255);
 const green=kg>kr&&kg>kb&&ov.key!=='custom',blue=kb>kr&&kb>kg&&ov.key!=='custom';
 for(let i=0;i<p.length;i+=4){const dd=Math.hypot(p[i]-kr,p[i+1]-kg,p[i+2]-kb);if(dd<tol+soft){const a=clamp((dd-tol)/soft,0,1);p[i+3]*=a;
  if(green&&p[i+1]>Math.max(p[i],p[i+2]))p[i+1]=Math.max(p[i],p[i+2]);if(blue&&p[i+2]>Math.max(p[i],p[i+1]))p[i+2]=Math.max(p[i],p[i+1])}}
 x.putImageData(d,0,0);keyCache[ov.id]={k,c};return c}
function drawOverlay(x,W,H,ov,t,dur,o){const m=MEDIA[ov.media];if(!m||!visible(ov,t,dur))return;let vs=null;if(m.kind==='video'){vs=(o&&o.ovFrames&&o.ovFrames[ov.id])||m.el;if(vs&&vs.codedWidth&&m.mp?.rot)vs=orientFrame(vs,m.mp.rot,m.w,m.h,ov.id)}const b=m.kind==='video'?keyLive(ov,vs,m.w,m.h):keyed(ov,m.src),an=animState(ov,t,dur),bw=m.w,bh=m.h;
 const w=ov.scale/100*W*an.s,h=w*bh/bw,mg=ov.margin/100*Math.min(W,H);let cx=ov.x*W,cy=ov.y*H;
 if(ov.anchor&&ov.anchor!=='free'){const a=ov.anchor,base=ov.scale/100*W,bH=base*bh/bw;cx=a[1]==='l'?mg+base/2:a[1]==='r'?W-mg-base/2:W/2;cy=a[0]==='t'?mg+bH/2:a[0]==='b'?H-mg-bH/2:H/2}
 cx+=an.dx*W;cy+=an.dy*H;x.save();x.globalAlpha=clamp(ov.opacity/100*an.a,0,1);x.globalCompositeOperation=ov.blend;if(an.blur)x.filter=`blur(${an.blur*W/1920}px)`;x.imageSmoothingQuality='high';
 if(ov.tile){const gx=w*(1+ov.tileGap/100),gy=h*(1+ov.tileGap/100)+h*.2;x.translate(W/2,H/2);x.rotate((ov.rot||-30)*Math.PI/180);const R=Math.hypot(W,H);for(let yy=-R;yy<R;yy+=gy)for(let xx=-R+((yy/gy)%2?gx/2:0);xx<R;xx+=gx)x.drawImage(b,xx-w/2,yy-h/2,w,h)}
 else{if(an.wipe<1){x.beginPath();x.rect(cx-w/2,cy-h/2,w*an.wipe,h);x.clip()}if(ov.cut){const C=cutout(ov,b,bw,bh);let jx=0,jy=0,jr=0;if(ov.cutJit){const q=rng(Math.floor((t||0)*8)+3),k=ov.cutJit/100;jx=(q()-.5)*W*.008*k;jy=(q()-.5)*H*.008*k;jr=(q()-.5)*3*k}x.translate(cx+jx,cy+jy);x.rotate((ov.rot+jr)*Math.PI/180);if(ov.cutShadow){x.shadowColor=`rgba(0,0,0,${ov.cutShadow/100*.6})`;x.shadowBlur=w*.035;x.shadowOffsetX=w*.012;x.shadowOffsetY=w*.022}const w2=w*(1+2*C.px),h2=h*(1+2*C.py);x.drawImage(C.c,-w2/2,-h2/2,w2,h2)}else{x.translate(cx,cy);x.rotate(ov.rot*Math.PI/180);const rr=ov.radius?ov.radius/100*Math.min(w,h)/2:0;if(rr||ov.border){x.beginPath();x.roundRect?x.roundRect(-w/2,-h/2,w,h,rr):x.rect(-w/2,-h/2,w,h)}if(rr){x.save();x.clip();x.drawImage(b,-w/2,-h/2,w,h);x.restore()}else x.drawImage(b,-w/2,-h/2,w,h);if(ov.border){x.lineWidth=ov.border/100*Math.min(W,H)*.02;x.strokeStyle=ov.borderColor;x.stroke()}}}
 x.restore();return{cx,cy,w,h}}
function drawText(x,W,H,T,t,dur){if(!T.value.trim()||!visible(T,t,dur))return;const an=animState(T,t,dur),fs=Math.min(W,H)*T.size/100,lh=fs*T.lineH/100;
 let full=T.upper?T.value.toUpperCase():T.value;const all=full.split('\n');let txt=full;if(an.frac<1)txt=full.slice(0,Math.floor(full.length*an.frac));const lines=txt.split('\n');
 x.save();x.globalAlpha=clamp(an.a,0,1);x.font=`${T.italic?'italic ':''}${T.weight} ${fs}px ${T.font}`;x.textBaseline='middle';x.textAlign=T.align;try{x.letterSpacing=(T.spacing/100*fs).toFixed(2)+'px'}catch(e){}
 const cx=T.x*W+an.dx*W,cy0=T.y*H+an.dy*H,ws=all.map(l=>x.measureText(l).width),bw=Math.max(...ws),bh=all.length*lh;
 x.translate(cx,cy0);x.rotate((T.rot||0)*Math.PI/180);x.scale(an.s,an.s);if(an.blur)x.filter=`blur(${an.blur*H/1080}px)`;
 const left=T.align==='left'?0:T.align==='right'?-bw:-bw/2,top=-bh/2;
 if(an.wipe<1){x.beginPath();x.rect(left-fs,top-fs,(bw+fs*2)*an.wipe,bh+fs*2);x.clip()}
 if(T.box){x.save();x.globalAlpha*=T.boxAlpha/100;x.fillStyle=T.boxColor;const p=fs*.45;x.beginPath();x.roundRect?x.roundRect(left-p,top-p*.6,bw+p*2,bh+p*1.2,fs*.12):x.rect(left-p,top-p*.6,bw+p*2,bh+p*1.2);x.fill();x.restore()}
 lines.forEach((l,i)=>{const y=top+lh/2+i*lh;
  if(T.stroke){x.lineJoin='round';x.lineWidth=T.stroke/100*fs*.18;x.strokeStyle=T.strokeColor;x.strokeText(l,0,y)}
  if(T.glowAmt){x.shadowColor=T.glow;x.shadowBlur=T.glowAmt/100*fs*1.1;x.fillStyle=T.color;x.fillText(l,0,y);x.fillText(l,0,y);x.shadowBlur=0}
  x.fillStyle=T.color;x.fillText(l,0,y)});
 if(an.frac<1&&Math.floor((t||0)*3)%2===0){const li=lines.length-1,lw=x.measureText(lines[li]).width,aw=ws[li]||lw;const lx=T.align==='left'?lw:T.align==='right'?lw-aw:lw-aw/2;x.fillStyle=T.color;x.fillRect(lx+fs*.06,top+li*lh+lh/2-fs*.4,fs*.08,fs*.8)}
 x.restore();return{cx,cy:cy0,w:bw,h:bh,align:T.align}}
function drawSubs(x,W,H,t){const s=S.subs;if(!s.on||t==null)return;const cue=s.cues.find(c=>t>=c.s&&t<c.e);if(!cue)return;const fs=Math.min(W,H)*s.size/100,lh=fs*1.25,lines=cue.text.split('\n');
 x.save();x.font=`${s.weight} ${fs}px ${s.font}`;x.textAlign='center';x.textBaseline='middle';const cy=s.y/100*H-(lines.length-1)*lh;
 lines.forEach((l,i)=>{const y=cy+i*lh,w=x.measureText(l).width;if(s.box){x.globalAlpha=s.box/100;x.fillStyle='#000';x.fillRect(W/2-w/2-fs*.35,y-lh/2,w+fs*.7,lh);x.globalAlpha=1}
  x.lineJoin='round';x.lineWidth=fs*.14;x.strokeStyle='rgba(0,0,0,.9)';if(!s.box)x.strokeText(l,W/2,y);x.fillStyle=s.color;x.fillText(l,W/2,y)});x.restore()}
const CANVAS_FILTER=!/softfx/.test(location.hash)&&(()=>{try{const x=document.createElement('canvas').getContext('2d');x.filter='blur(1px)';return x.filter==='blur(1px)'}catch(e){return false}})();
function colorOps(st){const L=[];
 if(st.bright){const b=1+st.bright/100;L.push([b,0,0,0,0,b,0,0,0,0,b,0])}if(st.contrast){const c=1+st.contrast/100,o=.5*(1-c);L.push([c,0,0,o,0,c,0,o,0,0,c,o])}
 if(st.sat){const v=1+st.sat/100;L.push([.213+.787*v,.715-.715*v,.072-.072*v,0,.213-.213*v,.715+.285*v,.072-.072*v,0,.213-.213*v,.715-.715*v,.072+.928*v,0])}
 if(st.hue){const a=st.hue*Math.PI/180,c=Math.cos(a),n=Math.sin(a);L.push([.213+c*.787-n*.213,.715-c*.715-n*.715,.072-c*.072+n*.928,0,.213-c*.213+n*.143,.715+c*.285+n*.140,.072-c*.072-n*.283,0,.213-c*.213-n*.787,.715-c*.715+n*.715,.072+c*.928+n*.072,0])}
 if(st.gray){const g=1-st.gray/100;L.push([.2126+.7874*g,.7152-.7152*g,.0722-.0722*g,0,.2126-.2126*g,.7152+.2848*g,.0722-.0722*g,0,.2126-.2126*g,.7152-.7152*g,.0722+.9278*g,0])}
 if(st.sepia){const p=1-st.sepia/100;L.push([.393+.607*p,.769-.769*p,.189-.189*p,0,.349-.349*p,.686+.314*p,.168-.168*p,0,.272-.272*p,.534-.534*p,.131+.869*p,0])}
 if(st.invert){const i=st.invert/100,k=1-2*i;L.push([k,0,0,i,0,k,0,i,0,0,k,i])}return L}
function softColor(x,W,H,st){const ops=colorOps(st);if(!ops.length&&!toneActive(st))return;
 let lut=null;if(toneActive(st)){updateTone(st);const v=document.getElementById('fR').getAttribute('tableValues').split(' ').map(Number),n=v.length-1;lut=new Float32Array(256);for(let i=0;i<256;i++){const p=i/255*n,a=Math.floor(p),b=Math.min(n,a+1);lut[i]=v[a]+(v[b]-v[a])*(p-a)}}
 const id=x.getImageData(0,0,W,H),d=id.data,c01=v=>v<0?0:v>1?1:v;for(let i=0;i<d.length;i+=4){let r,g,b;if(lut){r=lut[d[i]];g=lut[d[i+1]];b=lut[d[i+2]]}else{r=d[i]/255;g=d[i+1]/255;b=d[i+2]/255}
  for(const M of ops){const R=c01(M[0]*r+M[1]*g+M[2]*b+M[3]),G=c01(M[4]*r+M[5]*g+M[6]*b+M[7]),B=c01(M[8]*r+M[9]*g+M[10]*b+M[11]);r=R;g=G;b=B}
  d[i]=r*255;d[i+1]=g*255;d[i+2]=b*255}x.putImageData(id,0,0)}

/* ======================= GPU effects (WebGL2) ======================= */
const GFX=(()=>{let gl=null,cv=null,vao=null,okv=null;const P={},T={},F={};
 const VS=`#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
 const HDR=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;`;
 const FS_BRIGHT=HDR+`uniform sampler2D t;uniform float thr,lightR,aspect;uniform vec3 tint;uniform vec2 lightPos;
void main(){vec3 c=texture(t,uv).rgb;float l=dot(c,vec3(.2126,.7152,.0722));vec3 r=c*(max(l-thr,0.)/(1.-thr))*tint;
if(lightR>0.){vec2 d=(uv-lightPos)*vec2(aspect,1.);r+=vec3(smoothstep(lightR,0.,length(d)));}o=vec4(r,1.);}`;
 const FS_BLUR=HDR+`uniform sampler2D t;uniform vec2 dir;
void main(){vec3 s=texture(t,uv).rgb*.227027;s+=(texture(t,uv+dir*1.3846).rgb+texture(t,uv-dir*1.3846).rgb)*.316216;s+=(texture(t,uv+dir*3.2308).rgb+texture(t,uv-dir*3.2308).rgb)*.07027;o=vec4(s,1.);}`;
 const FS_RAYS=HDR+`uniform sampler2D t;uniform vec2 lp;uniform float time,density;
void main(){vec2 d=(uv-lp)/72.*density;vec2 c=uv;float il=1.;vec3 acc=vec3(0.);for(int i=0;i<72;i++){c-=d;acc+=texture(t,c).rgb*il;il*=.968;}
vec2 v=uv-lp;float a=atan(v.y,v.x);float st=.55+.45*sin(a*23.+time*.55)*sin(a*7.-time*.31);o=vec4(acc/72.*st*2.4,1.);}`;
 const FS_MAIN=HDR+`uniform sampler2D tSrc,tDepth,tBloom,tHal,tRays;uniform vec2 res,parOff,tilt;uniform float sharpA,time,parOn,focus,bloomA,halA,raysA,duoA,splitA,htSize,paperA;uniform int htMode;uniform float maskOn;uniform vec2 maskC,maskR;uniform vec3 raysC,duo0,duo1,splitS,splitH;
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p*=2.03;a*=.5;}return v;}
vec2 tiltUV(vec2 q){if(tilt.x==0.&&tilt.y==0.)return q;float asp=res.x/res.y;vec2 p=(q-.5)*vec2(asp,1.);float f=1.8;
float cx=cos(tilt.x),sx=sin(tilt.x),cy=cos(tilt.y),sy=sin(tilt.y);mat3 R=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy)*mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx);
vec3 ux=R*vec3(1,0,0),uy=R*vec3(0,1,0),n=R*vec3(0,0,1),c=vec3(0,0,f),r=vec3(p,f);float tt=dot(c,n)/dot(r,n);vec3 P=r*tt-c;
float z=1.+.6*(abs(sin(tilt.x))+abs(sin(tilt.y)));return vec2(dot(P,ux),dot(P,uy))/z/vec2(asp,1.)+.5;}
vec2 parUV(vec2 q){if(parOn<=0.)return q;vec2 u=q;for(int i=0;i<5;i++){float d=texture(tDepth,u).r;u=q-parOff*(d-focus);}return u;}
vec3 scr(vec3 a,vec3 b){return 1.-(1.-a)*(1.-clamp(b,0.,1.));}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float dotG(vec2 px,float a,float cell,float cov){vec2 q=rot(a)*px/cell;float d=length(fract(q)-.5);float r=sqrt(clamp(cov,0.,1.))*.64;return 1.-smoothstep(r-.07,r+.07,d);}
vec3 cellC(vec2 px,float a,float cell){vec2 q=rot(a)*px/cell;vec2 cc=(floor(q)+.5)*cell;return texture(tSrc,(rot(-a)*cc)/res).rgb;}
void main(){vec2 u=tiltUV(uv);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.){o=vec4(0,0,0,1);return;}vec3 c;
if(parOn>0.&&maskOn>0.){vec2 fu=u-parOff*.7,bu=(u-.5)/1.035+.5+parOff*.3;vec2 dd=(fu-maskC)/maskR;dd.y=max(dd.y,0.);float m=1.-smoothstep(.8,1.,length(dd));c=mix(texture(tSrc,bu).rgb,texture(tSrc,fu).rgb,m);u=mix(bu,fu,m);}else{u=parUV(u);c=texture(tSrc,u).rgb;}
if(sharpA>0.){vec2 px=1./res;vec3 nb=texture(tSrc,u+vec2(px.x,0.)).rgb+texture(tSrc,u-vec2(px.x,0.)).rgb+texture(tSrc,u+vec2(0.,px.y)).rgb+texture(tSrc,u-vec2(0.,px.y)).rgb;c=clamp(c+(c*4.-nb)*sharpA,0.,1.);}
if(bloomA>0.)c=scr(c,texture(tBloom,u).rgb*bloomA);
if(halA>0.)c=scr(c,texture(tHal,u).rgb*halA);
if(raysA>0.)c=scr(c,texture(tRays,uv).rgb*raysC*raysA);
float L=lum(c);
if(duoA>0.)c=mix(c,mix(duo0,duo1,smoothstep(0.,1.,L)),duoA);
if(splitA>0.)c+=(splitS-vec3(lum(splitS)))*splitA*.6*(1.-L)*(1.-L)+(splitH-vec3(lum(splitH)))*splitA*.6*L*L;
if(htSize>0.){vec2 px=uv*res;float cell=htSize;
 if(htMode==1){vec3 s0=cellC(px,.785,cell);float k=dotG(px,.785,cell,1.-lum(s0));c=mix(vec3(.96,.94,.9),vec3(.07),k);}
 else{vec3 cs=cellC(px,.262,cell),ms=cellC(px,1.309,cell),ys=cellC(px,0.,cell),ks=cellC(px,.785,cell);
  float C=dotG(px,.262,cell,1.-cs.r),M=dotG(px,1.309,cell,1.-ms.g),Y=dotG(px,0.,cell,1.-ys.b),K=dotG(px,.785,cell,(1.-max(max(ks.r,ks.g),ks.b))*.85);
  vec3 r=(htMode==2?vec3(1.,.98,.92):vec3(.97,.96,.93))*(1.-C*vec3(1,0,0))*(1.-M*vec3(0,1,0))*(1.-Y*vec3(0,0,1))*(1.-K*.92);
  if(htMode==2){r=mix(r,floor(texture(tSrc,u).rgb*4.)/4.,.22);float e=length(vec2(dFdx(L),dFdy(L)))*7.;r*=1.-smoothstep(.12,.32,e)*.92;}c=r;}}
if(paperA>0.){float n=fbm(uv*res/220.),f=fbm(uv*res*vec2(.5,.015));c*=mix(vec3(1.),vec3(1.,.965,.9)*(.9+.2*n)-.07*f,paperA);}
o=vec4(clamp(c,0.,1.),1.);}`;

 const FS_TRANS=HDR+`uniform sampler2D tFrom,tTo;uniform float p,ratio,time;uniform vec2 res;uniform int kind;
float rnd(vec2 c){return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);}
vec4 F(vec2 u){return(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?vec4(0,0,0,1):texture(tFrom,u);}
vec4 T(vec2 u){return(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?vec4(0,0,0,1):texture(tTo,u);}
float ez(float x){return x<.5?4.*x*x*x:1.-pow(-2.*x+2.,3.)/2.;}
mat2 R2(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float wp(float x,float q){return smoothstep(q-.04,q+.04,x);}
void main(){vec2 u=uv,a=vec2(ratio,1.);float e=ez(p),q=mix(-.05,1.05,e),PI=3.14159;vec4 c;
if(kind==0)c=mix(F(u),T(u),e);
else if(kind==1)c=e<.5?mix(F(u),vec4(0,0,0,1),e*2.):mix(vec4(0,0,0,1),T(u),e*2.-1.);
else if(kind==2)c=e<.5?mix(F(u),vec4(1),e*2.):mix(vec4(1),T(u),e*2.-1.);
else if(kind==3){c=mix(F(u),T(u),smoothstep(.42,.58,p));c.rgb+=vec3(pow(1.-abs(p-.5)*2.,4.));}
else if(kind==4)c=mix(T(u),F(u),wp(u.x,q));
else if(kind==5)c=mix(T(u),F(u),wp(1.-u.x,q));
else if(kind==6)c=mix(T(u),F(u),wp(u.y,q));
else if(kind==7)c=mix(T(u),F(u),wp(1.-u.y,q));
else if(kind==8)c=u.x<1.-e?F(u+vec2(e,0.)):T(u-vec2(1.-e,0.));
else if(kind==9)c=u.x>e?F(u-vec2(e,0.)):T(u+vec2(1.-e,0.));
else if(kind==10)c=u.y<1.-e?F(u+vec2(0.,e)):T(u-vec2(0.,1.-e));
else if(kind==11)c=u.y>e?F(u-vec2(0.,e)):T(u+vec2(0.,1.-e));
else if(kind==12){c=mix(F((u-.5)/(1.+e*2.)+.5),T((u-.5)/(1.35-.35*e)+.5),smoothstep(.35,.65,p));}
else if(kind==13){c=mix(F((u-.5)*(1.+e*1.5)+.5),T((u-.5)*(1.5-.5*e)+.5),smoothstep(.35,.65,p));}
else if(kind==14){float d=length((u-.5)*a),r=e*length(a)*.52;c=mix(T(u),F(u),smoothstep(r-.02,r+.02,d));}
else if(kind==15){float d=length((u-.5)*a),r=(1.-e)*length(a)*.52;c=mix(F(u),T(u),smoothstep(r-.02,r+.02,d));}
else if(kind==16){float d=abs(u.x-.5)*ratio+abs(u.y-.5),r=e*(ratio*.5+.5)*1.04;c=mix(T(u),F(u),smoothstep(r-.02,r+.02,d));}
else if(kind==17){float f=fract(u.y*9.);c=mix(F(u),T(u),smoothstep(f-.08,f+.08,e*1.16-.08));}
else if(kind==18){vec2 cl=floor(u*vec2(9.*ratio,9.));float dl=rnd(cl)*.6;c=mix(F(u),T(u),smoothstep(dl,dl+.4,p));}
else if(kind==19){float s=max(1.,floor(min(p,1.-p)*2.*56.));vec2 px=(floor(u*res/s)+.5)*s/res;c=mix(F(px),T(px),smoothstep(.45,.55,p));}
else if(kind==20){vec2 d=(u-.5)*a;float r=length(d),an=sin(p*PI)*7.*(1.-smoothstep(0.,.75,r));vec2 w=(R2(an)*d)/a+.5;c=mix(F(w),T(w),smoothstep(.3,.7,p));}
else if(kind==21){vec2 d=u-.5;float r=length(d*a);vec2 w=u+normalize(d+1e-5)*sin(r*45.-p*30.)*.025*sin(p*PI);c=mix(F(w),T(w),smoothstep(.25,.75,p));}
else if(kind==22){float m=1.-smoothstep(-.5,0.,-u.x-(-1.+p*1.5));c=mix(F((u-.5)*(1.-m)+.5),T((u-.5)*m+.5),m);}
else if(kind==23){float L=dot(T(u).rgb,vec3(.299,.587,.114)),th=mix(1.15,-.15,e),m=smoothstep(th-.12,th,L);c=mix(F(u),T(u),m);c.rgb+=vec3(1.,.55,.15)*(1.-abs(m-.5)*2.)*.9;}
else if(kind==24){vec2 d=(u-.5)*a;c=mix(F((R2(e*PI)*d*(1.+e))/a+.5),T((R2((e-1.)*PI)*d*(2.-e))/a+.5),smoothstep(.35,.65,p));}
else if(kind==25){vec2 d=u-.5;float an=fract(atan(d.x,d.y)/6.28318+1.);c=mix(T(u),F(u),smoothstep(e-.01,e+.01,an));}
else if(kind==26){float n=rnd(floor(u*res/3.));c=mix(F(u),T(u),smoothstep(n-.05,n+.05,e*1.1-.05));}
else if(kind==27){c=mix(F(u),T(u),smoothstep(.35,.65,p));float s=sin(p*PI),n=rnd(floor(u*res/40.)+floor(time*12.));vec2 d=u-vec2(.2+.6*p,.6);float g=exp(-dot(d*a,d*a)*6.);c.rgb=1.-(1.-c.rgb)*(1.-clamp(vec3(1.,.5,.15)*s*(g*1.4+.25*n),0.,1.));}
else if(kind==28){vec2 h=(u-vec2(.5,.42))*a/(e*1.9+1e-3)*2.;float f=pow(dot(h,h)-1.,3.)-h.x*h.x*h.y*h.y*h.y;c=f<0.?T(u):F(u);}
else if(kind==29){float s=1.-e;c=abs(u.x-.5)<s*.5?F(vec2((u.x-.5)/max(s,1e-3)+.5,u.y)):T(u);}
else if(kind==30){float h=e*.5;vec4 bg=T((u-.5)/(.7+.3*e)+.5);c=u.x<.5-h?F(u+vec2(h,0.)):(u.x>.5+h?F(u-vec2(h,0.)):bg);}
else if(kind==31){float s=sin(p*PI),r=rnd(vec2(floor(u.y*24.),floor(time*24.)));vec2 w=u+vec2((r-.5)*.14*s*step(.55,r),0.);float k=step(.5,p),sh=.014*s;
 c=vec4(mix(F(w+vec2(sh,0)),T(w+vec2(sh,0)),k).r,mix(F(w),T(w),k).g,mix(F(w-vec2(sh,0)),T(w-vec2(sh,0)),k).b,1.);}
else{float s=sin(p*PI)*.014;vec4 f=vec4(0),t=vec4(0);for(int i=0;i<8;i++){vec2 o2=vec2(cos(float(i)*.785),sin(float(i)*.785))*s*vec2(1.,ratio);f+=F(u+o2);t+=T(u+o2);}c=mix(f/8.,t/8.,smoothstep(.2,.8,p));c.rgb+=vec3(.12*sin(p*PI));}
o=vec4(clamp(c.rgb,0.,1.),1.);}`;
 const sh=(ty,src)=>{const x=gl.createShader(ty);gl.shaderSource(x,src);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x};
 const prog=fs=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));p.u={};return p};
 const loc=(p,k)=>k in p.u?p.u[k]:(p.u[k]=gl.getUniformLocation(p,k));
 const params=()=>{gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)};
 function init(){if(okv!==null)return okv;try{cv=document.createElement('canvas');gl=cv.getContext('webgl2',{alpha:false,premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false,powerPreference:'high-performance'});if(!gl)return okv=false;
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  P.bright=prog(FS_BRIGHT);P.blur=prog(FS_BLUR);P.rays=prog(FS_RAYS);P.main=prog(FS_MAIN);P.trans=prog(FS_TRANS);cv.addEventListener('webglcontextlost',e=>{e.preventDefault();okv=null});okv=true}catch(e){console.warn('GPU effects unavailable:',e);okv=false}return okv}
 function upload(n,src){let t=T[n];if(!t){t=T[n]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);params()}gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);return t}
 function target(n,w,h){let f=F[n];if(!f||f.w!==w||f.h!==h){if(f){gl.deleteFramebuffer(f.fb);gl.deleteTexture(f.t)}const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);params();const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);f=F[n]={fb,t,w,h}}return f}
 function pass(p,uni,texs,dst,w,h){gl.useProgram(p);gl.bindFramebuffer(gl.FRAMEBUFFER,dst?dst.fb:null);gl.viewport(0,0,w,h);let i=0;for(const k in texs){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,texs[k]);gl.uniform1i(loc(p,k),i);i++}
  for(const k in uni){const l=loc(p,k),v=uni[k];if(l==null)continue;if(k==='htMode'||k==='kind')gl.uniform1i(l,v);else if(typeof v==='number')gl.uniform1f(l,v);else if(v.length===2)gl.uniform2fv(l,v);else gl.uniform3fv(l,v)}gl.bindVertexArray(vao);gl.drawArrays(gl.TRIANGLES,0,3)}
 function blur2(srcT,a,b,r){pass(P.blur,{dir:[r/a.w,0]},{t:srcT},b,a.w,a.h);pass(P.blur,{dir:[0,r/a.h]},{t:b.t},a,a.w,a.h)}
 function apply(src,depth,W,H,U){if(cv.width!==W)cv.width=W;if(cv.height!==H)cv.height=H;const tS=upload('src',src),tD=depth?upload('depth',depth):tS,qw=Math.max(2,W>>2),qh=Math.max(2,H>>2);let tb=tS,th=tS,tr=tS;
  if(U.bloomA>0){const a=target('bA',qw,qh),b=target('bB',qw,qh);pass(P.bright,{thr:.58,tint:[1,1,1],lightR:0},{t:tS},a,qw,qh);blur2(a.t,a,b,2.2);blur2(a.t,a,b,4.5);blur2(a.t,a,b,8);tb=a.t}
  if(U.halA>0){const a=target('hA',qw,qh),b=target('hB',qw,qh);pass(P.bright,{thr:.7,tint:[1,.3,.1],lightR:0},{t:tS},a,qw,qh);blur2(a.t,a,b,1.6);blur2(a.t,a,b,3.2);th=a.t}
  if(U.raysA>0){const hw=Math.max(2,W>>1),hh=Math.max(2,H>>1),a=target('rA',hw,hh),b=target('rB',hw,hh);pass(P.bright,{thr:.5,tint:[1,1,1],lightR:.1,lightPos:U.lp,aspect:W/H},{t:tS},a,hw,hh);pass(P.rays,{lp:U.lp,time:U.time,density:U.raysLen},{t:a.t},b,hw,hh);tr=b.t}
  pass(P.main,{...U,res:[W,H]},{tSrc:tS,tDepth:tD,tBloom:tb,tHal:th,tRays:tr},null,W,H);return cv}
 function trans(A,B,W,H,kind,p,time){if(cv.width!==W)cv.width=W;if(cv.height!==H)cv.height=H;const ta=upload('tA',A),tb=upload('tB',B);pass(P.trans,{p,kind,ratio:W/H,time,res:[W,H]},{tFrom:ta,tTo:tb},null,W,H);return cv}
 return{init,apply,trans,ok:()=>okv}})();
const hex3=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const needGPU=st=>st.par||st.tiltX||st.tiltY||st.bloom||st.halation||st.rays||st.duo||st.split||st.halftone||st.paper;
const nz=(t,k)=>Math.sin(t*.71+k*1.7)*.55+Math.sin(t*1.33+k*4.1)*.3+Math.sin(t*2.39+k*7.3)*.15;
function lightLeak(x,W,H,amt,T){const R=Math.max(W,H)*.75,cols=['255,120,40','255,60,90','255,200,90'];x.save();x.globalCompositeOperation='screen';
 for(let i=0;i<3;i++){const ph=((T*.06+i*.37)%1.5)-.25,px=W*ph,py=H*(.15+.35*Math.sin(T*.2+i*2)),g=x.createRadialGradient(px,py,0,px,py,R);g.addColorStop(0,`rgba(${cols[i]},${amt/100*.6})`);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,W,H)}x.restore()}
function particles(x,W,H,bok,dust,T){const S0=Math.min(W,H);x.save();x.globalCompositeOperation='screen';
 if(bok){const r=rng(11),n=Math.round(bok/100*38),cols=['255,214,150','255,170,120','196,170,255','150,205,255'];for(let i=0;i<n;i++){const x0=r(),y0=r(),sp=.01+r()*.03,sz=(.02+r()*.07)*S0,c=cols[i%4],a=(.12+r()*.22)*Math.min(1,bok/60);
  const px=(x0+Math.sin(T*.25+i)*.03)*W,py=(((y0-T*sp)%1.2+1.2)%1.2-.1)*H,g=x.createRadialGradient(px,py,0,px,py,sz);g.addColorStop(0,`rgba(${c},${a})`);g.addColorStop(.7,`rgba(${c},${a*.6})`);g.addColorStop(1,`rgba(${c},0)`);x.fillStyle=g;x.beginPath();x.arc(px,py,sz,0,7);x.fill()}}
 if(dust){const r=rng(77),n=Math.round(dust/100*170);for(let i=0;i<n;i++){const x0=r(),y0=r(),sp=.004+r()*.012,sz=(.6+r()*1.8)*S0/1080,tw=.35+.65*Math.abs(Math.sin(T*(1+r()*2)+i));
  const px=((x0+T*sp*.6+Math.sin(T*.5+i)*.01)%1)*W,py=(((y0-T*sp)%1+1)%1)*H;x.fillStyle=`rgba(255,246,225,${tw*.75})`;x.beginPath();x.arc(px,py,sz,0,7);x.fill()}}x.restore()}
const cutCache={};
function cutout(ov,b,bw,bh){const key=ov.id+'|'+ov.cutW+'|'+(keyCache[ov.id]?.k||'');if(cutCache[ov.id]?.key===key)return cutCache[ov.id];
 const sc=Math.min(1,1000/Math.max(bw,bh)),w0=Math.round(bw*sc),h0=Math.round(bh*sc),r=Math.max(2,Math.round(ov.cutW/100*.09*Math.max(w0,h0))),W=w0+r*2+4,H=h0+r*2+4;
 const sil=document.createElement('canvas');sil.width=W;sil.height=H;const sx=sil.getContext('2d');sx.drawImage(b,r+2,r+2,w0,h0);sx.globalCompositeOperation='source-in';sx.fillStyle='#fff';sx.fillRect(0,0,W,H);
 const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),rr=rng(w0+h0);
 for(let k=0;k<36;k++){const a=k/36*Math.PI*2,d=r*(.72+rr()*.45);x.drawImage(sil,Math.cos(a)*d,Math.sin(a)*d);x.drawImage(sil,Math.cos(a)*d*.5,Math.sin(a)*d*.5)}
 x.globalCompositeOperation='source-atop';x.fillStyle='#f8f4ec';x.fillRect(0,0,W,H);for(let i=0;i<900;i++){x.fillStyle=`rgba(120,100,70,${rr()*.08})`;x.fillRect(rr()*W,rr()*H,1+rr()*3,1)}
 x.globalCompositeOperation='source-over';x.drawImage(b,r+2,r+2,w0,h0);return cutCache[ov.id]={key,c,px:(r+2)/w0,py:(r+2)/h0}}
let depthPipe=null;
async function aiDepth(m,frame){busy.show('Preparing AI depth…');try{
 if(!depthPipe){const TF=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.1.2');const dev=navigator.gpu?'webgpu':'wasm';
  depthPipe=await TF.pipeline('depth-estimation','onnx-community/depth-anything-v2-small',{device:dev,dtype:dev==='webgpu'?'fp16':'q8',progress_callback:p=>{if(p.status==='progress'&&p.total)busy.p(p.loaded/p.total,`Downloading depth model (once): ${Math.round(p.loaded/1048576)} / ${Math.round(p.total/1048576)} MB`)}})}
 busy.p(1,'Finding depth…');const c=document.createElement('canvas');c.width=Math.min(m.w,1024);c.height=Math.round(c.width*m.h/m.w);c.getContext('2d').drawImage(frame||m.src,0,0,c.width,c.height);
 const out=await depthPipe(c.toDataURL('image/jpeg',.92)),dc=out.depth.toCanvas(),d=document.createElement('canvas');d.width=m.w;d.height=m.h;d.getContext('2d').drawImage(dc,0,0,m.w,m.h);m.depth=d;
 toast('AI depth ready: parallax now follows the real 3D shape of the picture',5000)}
 catch(e){console.warn(e);toast('AI depth could not load here ('+(e.message||e).slice(0,80)+'). Host the editor on a normal web server to use it. The subject area below still works.',9000)}finally{busy.hide()}}
/* render(src frame) → canvas of exactly W×H */
function render(cv,src,sw,sh,baseRot,st,o){const tr=null;
 const g=geom(sw,sh,baseRot,st);let c=g.c,fr=st.frame;if(o.noCrop){c={x:0,y:0,w:g.rw,h:g.rh};fr=null}
 let{Ow,Oh}=frameDims(c,fr);const W=o.W,H=o.H;
 if(!o.noCrop){const R=W/H;if(Math.abs(Ow/Oh-R)/R>.01){fr={...(fr||{}),ratio:R,mode:fr&&fr.ratio?fr.mode:'blur'};({Ow,Oh}=frameDims(c,fr))}}
 if(cv.width!==W)cv.width=W;if(cv.height!==H)cv.height=H;
 const x=cv.getContext('2d',{willReadFrequently:!!st.sharpen});
 x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='source-over';x.globalAlpha=1;x.filter='none';x.shadowBlur=0;x.fillStyle='#000';x.fillRect(0,0,W,H);
 const live=!o.original&&!o.noCrop,mp=(o.cd&&o.ct!=null)?clamp(o.ct/o.cd,0,1):null,me=mp==null?.5:mp*mp*(3-2*mp),TT=o.time??0;let ms=1,mx=0,my=0,mr=0;
 if(live&&st.kbZoom){const z=st.kbZoom/100;ms*=z>=0?1+z*(mp==null?0:me):1+(-z)*(mp==null?1:1-me)}
 if(live&&(st.kbPanX||st.kbPanY)){const px=st.kbPanX/100*.08,py=st.kbPanY/100*.08;mx+=px*(me-.5)*2;my+=py*(me-.5)*2;ms*=1+2*Math.max(Math.abs(px),Math.abs(py))}
 if(live&&st.drift){const a=st.drift/100;mx+=a*.012*nz(TT,1);my+=a*.012*nz(TT,2);mr+=a*.5*Math.PI/180*nz(TT,3);ms*=1+a*.04}
 const plain=o.original,t=o.time,dur=o.dur,prog=dur?clamp(t/dur,0,1):0,kx=W/Ow,ky=H/Oh,cw=c.w*kx,chh=c.h*ky,md=fr&&fr.ratio?fr.mode:'none';
 let cx=(W-cw)/2,cy=(H-chh)/2;if(tr&&tr.k==='slide'){const e=tr.a*tr.a;cx+=(tr.side==='in'?1:-1)*e*W}
 if(md==='fill'){let px=fr.px||0,py=fr.py||0;if(fr.panAnim&&dur){px+=((fr.px2||0)-px)*ease(prog);py+=((fr.py2||0)-py)*ease(prog)}cx=(W-cw)*(.5+px/200);cy=(H-chh)*(.5+py/200)}
 let filt=plain?'none':filterStr(st,kx);if(tr&&tr.k==='blur'&&!plain)filt=(filt==='none'?'':filt+' ')+`blur(${(tr.a*tr.a*28*W/1920).toFixed(2)}px)`;const zoom=((plain||o.noCrop)?1:(1+st.zoom/100+(dur?st.kb/100*prog:0)))*(tr&&tr.k==='zoom'?1+.7*tr.a*tr.a:1),ang=(plain||o.noCrop)?0:st.straighten*Math.PI/180,zc=ang?coverScale(cw,chh,ang):1;
 const drawContent=(dx,dy,dw,dh,extra,X=x,img=src,nof=false)=>{X.save();X.beginPath();X.rect(dx,dy,dw,dh);X.clip();X.filter=nof?'none':(extra?(filt==='none'?extra:filt+' '+extra):filt);X.imageSmoothingEnabled=true;X.imageSmoothingQuality='high';
  X.translate(dx+dw/2+mx*dw,dy+dh/2+my*dh);if(ang)X.rotate(ang);if(mr)X.rotate(mr);const z=zoom*zc*ms;X.scale(z,z);X.translate(-dw/2,-dh/2);X.scale(dw/c.w,dh/c.h);X.translate(-c.x,-c.y);
  if(st.flipH){X.translate(g.rw,0);X.scale(-1,1)}if(st.flipV){X.translate(0,g.rh);X.scale(1,-1)}
  if(g.r===90){X.translate(g.rw,0);X.rotate(Math.PI/2)}else if(g.r===180){X.translate(g.rw,g.rh);X.rotate(Math.PI)}else if(g.r===270){X.translate(0,g.rh);X.rotate(-Math.PI/2)}
  X.drawImage(img,0,0,sw,sh);X.restore()};
 if(md==='blur'){const sc=Math.max(W/cw,H/chh)*1.12;drawContent((W-cw*sc)/2,(H-chh*sc)/2,cw*sc,chh*sc,`blur(${(Math.max(W,H)/45).toFixed(1)}px) brightness(.5) saturate(1.2)`)}
 drawContent(cx,cy,cw,chh);
 x.setTransform(1,0,0,1,0,0);x.filter='none';
 if(!CANVAS_FILTER&&!plain)softColor(x,W,H,st);
 if(plain)return;
 const sol=(op,fill)=>{x.globalCompositeOperation=op;x.fillStyle=fill;x.fillRect(0,0,W,H);x.globalCompositeOperation='source-over'};
 if(st.temp)sol('soft-light',st.temp>0?`rgba(255,140,30,${st.temp/100*.7})`:`rgba(30,120,255,${-st.temp/100*.7})`);
 if(st.tint)sol('soft-light',st.tint>0?`rgba(200,40,255,${st.tint/100*.6})`:`rgba(40,220,90,${-st.tint/100*.6})`);
 if(st.colorAmt){x.globalAlpha=st.colorAmt/100;sol('color',st.color);x.globalAlpha=1}
 if(st.fade){const v=Math.round(st.fade/100*70);sol('screen',`rgb(${v},${v},${v+6})`)}
 const gpuS=!!st.sharpen&&GFX.init();if(st.sharpen&&!gpuS)sharpen(x,W,H,st.sharpen);
 if((needGPU(st)||gpuS)&&GFX.init()){let dep=null;if(st.par&&o.depth){const d=tmp('depth',W,H);d.x.fillStyle='#000';d.x.fillRect(0,0,W,H);
   if(o.depth){drawContent(cx,cy,cw,chh,'',d.x,o.depth,true)}else{const rx=st.parR/100*W,ry=st.parR/100*H*1.35,ex=st.parX/100*W,ey=st.parY/100*H;d.x.save();d.x.translate(ex,ey);d.x.scale(1,ry/rx);const gr=d.x.createRadialGradient(0,0,0,0,0,rx);gr.addColorStop(0,'#fff');gr.addColorStop(.62,'#fff');gr.addColorStop(1,'#000');d.x.fillStyle=gr;d.x.beginPath();d.x.arc(0,0,rx,0,7);d.x.fill();d.x.restore()}dep=d.cv}
  const sw2=mp==null?1:(2*me-1),pa=st.par/100;
  const U={sharpA:gpuS?st.sharpen/100*.9:0,maskOn:st.par&&!o.depth?1:0,maskC:[st.parX/100,1-st.parY/100],maskR:[st.parR/100,st.parR/100*1.35*W/H*H/W],time:TT,parOn:st.par?1:0,focus:o.depth?.45:.5,parOff:[pa*.05*sw2,-pa*.012*sw2],tilt:[(st.tiltX||0)*Math.PI/180*sw2,(st.tiltY||0)*Math.PI/180*sw2],bloomA:st.bloom/100*1.2,halA:st.halation/100*1.4,raysA:st.rays/100*1.3,raysC:hex3(st.raysColor),lp:[st.raysX/100,1-st.raysY/100],raysLen:.4+st.raysLen/100*1.2,
   duoA:st.duo/100,duo0:hex3(st.duoA),duo1:hex3(st.duoB),splitA:st.split/100,splitS:hex3(st.splitS),splitH:hex3(st.splitH),htSize:st.halftone?Math.max(3,st.halftone/100*Math.min(W,H)/18):0,htMode:st.htMode==='mono'?1:st.htMode==='comic'?2:0,paperA:st.paper/100};
  const gcv=GFX.apply(x.canvas,dep,W,H,U);x.globalCompositeOperation='copy';x.drawImage(gcv,0,0,W,H);x.globalCompositeOperation='source-over'}
 if(st.leak)lightLeak(x,W,H,st.leak,TT);if(st.bokeh||st.dust)particles(x,W,H,st.bokeh,st.dust,TT);
 if(st.pixel)pixelate(x,W,H,st.pixel);if(st.rgb)rgbSplit(x,W,H,st.rgb/1000*W);if(st.glitch)glitch(x,W,H,st.glitch,o.seed||0);if(st.scan)scanlines(x,W,H,st.scan);
 if(st.vignette){const Rr=Math.hypot(W,H)/2,gr=x.createRadialGradient(W/2,H/2,Rr*.35,W/2,H/2,Rr);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,`rgba(0,0,0,${st.vignette/100*.9})`);x.fillStyle=gr;x.fillRect(0,0,W,H)}
 if(st.grain){const p=x.createPattern(grainTile(o.seed||0),'repeat'),sc=Math.max(1,Math.min(W,H)/1080);p.setTransform(new DOMMatrix([sc,0,0,sc,((o.seed||0)*53)%256,((o.seed||0)*97)%256]));x.globalCompositeOperation='overlay';x.globalAlpha=st.grain/100*.55;x.fillStyle=p;x.fillRect(0,0,W,H);x.globalAlpha=1;x.globalCompositeOperation='source-over'}
 if(tr){const a=tr.a;if(tr.k==='fade'){x.globalAlpha=a;x.fillStyle='#000';x.fillRect(0,0,W,H);x.globalAlpha=1}else if(tr.k==='white'){x.globalAlpha=a;x.fillStyle='#fff';x.fillRect(0,0,W,H);x.globalAlpha=1}
  else if(tr.k==='flash'){x.globalCompositeOperation='lighter';x.globalAlpha=Math.pow(a,1.5);x.fillStyle='#fff';x.fillRect(0,0,W,H);x.globalAlpha=1;x.globalCompositeOperation='source-over'}
  else if(tr.k==='glitch'){glitch(x,W,H,40+a*60,(o.seed||0)+17);rgbSplit(x,W,H,a*W*.02)}}
 if(o.noCrop||o.contentOnly)return;
 drawLayers(x,W,H,st,o)}
function drawLayers(x,W,H,st,o){const t=o.time,dur=o.dur;
 if(st.bars){const Rb=st.bars;if(W/H<Rb){const bh=(H-W/Rb)/2;x.fillStyle='#000';x.fillRect(0,0,W,bh);x.fillRect(0,H-bh,W,bh)}}
 o.boxes={o:[],t:[]};
 st.overlays.forEach((ov,i)=>o.boxes.o[i]=drawOverlay(x,W,H,ov,t,dur,o));
 st.texts.forEach((T,i)=>o.boxes.t[i]=drawText(x,W,H,T,t,dur));
 drawSubs(x,W,H,t);
 if(dur&&(st.fadeIn||st.fadeOut)){let a=0;if(st.fadeIn)a=Math.max(a,1-t/st.fadeIn);if(st.fadeOut)a=Math.max(a,1-(dur-t)/st.fadeOut);if(a>0){x.globalAlpha=Math.min(1,a);x.fillStyle='#000';x.fillRect(0,0,W,H);x.globalAlpha=1}}}

/* ======================= preview ======================= */
let rafId=0,lastBoxes=null;const draw=()=>{if(!rafId)rafId=requestAnimationFrame(()=>{rafId=0;drawNow()})};
function currentSource(){if(mode==='image'){const m=MEDIA[S.image];return m&&{src:m.src,w:m.w,h:m.h,m}}
 const a=clipAt(seqT);if(!a)return null;const m=MEDIA[a.c.media];if(!m)return null;return{src:m.kind==='video'?m.el:m.src,w:m.w,h:m.h,a,m}}
function drawNow(){const cs=currentSource();if(!cs)return;const dpr=devicePixelRatio||1,bw=Math.max(50,stage.clientWidth-32)*dpr,bh=Math.max(50,stage.clientHeight-32)*dpr;
 let W,H;if(cropMode){const g=geom(cs.w,cs.h,0,S),k=Math.min(bw/g.rw,bh/g.rh,4);W=Math.round(g.rw*k);H=Math.round(g.rh*k);previewK=W/dpr/g.rw}
 else{const os=outSize(),k=Math.min(bw/os.w,bh/os.h,4);W=Math.max(2,Math.round(os.w*k));H=Math.max(2,Math.round(os.h*k));previewK=W/dpr/os.w}
 const o={W,H,noCrop:cropMode,original:comparing,seed:mode==='video'?Math.floor(seqT*24):0};let st=S;if(mode==='video'){o.time=seqT;o.dur=seqDur();const f=frameState(cs.a?cs.a.i:-1,seqT);st=f.st;o.tr=f.tr;o.ct=f.ct;o.cd=f.cd}o.depth=cs.m?.depth;
 renderFrame(pv,cs.src,cs.w,cs.h,0,st,o);lastBoxes=o.boxes;pv.style.width=W/dpr+'px';pv.style.height=H/dpr+'px';
 if(cropMode)placeCrop();selOutline();hist();updateInfo()}
new ResizeObserver(()=>draw()).observe(stage);
const setHH=()=>{const hh=$('header').offsetHeight,v=$('#viewer'),pin=v&&getComputedStyle(v).position==='sticky'?v.offsetHeight:0;document.documentElement.style.setProperty('--hh',hh+'px');document.documentElement.style.scrollPaddingTop=(hh+pin+8)+'px';document.documentElement.style.scrollPaddingBottom=(($('.tabs')&&getComputedStyle($('.tabs')).position==='fixed')?$('.tabs').offsetHeight+8:0)+'px'};setHH();new ResizeObserver(setHH).observe($('header'));new ResizeObserver(setHH).observe($('#viewer'));addEventListener('resize',setHH);
let hT=0;function hist(){const now=performance.now();if(playing&&now-hT<300)return;hT=now;const hc=$('#hist');if(!hc.offsetParent)return;
 const sw=Math.min(pv.width,320),sh=Math.max(1,Math.round(pv.height*sw/pv.width)),t=tmp('hist',sw,sh);t.x.drawImage(pv,0,0,sw,sh);const d=t.x.getImageData(0,0,sw,sh).data,bins=[new Uint32Array(64),new Uint32Array(64),new Uint32Array(64)];
 for(let i=0;i<d.length;i+=4){bins[0][d[i]>>2]++;bins[1][d[i+1]>>2]++;bins[2][d[i+2]>>2]++}const mx=Math.max(1,...bins.flatMap(b=>[...b].slice(1,63)));
 const x=hc.getContext('2d'),W=hc.width,H=hc.height;x.clearRect(0,0,W,H);x.globalCompositeOperation='lighter';
 ['rgba(255,70,70,.7)','rgba(70,255,120,.7)','rgba(80,130,255,.7)'].forEach((c,j)=>{x.fillStyle=c;x.beginPath();x.moveTo(0,H);for(let i=0;i<64;i++)x.lineTo(i/63*W,H-Math.min(1,bins[j][i]/mx)*H);x.lineTo(W,H);x.fill()});x.globalCompositeOperation='source-over'}
function selOutline(){const b=$('#selBox');let bx=null;const tab=$('.tabs .on')?.dataset.tab;
 if(lastBoxes&&tab==='layers'&&selOv>=0)bx=lastBoxes.o[selOv];if(lastBoxes&&tab==='text'&&selText>=0){const t=lastBoxes.t[selText];if(t)bx={cx:t.align==='left'?t.cx+t.w/2:t.align==='right'?t.cx-t.w/2:t.cx,cy:t.cy,w:t.w,h:t.h}}
 if(!bx||cropMode||S.overlays[selOv]?.tile&&tab==='layers'){b.style.display='none';return}const dpr=devicePixelRatio||1;
 Object.assign(b.style,{display:'block',left:(bx.cx-bx.w/2)/dpr-4+'px',top:(bx.cy-bx.h/2)/dpr-4+'px',width:bx.w/dpr+8+'px',height:bx.h/dpr+8+'px'})}

/* ======================= UI generation & binding ======================= */
const row=([b,l,mn,mx,st=1])=>`<div class="row"><label>${l}</label><input type="range" data-b="${b}" min="${mn}" max="${mx}" step="${st}"><output data-v="${b}"></output></div>`;
const G={ g_mot2:[['l:kbZoom','Zoom in / out',-50,50],['l:kbPanX','Pan ↔',-100,100],['l:kbPanY','Pan ↕',-100,100],['l:drift','Handheld drift',0,100],['l:tiltY','3D swing ↔',-25,25,.5],['l:tiltX','3D tilt ↕',-25,25,.5]],
 g_par:[['l:par','Parallax depth',0,100],['l:parX','Subject X %',0,100],['l:parY','Subject Y %',0,100],['l:parR','Subject size',5,60]],
 g_light:[['l:rays','Sunbeams',0,100],['l:raysX','Sun X %',0,100],['l:raysY','Sun Y %',0,100],['l:raysLen','Beam length',0,100],['l:bokeh','Bokeh orbs',0,100],['l:dust','Floating dust',0,100],['l:leak','Light leaks',0,100],['l:bloom','Bloom',0,100],['l:halation','35mm halation',0,100]],
 g_print:[['l:halftone','Halftone dots',0,100],['l:duo','Duotone',0,100],['l:split','Split-tone',0,100],['l:paper','Paper texture',0,100]],
 g_ovv:[['o:radius','Rounded corners',0,100],['o:border','Border',0,100]],
 g_cut:[['o:cutW','Border width',5,100],['o:cutShadow','Drop shadow',0,100],['o:cutJit','Stop-motion jitter',0,100]],
g_adj:[['l:bright','Brightness',-100,100],['l:contrast','Contrast',-100,100],['l:sat','Saturation',-100,100],['l:hue','Hue',-180,180],['l:temp','Temperature',-100,100],['l:tint','Tint',-100,100],['l:colorAmt','Colour wash',0,100]],
 g_tone:[['l:hl','Highlights',-100,100],['l:sh','Shadows',-100,100],['l:wh','Whites',-100,100],['l:bl','Blacks',-100,100],['l:mid','Midtones',-100,100]],
 g_fx:[['l:sharpen','Sharpen',0,100],['l:blur','Blur',0,40],['l:vignette','Vignette',0,100],['l:grain','Film grain',0,100],['l:fade','Faded blacks',0,100],['l:gray','Black & white',0,100],['l:sepia','Sepia',0,100],['l:invert','Invert',0,100]],
 g_sty:[['l:rgb','RGB split',0,30],['l:glitch','Glitch',0,100],['l:scan','Scanlines',0,100],['l:pixel','Pixelate',0,100]],
 g_pan:[['s:frame.px','Pan X',-100,100],['s:frame.py','Pan Y',-100,100]],g_pan2:[['s:frame.px2','Pan X end',-100,100],['s:frame.py2','Pan Y end',-100,100]],
 g_mot:[['s:zoom','Zoom',0,100],['s:straighten','Straighten',-45,45,.5],['s:kb','Push-in',0,60],['s:fadeIn','Fade in (s)',0,5,.1],['s:fadeOut','Fade out (s)',0,5,.1]],
 g_clip:[['c:speed','Speed ×',.25,4,.05],['c:vol','Volume %',0,200]],g_trans:[['c:trans.dur','Length (s)',.2,4,.05]],
 g_txt:[['t:size','Size',1,40,.5],['t:glowAmt','Glow',0,100],['t:stroke','Outline',0,100],['t:spacing','Spacing',-10,60],['t:lineH','Line height',70,200]],
 g_tpos:[['t:x','X',0,1,.005],['t:y','Y',0,1,.005],['t:rot','Rotation',-180,180]],g_tbox:[['t:boxAlpha','Box %',0,100]],g_tanim:[['t:animDur','Anim length (s)',.1,3,.05]],
 g_subs:[['s:subs.size','Size',2,12,.25],['s:subs.y','Position',50,98],['s:subs.box','Box %',0,100]],
 g_ov:[['o:scale','Size',2,150,.5],['o:opacity','Opacity',0,100],['o:rot','Rotation',-180,180],['o:tileGap','Tile gap',0,300]],g_omargin:[['o:margin','Margin',0,20,.5]],g_okey:[['o:keyTol','Tolerance',0,100],['o:keySoft','Softness',0,100]],
 g_master:[['s:master.vol','Volume %',0,200],['s:master.afIn','Fade in (s)',0,10,.1],['s:master.afOut','Fade out (s)',0,10,.1]],
 g_aud:[['a:vol','Volume %',0,200],['a:fadeIn','Fade in (s)',0,10,.1],['a:fadeOut','Fade out (s)',0,10,.1]]};
for(const[id,rows]of Object.entries(G))$('#'+id).innerHTML=rows.map(row).join('');
$$('.animSel').forEach(s=>s.innerHTML=ANIMS.filter(a=>!s.classList.contains('ovAnim')||a[0]!=='type').map(([v,l])=>`<option value="${v}">${l}</option>`).join(''));
$$('.animOutSel').forEach(s=>s.innerHTML=ANIMS_OUT.map(([v,l])=>`<option value="${v}">${l}</option>`).join(''));
const SW={'None':'linear-gradient(90deg,#e63946,#2a9d8f,#457b9d)','Violet night':'linear-gradient(135deg,#120a2a,#5b21b6,#c084fc)','Cinematic':'linear-gradient(135deg,#1b2a33,#4b5e66,#c2a27a)','Teal & orange':'linear-gradient(135deg,#0e7c86,#2a3b40,#f08a4b)','Cyberpunk':'linear-gradient(135deg,#1a0633,#ff2bd6,#22d3ee)','Matrix':'linear-gradient(135deg,#001a08,#00a844,#7dffa8)','Hacker terminal':'linear-gradient(135deg,#000,#0b3d1f,#22ff88)','Glitch':'linear-gradient(90deg,#ff004c 0 30%,#00e5ff 30% 60%,#1a1a1a 60%)','VHS':'linear-gradient(135deg,#3b2f4a,#b38a9c,#e6d3a3)','Noir':'linear-gradient(135deg,#000,#555,#ddd)','Bleach bypass':'linear-gradient(135deg,#2b2b2b,#7d8285,#d8d4cc)','Duotone violet':'linear-gradient(135deg,#140a2e,#8b5cf6,#e9ddff)','Warm film':'linear-gradient(135deg,#3a2414,#c7843f,#f3d9a4)','Vintage':'linear-gradient(135deg,#4a3b2a,#a48a63,#efe1c2)','Punchy':'linear-gradient(135deg,#ff3d00,#ffd600,#00c853)','Cold steel':'linear-gradient(135deg,#0f1a24,#4b6a82,#c9d8e4)','Matte':'linear-gradient(135deg,#3a3a40,#7a7a80,#c8c4bc)','HDR pop':'linear-gradient(135deg,#0047ff,#00d4ff,#ffe600)','Golden hour':'radial-gradient(circle at 80% 10%,#fff3c4,#f0a23b 40%,#5b2a10)','Dreamy glow':'radial-gradient(circle at 30% 40%,#fff,#f6c6ff 35%,#6b4a8a)','Cinema halation':'radial-gradient(circle at 60% 40%,#fff 5%,#ff5a2a 25%,#120806 60%)','Comic book':'radial-gradient(#111 30%,transparent 32%) 0 0/8px 8px,linear-gradient(135deg,#ffd400,#ff2d55)','Retro print':'radial-gradient(#e63946 30%,transparent 33%) 0 0/7px 7px,#f1e3c6','Black ink':'radial-gradient(#111 35%,transparent 38%) 0 0/6px 6px,#f4efe6','Duotone brand':'linear-gradient(135deg,#1b0a3c,#ffb86b)','Split tone':'linear-gradient(135deg,#1f6bff,#777,#ff9a3c)','Vintage print':'linear-gradient(135deg,#5a4630,#c9ad7f,#efe2c6)','Portra film':'linear-gradient(135deg,#6b4e3d,#d7a98a,#f3e3cf)','Velvia vivid':'linear-gradient(135deg,#0050ff,#00c853,#ff1744)','Moody blue':'linear-gradient(135deg,#0b1a33,#2d4d80,#c9d6ff)','Neon noir':'linear-gradient(135deg,#0a0012,#7b00ff,#ff2bd6)',
 'Cross process':'linear-gradient(135deg,#00b38f,#2a2a2a,#ffe14d)','Lomo':'radial-gradient(circle,#ffcf6e,#d0442e 55%,#120806)','Infrared':'linear-gradient(135deg,#2b0a1f,#c06c94,#ffe6f2)','Arctic':'linear-gradient(135deg,#dff3ff,#9cc3db,#4b6c82)','Autumn':'linear-gradient(135deg,#5b1e05,#d2691e,#ffc04d)',
 'Pastel':'linear-gradient(135deg,#ffd6e7,#d7f1ff,#fff4c2)','High key':'linear-gradient(135deg,#ffffff,#e9e9ee,#c9c9d2)','Low key':'linear-gradient(135deg,#000,#1a1a1f,#55555e)','Instant film':'linear-gradient(135deg,#f2e6c9,#d9b48f,#7f6a59)','Night vision':'linear-gradient(135deg,#001a05,#1f8f3a,#a6ffb5)',
 'Sunset':'linear-gradient(135deg,#2a1240,#ff5e62,#ffc371)','Forest':'linear-gradient(135deg,#0b2614,#2e6b3f,#a3c48a)','Retro 80s':'linear-gradient(135deg,#25005c,#ff2bd6,#00f0ff)','Sepia classic':'linear-gradient(135deg,#2b1d0e,#8a6a43,#e6d3b0)','Clean bright':'linear-gradient(135deg,#ffffff,#9ad0ff,#ffd59a)',
 'Desert':'linear-gradient(135deg,#7a4a1f,#d9a066,#f5deb3)','Cyber teal':'linear-gradient(135deg,#003b40,#00c2c7,#ff7ac8)'};
$('#presets').innerHTML=Object.keys(PRESETS).map(n=>`<button data-p="${n}" title="${n}"><i style="background:${SW[n]||'#333'}"></i><span>${n}</span></button>`).join('');
$('#reframes').innerHTML=REFRAMES.map((r,i)=>`<button data-rf="${i}">${r[0]}</button>`).join('');
const g9=['tl','tc','tr','ml','mc','mr','bl','bc','br'];$('#oGrid').innerHTML=$('#tGrid').innerHTML=g9.map(a=>`<button data-a="${a}" title="${a}">●</button>`).join('');
fillFonts();
$('#p2v').onclick=()=>{if(mode!=='image')return;const id=S.image,sec=+$('#p2vLen').value;MEDIA[id].dur=sec;const c={id:uid(),media:id,in:0,out:sec,speed:1,vol:100,muted:false,look:null,trans:{type:'none',dur:.6}};
 if(!MOTIONK.some(k=>k!=='parX'&&k!=='parY'&&k!=='parR'&&S[k]))Object.assign(S,{kbZoom:14,drift:25});S.clips=[c];delete S.image;mode='video';document.body.classList.add('isvid');selClip=0;seqT=0;syncUI();setSeq(0);meta();commit();toast('Your photo is now an '+sec+' s video clip. Press play, then Export.',6000)};
$('#aiDepthBtn').onclick=async()=>{const cs=currentSource();if(!cs)return;await aiDepth(cs.m,cs.src);depthUI();if(cs.m.depth&&!lookShown().par){setLook({par:55});syncUI()}draw()};
$('#aiDepthClr').onclick=()=>{const cs=currentSource();if(cs?.m){delete cs.m.depth;depthUI();draw()}};
function depthUI(){const cs=currentSource(),has=!!cs?.m?.depth;$('#aiDepthClr').classList.toggle('hide',!has);$('#depthNote').textContent=has?'AI depth map active for this '+(cs.m.kind==='video'?'clip (taken from the current frame)':'photo')+'.':'No AI depth yet: the subject area sliders set what moves forward.';
 $('#gpuNote').textContent=GFX.init()?'Runs on your graphics card (WebGL2), fast even at 4K.':'Your browser has no WebGL2, so these effects are unavailable.'}
$('#transGrid').innerHTML=TRANS.map(([v,l])=>`<button data-tr="${v}">${l}</button>`).join('');
$$('[data-tr]').forEach(b=>b.onclick=()=>{const c=S.clips[selClip];if(!c||selClip===0){toast('Pick the second clip or later: a transition goes into a clip from the one before it.');return}c.trans=c.trans||{type:'none',dur:.8};c.trans.type=b.dataset.tr;if(c.trans.dur<.2)c.trans.dur=.8;syncUI();renderTimeline();draw();commit()});
$('#transPrev').onclick=()=>{const c=S.clips[selClip];if(!c||selClip===0)return;const cut=clipStart(selClip),d=c.trans?.dur||.8;setSeq(Math.max(0,cut-d/2-.6));startPlay();const stopAt=cut+d/2+.6;const chk=()=>{if(!playing)return;if(seqT>=stopAt){stopPlay();return}requestAnimationFrame(chk)};chk()};
$('#transRand').onclick=()=>{const ks=TRANS.map(t=>t[0]).filter(k=>k!=='none');S.clips.forEach((c,i)=>{if(i>0)c.trans={type:ks[Math.floor(Math.random()*ks.length)],dur:c.trans?.dur>=.2?c.trans.dur:.8}});renderTimeline();syncUI();draw();commit();toast('Random transitions on every cut')};
$('#scProj').onclick=()=>{lookScope='project';scopeUI();syncUI();draw()};const toSel=()=>{const a=clipAt(seqT);if(a&&a.i!==selClip)setSeq(clipStart(selClip)+.001)};
$('#scClip').onclick=()=>{lookScope='clip';toSel();scopeUI();syncUI();draw()};
$('#clipLookClear').onclick=()=>{const c=S.clips[selClip];if(c){c.look=null;scopeUI();syncUI();draw();commit()}};
$('#kAdd').onclick=()=>{if(mode!=='video')return;const f=1/fps0();if(S.keys.find(k=>Math.abs(k.t-seqT)<f/2)){toast('There is already a keyframe here');return}if(!S.keys.length&&seqT>.05)S.keys.push({t:0,look:pickLook(S)});S.keys.push({t:+seqT.toFixed(3),look:pickLook(effLook(seqT,-1))});S.keys.sort((a,b)=>a.t-b.t);renderKeys();scopeUI();commit();toast('Keyframe added. Change sliders here, then move the playhead and change them again.')};
$('#kClear').onclick=()=>{if(!S.keys.length)return;const cur=pickLook(effLook(seqT,-1));S.keys=[];Object.assign(S,cur);renderKeys();scopeUI();syncUI();draw();commit()};
$('#transAll').onclick=()=>{const c=S.clips[selClip];if(!c)return;S.clips.forEach((x,i)=>{if(i>0)x.trans=clone(c.trans)});renderTimeline();draw();commit();toast('Transition applied between all clips')};
$('#lookEdit').onclick=()=>{lookScope='clip';toSel();showTab('look');scopeUI();syncUI();draw()};
function bindAll(){$$('.attachSel').forEach(el=>{if(el._f)return;el._f=1;el.addEventListener('focus',()=>{const L=el.dataset.b[0]==='t'?S.texts[selText]:S.overlays[selOv];if(L)L._abs=absRange(L)});el.addEventListener('pointerdown',()=>{const L=el.dataset.b[0]==='t'?S.texts[selText]:S.overlays[selOv];if(L)L._abs=absRange(L)})});
 $$('[data-b]').forEach(el=>{if(el._b)return;el._b=1;const b=el.dataset.b,isR=el.type==='range',isC=el.type==='checkbox',num=isR||el.dataset.num||el.type==='number';
 el.addEventListener(isC||el.tagName==='SELECT'?'change':'input',()=>{let v=isC?el.checked:num?+el.value:el.value;if(el.dataset.num&&el.tagName==='SELECT')v=+el.value;bset(b,v);onChange(b);syncLabels();draw();if(!isR)commitSoon()});
 if(isR){el.addEventListener('change',commit);el.addEventListener('dblclick',()=>{const[r,p]=b.split(':'),d={s:DEF,t:TDEF,o:ODEF,a:ADEF,c:{speed:1,vol:100}}[r];const v=getP(d,p);if(v!==undefined){bset(b,v);onChange(b);syncUI();draw();commit()}})}})}
bindAll();
function onChange(b){if(b==='t:clip'||b==='o:clip'){const L=b[0]==='t'?S.texts[selText]:S.overlays[selOv];if(L&&L._abs){const[a0,b0]=L._abs;if(L.clip){const i=S.clips.findIndex(c=>c.id===L.clip),st=clipStart(i);L.from=+Math.max(0,Math.min(a0-st,clipLen(S.clips[i])-.05)).toFixed(2);L.to=+Math.max(L.from+.1,b0-st).toFixed(2)}else{L.from=+a0.toFixed(2);L.to=+b0.toFixed(2)}}renderTimeline();renderLists()}if(b.startsWith('c:')){fixClip(S.clips[selClip]);renderTimeline()}if(b.startsWith('t:')){if(b==='t:value'||b==='t:font')renderLists();if(/font|weight|italic/.test(b))ensureFonts().then(draw)}
 if(b.startsWith('o:')&&/key/.test(b))delete keyCache[S.overlays[selOv]?.id];if(b.startsWith('a:')||b.startsWith('o:from')||b.startsWith('o:to')||b.startsWith('t:from')||b.startsWith('t:to'))renderTimeline();if(b==='s:subs.font')ensureFonts().then(draw)}
function syncLabels(){$$('input[type=range][data-b]').forEach(el=>{const mn=+el.min,mx=+el.max;el.style.setProperty('--p',((+el.value-mn)/(mx-mn)*100).toFixed(1)+'%')});$$('[data-v]').forEach(o=>{const v=bget(o.dataset.v);o.textContent=v==null?'':(typeof v==='number'?(Math.abs(v)<10&&v%1?v.toFixed(2):Math.round(v*100)/100):v)})}
function syncUI(){try{const O=S.overlays[selOv],m=O&&MEDIA[O.media];$('#ovVidGrp').classList.toggle('hide',!(m&&m.kind==='video'))}catch(e){}try{const c=S.clips[selClip],ok=mode==='video'&&c&&selClip>0;$('#transBody').classList.toggle('hide',!ok);$('#transHint').classList.toggle('hide',!!ok);$('#transInto').textContent=ok?'clip '+(selClip+1):'(select clip 2 or later)';$$('[data-tr]').forEach(b=>b.classList.toggle('on',!!ok&&(c.trans?.type||'none')===b.dataset.tr))}catch(e){}try{depthUI()}catch(e){}scopeUI();renderKeys&&$('#keyList')&&renderKeysLite();$$('[data-b]').forEach(el=>{const v=bget(el.dataset.b);if(v===undefined)return;if(el.type==='checkbox')el.checked=!!v;else if(document.activeElement!==el)el.value=v});
 $('#outW').value=S.outW||'';$('#textProps').classList.toggle('dis',selText<0);$('#ovProps').classList.toggle('dis',selOv<0);$('#audProps').classList.toggle('dis',selAud<0);$('#clipProps').classList.toggle('dis',!S.clips[selClip]);
 const T=S.texts[selText];$$('[data-al]').forEach(b=>b.classList.toggle('on',T?.align===b.dataset.al));const O=S.overlays[selOv];$$('#oGrid [data-a]').forEach(b=>b.classList.toggle('on',O?.anchor===b.dataset.a));
 syncLabels();renderLists();renderTimeline();updateInfo()}
let cs=0;function commitSoon(){clearTimeout(cs);cs=setTimeout(commit,400)}
function commit(){const j=JSON.stringify(S);if(j!==last){undoS.push(last);if(undoS.length>150)undoS.shift();last=j;redoS=[]}$('#undo').disabled=!undoS.length;$('#redo').disabled=!redoS.length;vNote()}
function restore(j){S=JSON.parse(j);mode=S.image?'image':'video';document.body.classList.toggle('isvid',mode==='video');selClip=Math.min(selClip,S.clips.length-1);if(selText>=S.texts.length)selText=S.texts.length-1;if(selOv>=S.overlays.length)selOv=S.overlays.length-1;if(selAud>=S.audio.length)selAud=S.audio.length-1;seqT=Math.min(seqT,seqDur());syncUI();setSeq(seqT);$('#undo').disabled=!undoS.length;$('#redo').disabled=!redoS.length}
function undo(){if(!undoS.length)return;redoS.push(last);last=undoS.pop();restore(last)}
function redo(){if(!redoS.length)return;undoS.push(last);last=redoS.pop();restore(last)}
$('#undo').onclick=undo;$('#redo').onclick=redo;
const cmp=$('#cmp'),setCmp=v=>{comparing=v;cmp.classList.toggle('on',v);draw()};cmp.addEventListener('pointerdown',()=>setCmp(true));['pointerup','pointerleave','pointercancel'].forEach(e=>cmp.addEventListener(e,()=>comparing&&setCmp(false)));
$$('#tabs button').forEach(b=>b.onclick=()=>{showTab(b.dataset.tab);draw();if(innerWidth<900)$('.rack').scrollIntoView({behavior:'smooth',block:'start'})});
$$('[data-p]').forEach(b=>b.onclick=()=>{const keep={hl:S.hl,sh:S.sh,wh:S.wh,bl:S.bl,mid:S.mid};const cur=lookShown(),keepM={};MOTIONK.forEach(k=>keepM[k]=cur[k]);setLook({...LOOK,...keepM,...PRESETS[b.dataset.p]});syncUI();draw();commit()});
$$('[data-rf]').forEach(b=>b.onclick=()=>{const[,r,w]=REFRAMES[+b.dataset.rf];S.frame.ratio=r;S.outW=w;if(!r)S.frame.panAnim=false;syncUI();draw();commit()});
$('#autoLv').onclick=()=>{const cs=currentSource();if(!cs)return;const t=tmp('auto',256,Math.max(1,Math.round(256*cs.h/cs.w)));t.x.drawImage(cs.src,0,0,t.cv.width,t.cv.height);const d=t.x.getImageData(0,0,t.cv.width,t.cv.height).data,L=[];
 for(let i=0;i<d.length;i+=4)L.push(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]);L.sort((a,b)=>a-b);const lo=L[Math.floor(L.length*.005)]/255,hi=L[Math.floor(L.length*.995)]/255,med=L[L.length>>1]/255;
 setLook({bl:clamp(Math.round(lo/.2*100),0,100),wh:clamp(Math.round((1-hi)/.2*100),0,100),mid:clamp(Math.round((.45-med)*120),-60,60),sh:med<.35?20:0});syncUI();draw();commit();toast('Auto levels applied')};

/* ---- transform/crop ---- */
function rotate(d){S.rot=((S.rot+d)%360+360)%360;S.crop=null;draw();commit()}
$('#rotL').onclick=()=>rotate(-90);$('#rotR').onclick=()=>rotate(90);$('#flipH').onclick=()=>{S.flipH=!S.flipH;draw();commit()};$('#flipV').onclick=()=>{S.flipV=!S.flipV;draw();commit()};
$('#outW').addEventListener('change',e=>{let v=Math.round(+e.target.value||0);if(v&&mode==='video')v=even(v);S.outW=v>0?v:0;syncUI();draw();commit()});
function updateInfo(){const m=baseMedia();if(!m)return;if(mode==='video'){if(!playing)vNote()}else ipNote();const o=outSize(),up=o.w>o.Ow+1;$('#sizeNote').textContent=up?`Upscaling past the source (${Math.round(o.Ow)} px wide) adds pixels, not detail.`:S.outW?'Resized with high-quality resampling.':'Exporting at the original pixel size.';$('#sizeNote').className='note'+(up?' warn':'');
 const L=[`<span>Source <b>${m.w} × ${m.h}</b></span>`,`<span>Output <b>${o.w} × ${o.h}</b>${o.w>=3800?' (4K)':''}</span>`];if(mode==='video')L.push(`<span>Length <b>${fmtT(seqDur())}</b> · ${S.clips.length} clip${S.clips.length>1?'s':''}</span>`);$('#outInfo').innerHTML=L.join('')}
const cropEl=$('#crop');function cropUI(){cropEl.classList.toggle('hide',!cropMode);$('#cropActs').classList.toggle('hide',!cropMode);$('#cropBtn').classList.toggle('on',cropMode)}
function cropG(){const cs=currentSource();return geom(cs.w,cs.h,0,S)}
function fitAspect(a,g){let w=g.rw,h=g.rh;if(a){if(w/h>a)w=h*a;else h=w/a}return{x:(g.rw-w)/2,y:(g.rh-h)/2,w,h}}
$('#cropBtn').onclick=()=>{if(!currentSource())return;const g=cropG();cropMode=true;const k=S.crop;draft=k?{x:k.x*g.rw,y:k.y*g.rh,w:k.w*g.rw,h:k.h*g.rh}:+$('#aspect').value?fitAspect(+$('#aspect').value,g):{x:g.rw*.05,y:g.rh*.05,w:g.rw*.9,h:g.rh*.9};cropUI();draw()};
$('#aspect').onchange=()=>{if(!currentSource())return;const g=cropG();if(!cropMode){cropMode=true;cropUI()}draft=fitAspect(+$('#aspect').value,g);draw()};
$('#cropCancel').onclick=()=>{cropMode=false;cropUI();draw()};$('#cropClear').onclick=()=>{S.crop=null;cropMode=false;cropUI();draw();commit()};
$('#cropApply').onclick=()=>{const g=cropG();S.crop={x:draft.x/g.rw,y:draft.y/g.rh,w:draft.w/g.rw,h:draft.h/g.rh};cropMode=false;cropUI();draw();commit()};
function placeCrop(){const k=previewK;Object.assign(cropEl.style,{left:draft.x*k+'px',top:draft.y*k+'px',width:draft.w*k+'px',height:draft.h*k+'px'});$('#cropTag').textContent=Math.round(draft.w)+' × '+Math.round(draft.h)}
let cd=null;cropEl.addEventListener('pointerdown',e=>{e.preventDefault();cropEl.setPointerCapture(e.pointerId);cd={h:e.target.dataset.h||'move',sx:e.clientX,sy:e.clientY,d:{...draft}}});
cropEl.addEventListener('pointermove',e=>{if(!cd)return;const g=cropG(),k=previewK,dx=(e.clientX-cd.sx)/k,dy=(e.clientY-cd.sy)/k,a=+$('#aspect').value,o=cd.d;let{x,y,w,h}=o;
 if(cd.h==='move'){x=clamp(o.x+dx,0,g.rw-o.w);y=clamp(o.y+dy,0,g.rh-o.h)}else{const L=cd.h.includes('w'),Tp=cd.h.includes('n');let x2=o.x+o.w,y2=o.y+o.h;
  if(L)x=clamp(o.x+dx,0,x2-16);else x2=clamp(x2+dx,o.x+16,g.rw);if(Tp)y=clamp(o.y+dy,0,y2-16);else y2=clamp(y2+dy,o.y+16,g.rh);w=x2-x;h=y2-y;
  if(a){h=w/a;if(Tp)y=y2-h;if(y<0||y+h>g.rh){h=Tp?y2:g.rh-y;w=h*a;if(L)x=x2-w}if(Tp)y=y2-h}}draft={x,y,w,h};placeCrop()});
['pointerup','pointercancel'].forEach(t=>cropEl.addEventListener(t,()=>cd=null));

/* ---- dragging layers on the picture ---- */
let drag=null;
pv.addEventListener('pointerdown',e=>{if(cropMode||!lastBoxes)return;const r=pv.getBoundingClientRect(),dpr=devicePixelRatio||1,px=(e.clientX-r.left)*dpr,py=(e.clientY-r.top)*dpr;
 const hit=b=>b&&Math.abs(px-b.cx)<=b.w/2+8&&Math.abs(py-b.cy)<=b.h/2+8;let found=null;
 for(let i=S.texts.length-1;i>=0&&!found;i--){const b=lastBoxes.t[i];if(b){const cx=b.align==='left'?b.cx+b.w/2:b.align==='right'?b.cx-b.w/2:b.cx;if(hit({cx,cy:b.cy,w:b.w,h:b.h}))found={k:'t',i}}}
 for(let i=S.overlays.length-1;i>=0&&!found;i--)if(!S.overlays[i].tile&&hit(lastBoxes.o[i]))found={k:'o',i};
 if(!found)return;pv.setPointerCapture(e.pointerId);if(found.k==='t'){selText=found.i;showTab('text')}else{selOv=found.i;showTab('layers')}
 const L=found.k==='t'?S.texts[found.i]:S.overlays[found.i],b=found.k==='t'?lastBoxes.t[found.i]:lastBoxes.o[found.i];
 drag={L,sx:e.clientX,sy:e.clientY,x0:found.k==='t'?L.x:b.cx/pv.width,y0:found.k==='t'?L.y:b.cy/pv.height,ov:found.k==='o'};syncUI();draw()});
pv.addEventListener('pointermove',e=>{if(!drag)return;const r=pv.getBoundingClientRect();const L=drag.L;if(drag.ov)L.anchor='free';L.x=clamp(drag.x0+(e.clientX-drag.sx)/r.width,0,1);L.y=clamp(drag.y0+(e.clientY-drag.sy)/r.height,0,1);syncLabels();draw()});
pv.addEventListener('pointerup',()=>{if(drag){drag=null;syncUI();commit()}});
function showTab(t){let lbl='';$$('#tabs button').forEach(x=>{const on=x.dataset.tab===t;x.classList.toggle('on',on);if(on)lbl=x.innerHTML});$$('.pane').forEach(p=>p.classList.toggle('on',p.dataset.pane===t));const TT={look:'Looks & colour',frame:'Frame & motion',clip:'Clips & transitions',text:'Text & captions',layers:'Logo & overlays',audio:'Audio',export:'Export'};$('#rackhead').innerHTML=lbl.replace(/<\/svg>.*/,'</svg>')+`<span>${TT[t]||''}</span>`}

/* ======================= lists: clips, texts, overlays, audio, captions ======================= */
/* ---- trim bars ---- */
function clipCuts(L){const ps=parentStart(L),out=[];let a=0;S.clips.forEach(c=>{a+=clipLen(c);if(a>ps+.01&&a<seqDur()-.01)out.push(a-ps)});return out}
const TRIMS={tTrim:{L:()=>S.texts[selText],get(L){const m=parentSpan(L);return{max:m,a:L.from||0,b:Math.min(layerEnd(L),m),cuts:L.clip?clipCuts(L):null}},set(L,a,b,m){L.from=+a.toFixed(2);L.to=(!L.clip&&b>=m-.02)?0:+b.toFixed(2)}},
 oTrim:{L:()=>S.overlays[selOv],get(L){const m=parentSpan(L);return{max:m,a:L.from||0,b:Math.min(layerEnd(L),m),cuts:L.clip?clipCuts(L):null}},set(L,a,b,m){L.from=+a.toFixed(2);L.to=(!L.clip&&b>=m-.02)?0:+b.toFixed(2)}},
 aTrim:{L:()=>S.audio[selAud],get(L){const md=MEDIA[L.media],m=md?.dur||1;return{max:m,a:L.offset||0,b:L.len>0?Math.min(m,L.offset+L.len):m,peaks:md?.peaks}},set(L,a,b,m){L.offset=+a.toFixed(2);L.len=b>=m-.02&&!L.loop?0:+(b-a).toFixed(2)}}};
function drawTrim(id){const el=$('#'+id);if(!el)return;const T=TRIMS[id],L=T.L();if(!L){el.style.opacity=.4;return}el.style.opacity=1;const g=T.get(L),W=el.clientWidth||300;
 const pa=g.max?g.a/g.max*100:0,pb=g.max?g.b/g.max*100:100;el.querySelector('.sel').style.cssText=`left:${pa}%;width:${pb-pa}%`;el.querySelector('[data-e=a]').style.left=pa+'%';el.querySelector('[data-e=b]').style.left=pb+'%';
 $('#'+id+'A').textContent=fmtT(g.a);$('#'+id+'B').textContent=fmtT(g.b);$('#'+id+'L').textContent='Length '+fmtT(g.b-g.a);
 const cv=el.querySelector('canvas'),H=el.clientHeight||44,dpr=devicePixelRatio||1;cv.width=W*dpr;cv.height=H*dpr;const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);
 if(g.peaks){x.fillStyle='rgba(52,211,153,.55)';const n=g.peaks.length;for(let i=0;i<n;i++){const v=g.peaks[i]*H*dpr*.8;x.fillRect(i/n*cv.width,(H*dpr-v)/2,Math.max(1,cv.width/n-1),v)}}
 else{x.fillStyle='rgba(255,255,255,.06)';for(let i=0;i<W*dpr;i+=8*dpr)x.fillRect(i,H*dpr*.35,4*dpr,H*dpr*.3)}
 if(g.cuts){x.fillStyle='rgba(251,191,36,.9)';g.cuts.forEach(ct=>x.fillRect(ct/g.max*cv.width-dpr,0,2*dpr,cv.height))}}
Object.keys(TRIMS).forEach(id=>{const el=$('#'+id);if(!el)return;let d=null;
 el.addEventListener('pointerdown',e=>{const T=TRIMS[id],L=T.L();if(!L)return;el.setPointerCapture(e.pointerId);const g=T.get(L),r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*g.max;
  let w=e.target.dataset.e||(e.target.classList.contains('sel')?'m':(Math.abs(x-g.a)<Math.abs(x-g.b)?'a':'b'));d={w,x0:e.clientX,g,r};if(w!=='m')move(e)});
 const move=e=>{if(!d)return;const T=TRIMS[id],L=T.L(),{g,r}=d,dx=(e.clientX-d.x0)/r.width*g.max,x=clamp((e.clientX-r.left)/r.width*g.max,0,g.max);let a=g.a,b=g.b;const minL=.1;
  if(d.w==='a')a=Math.min(x,b-minL);else if(d.w==='b')b=Math.max(x,a+minL);else{const len=g.b-g.a;a=clamp(g.a+dx,0,g.max-len);b=a+len}T.set(L,a,b,g.max);drawTrim(id);renderTimeline();draw()};
 el.addEventListener('pointermove',move);el.addEventListener('pointerup',()=>{if(d){d=null;syncUI();commit()}})});
function attachOptions(){const o=`<option value="">Timeline: stays put when clips move</option>`+S.clips.map((c,i)=>`<option value="${c.id}">Starts in clip ${i+1} (${esc(MEDIA[c.media]?.name||'')}), moves with it</option>`).join('');$$('.attachSel').forEach(s=>{const v=s.value;s.innerHTML=o;s.value=v})}
async function audioPeaks(m){try{const ab=m.buf||(m.buf=await new OfflineAudioContext(1,1,44100).decodeAudioData(await m.file.arrayBuffer()));const d=ab.getChannelData(0),n=240,step=Math.floor(d.length/n)||1,p=[];let mx=0;
 for(let i=0;i<n;i++){let v=0;for(let j=i*step;j<(i+1)*step&&j<d.length;j+=8)v=Math.max(v,Math.abs(d[j]));p.push(v);mx=Math.max(mx,v)}m.peaks=p.map(v=>v/(mx||1));drawTrim('aTrim')}catch(e){}}
function renderLists(){attachOptions();['tTrim','oTrim','aTrim'].forEach(drawTrim);
 $('#clipList').innerHTML=S.clips.map((c,i)=>{const m=MEDIA[c.media];return`<div class="item ${i===selClip?'sel':''}" data-ci="${i}"><span>${i+1}. ${esc(m?.name||'?')}</span><b class="tc">${fmtT(clipLen(c))}${c.speed!==1?' ×'+c.speed:''}</b></div>`}).join('')||'<p class="note">No clips yet.</p>';
 $('#textList').innerHTML=S.texts.map((t,i)=>`<div class="item ${i===selText?'sel':''}" data-ti="${i}"><span style="font-family:${esc(t.font)}">${esc(t.value.split('\n')[0]||'(empty)')}</span><button class="sm ic ghost" data-zu="t${i}" title="Bring forward" ${i===S.texts.length-1?'disabled':''}>▲</button><button class="sm ic ghost" data-zd="t${i}" title="Send backward" ${i===0?'disabled':''}>▼</button></div>`).join('')||'<p class="note">No text yet. Add a title, a lower third or a call to action.</p>';
 $('#ovList').innerHTML=S.overlays.map((o,i)=>{const m=MEDIA[o.media];return`<div class="item ${i===selOv?'sel':''}" data-oi="${i}"><img alt="" src="${m?.thumb||''}"><span>${esc(m?.name||'?')}${o.tile?' (tiled)':''}</span><button class="sm ic ghost" data-zu="o${i}" title="Bring forward" ${i===S.overlays.length-1?'disabled':''}>▲</button><button class="sm ic ghost" data-zd="o${i}" title="Send backward" ${i===0?'disabled':''}>▼</button></div>`}).join('')||'<p class="note">No overlays yet.</p>';
 $('#audList').innerHTML=S.audio.map((a,i)=>`<div class="item ${i===selAud?'sel':''}" data-ai="${i}"><span>♪ ${esc(MEDIA[a.media]?.name||'?')}</span><b class="tc">@${fmtT(a.start)}</b></div>`).join('')||'<p class="note">Add music, sound effects or a voice-over.</p>';
 $$('[data-zu],[data-zd]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();const k=b.dataset.zu||b.dataset.zd,arr=k[0]==='t'?S.texts:S.overlays,i=+k.slice(1),j=i+(b.dataset.zu?1:-1);if(j<0||j>=arr.length)return;[arr[i],arr[j]]=[arr[j],arr[i]];if(k[0]==='t')selText=j;else selOv=j;syncUI();draw();commit()});
 $$('[data-ci]').forEach(e=>e.onclick=()=>{selClip=+e.dataset.ci;setSeq(clipStart(selClip)+.001);syncUI()});
 $$('[data-ti]').forEach(e=>e.onclick=()=>{selText=+e.dataset.ti;syncUI();draw()});
 $$('[data-oi]').forEach(e=>e.onclick=()=>{selOv=+e.dataset.oi;syncUI();draw()});
 $$('[data-ai]').forEach(e=>e.onclick=()=>{selAud=+e.dataset.ai;syncUI()});
 renderCues()}
function renderCues(){const el=$('#cueList');el.innerHTML=S.subs.cues.map((c,i)=>`<div class="cue"><input type="number" step="0.1" value="${c.s.toFixed(2)}" data-cs="${i}"><input type="number" step="0.1" value="${c.e.toFixed(2)}" data-ce="${i}"><input type="text" value="${esc(c.text.replace(/\n/g,' / '))}" data-ct="${i}"><button data-cx="${i}" title="Delete">×</button></div>`).join('')||'<p class="note">Import an .srt file or add captions at the playhead. Use " / " for a line break.</p>';
 el.querySelectorAll('[data-cs]').forEach(e=>e.onchange=()=>{S.subs.cues[+e.dataset.cs].s=+e.value;sortCues();commit();draw()});
 el.querySelectorAll('[data-ce]').forEach(e=>e.onchange=()=>{S.subs.cues[+e.dataset.ce].e=+e.value;commit();draw()});
 el.querySelectorAll('[data-ct]').forEach(e=>e.oninput=()=>{S.subs.cues[+e.dataset.ct].text=e.value.replace(/\s*\/\s*/g,'\n');draw();commitSoon()});
 el.querySelectorAll('[data-cx]').forEach(e=>e.onclick=()=>{S.subs.cues.splice(+e.dataset.cx,1);renderCues();commit();draw()})}
function sortCues(){S.subs.cues.sort((a,b)=>a.s-b.s);renderCues()}
/* texts */
$('#tAdd').onclick=()=>{const t={...clone(TDEF),id:uid(),clip:''};if(S.texts.length){t.y=.5;t.value='New text';t.size=6}if(mode==='video'){const a=clipAt(seqT);if(a){t.clip=a.c.id;t.from=+a.local.toFixed(2);t.to=0}}S.texts.push(t);selText=S.texts.length-1;ensureFonts().then(draw);syncUI();draw();commit()};
$('#tDup').onclick=()=>{const t=S.texts[selText];if(!t)return;const n={...clone(t),id:uid(),y:clamp(t.y-.1,0,1)};S.texts.push(n);selText=S.texts.length-1;syncUI();draw();commit()};
$('#tDel').onclick=()=>{if(selText<0)return;S.texts.splice(selText,1);selText=Math.min(selText,S.texts.length-1);syncUI();draw();commit()};
$$('[data-al]').forEach(b=>b.onclick=()=>{const T=S.texts[selText];if(!T)return;T.align=b.dataset.al;syncUI();draw();commit()});
$$('#tGrid [data-a]').forEach(b=>b.onclick=()=>{const T=S.texts[selText];if(!T)return;const a=b.dataset.a;T.align=a[1]==='l'?'left':a[1]==='r'?'right':'center';T.x=a[1]==='l'?.05:a[1]==='r'?.95:.5;T.y=a[0]==='t'?.1:a[0]==='b'?.88:.5;syncUI();draw();commit()});
const relT=L=>clamp(seqT-parentStart(L),0,parentSpan(L));
$('#tFromHere').onclick=()=>{const T=S.texts[selText];if(T){T.from=+relT(T).toFixed(2);if(T.to>0&&T.to<=T.from)T.to=0;syncUI();draw();commit()}};$('#tToHere').onclick=()=>{const T=S.texts[selText];if(T){const v=relT(T);if(v>(T.from||0)){T.to=+v.toFixed(2);syncUI();draw();commit()}}};
$('#fontUp').onclick=()=>$('#fontFile').click();
$('#fontFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const name=f.name.replace(/\.[^.]+$/,'').replace(/[^\w ]+/g,' ').trim()||'Custom';const ff=new FontFace(name,await f.arrayBuffer());await ff.load();document.fonts.add(ff);userFonts.push(name);fillFonts();
 const T=S.texts[selText];if(T){T.font=famCss(name);syncUI();draw();commit()}toast('Font added: '+name)}catch(err){toast('Could not load that font file')}e.target.value=''};
/* overlays */
let ovKind='overlay';$('#wmAdd').onclick=()=>{ovKind='wm';$('#ovFile').click()};$('#ovAdd').onclick=()=>{ovKind='overlay';$('#ovFile').click()};
$('#ovFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const m=await loadMedia(f);if(m.kind==='audio')throw new Error('Choose an image or a video');if(m.kind==='image')m.thumb=URL.createObjectURL(f);if(m.kind==='video'){m.el.loop=false;m.el.addEventListener('seeked',()=>draw())}
 const o={...clone(ODEF),id:uid(),media:m.id,clip:''};if(ovKind==='overlay'){o.anchor='mc';o.scale=35;o.opacity=100;if(mode==='video'){const a=clipAt(seqT);if(a){o.clip=a.c.id;o.from=0;o.to=0}}}if(m.kind==='video'){o.anchor='tr';o.scale=34;o.opacity=100;o.radius=12;o.border=0;if(ovKind==='wm'){o.anchor='br';o.scale=20}}S.overlays.push(o);selOv=S.overlays.length-1;syncUI();syncOvVideos(true);draw();commit()}catch(err){toast('Could not add overlay: '+err.message)}};
$('#ovDel').onclick=()=>{if(selOv<0)return;S.overlays.splice(selOv,1);selOv=Math.min(selOv,S.overlays.length-1);syncUI();draw();commit()};
$$('#oGrid [data-a]').forEach(b=>b.onclick=()=>{const O=S.overlays[selOv];if(!O)return;O.anchor=b.dataset.a;O.tile=false;syncUI();draw();commit()});
$('#oFromHere').onclick=()=>{const O=S.overlays[selOv];if(O){O.from=+relT(O).toFixed(2);if(O.to>0&&O.to<=O.from)O.to=0;syncUI();draw();commit()}};$('#oToHere').onclick=()=>{const O=S.overlays[selOv];if(O){const v=relT(O);if(v>(O.from||0)){O.to=+v.toFixed(2);syncUI();draw();commit()}}};
/* captions */
function parseSRT(txt){const out=[];txt.replace(/\r/g,'').split(/\n\n+/).forEach(b=>{const m=b.match(/(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)/);if(!m)return;const ts=(h,mi,s,ms)=>+h*3600+ +mi*60+ +s+ +ms/1000;
 const lines=b.split('\n'),i=lines.findIndex(l=>l.includes('-->'));out.push({s:ts(m[1],m[2],m[3],m[4]),e:ts(m[5],m[6],m[7],m[8]),text:lines.slice(i+1).join('\n').replace(/<[^>]+>/g,'').trim()})});return out}
const srtT=t=>{const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=Math.floor(t%60),ms=Math.round((t%1)*1000);return`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')},${String(ms).padStart(3,'0')}`};
$('#srtIn').onclick=()=>$('#srtFile').click();
$('#srtFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const c=parseSRT(await f.text());if(!c.length){toast('No captions found in that file');return}S.subs.cues=c;S.subs.on=true;syncUI();draw();commit();ensureFonts().then(draw);toast(c.length+' captions imported')};
$('#srtOut').onclick=()=>{if(!S.subs.cues.length){toast('No captions yet');return}save(new Blob([S.subs.cues.map((c,i)=>`${i+1}\n${srtT(c.s)} --> ${srtT(c.e)}\n${c.text}\n`).join('\n')],{type:'text/plain'}),baseName()+'.srt')};
$('#cueAdd').onclick=()=>{S.subs.cues.push({s:+seqT.toFixed(2),e:+(seqT+2.5).toFixed(2),text:'Caption text'});sortCues();commit();draw()};
/* audio tracks */
$('#aAdd').onclick=()=>$('#aFile').click();
$('#detachAud').onclick=async()=>{const c=S.clips[selClip],m=c&&MEDIA[c.media];if(!m||m.kind!=='video'){toast('Pick a video clip first');return}if(!m.mp?.at){toast('This clip has no sound');return}
 try{busy.show('Detaching sound…');const am=await audioFromVideo(m);
  const st=clipStart(selClip);S.audio.push({...clone(ADEF),id:uid(),media:am.id,start:+st.toFixed(3),offset:+c.in.toFixed(3),len:+clipLen(c).toFixed(3),vol:c.vol,fadeIn:0,fadeOut:0});c.muted=true;selAud=S.audio.length-1;
  syncUI();renderTimeline();commit();showTab('audio');toast('Sound moved to its own track. Drag its end on the timeline to let it play over the next clips.',7000)}catch(e){toast('Could not detach: '+(e.message||e))}finally{busy.hide()}};
$('#aFile').onchange=async e=>{for(const f of e.target.files){try{let m=await loadMedia(f);if(m.kind==='video'){if(m.mp&&!m.mp.at){toast(f.name+' has no sound');continue}busy.show('Taking the sound from '+f.name+'…');try{m=await audioFromVideo(m)}finally{busy.hide()}toast('Added the sound from '+f.name)}if(m.kind!=='audio')continue;audioPeaks(m);S.audio.push({...clone(ADEF),id:uid(),media:m.id,start:+seqT.toFixed(2)});selAud=S.audio.length-1}catch(err){toast('Could not add '+f.name+': '+(err.message||err),6000)}}e.target.value='';syncUI();commit()};
$('#aDel').onclick=()=>{if(selAud<0)return;S.audio.splice(selAud,1);selAud=Math.min(selAud,S.audio.length-1);syncUI();commit()};
$('#aHere').onclick=()=>{const a=S.audio[selAud];if(a){a.start=+seqT.toFixed(2);syncUI();commit()}};
$('#aCutA').onclick=()=>{const a=S.audio[selAud];if(!a)return;const loc=seqT-a.start,m=MEDIA[a.media];if(loc<=0){toast('Move the playhead inside the track first');return}a.offset=+(a.offset+loc).toFixed(2);a.start=+seqT.toFixed(2);if(a.len>0)a.len=+Math.max(.1,a.len-loc).toFixed(2);syncUI();commit();toast('Track start trimmed')};
$('#aCutB').onclick=()=>{const a=S.audio[selAud];if(!a)return;const loc=seqT-a.start;if(loc<=.1){toast('Move the playhead inside the track first');return}a.len=+loc.toFixed(2);syncUI();commit();toast('Track end trimmed')};

/* ======================= timeline & playback ======================= */
function fixClip(c){if(!c)return;const m=MEDIA[c.media];const D=m.kind==='video'?m.dur:3600;c.in=clamp(+c.in||0,0,D-.04);c.out=clamp(+c.out||D,c.in+.04,m.kind==='video'?D:3600);c.speed=clamp(+c.speed||1,.25,4)}
function renderTimeline(){if(mode!=='video')return;const D=Math.max(.01,seqDur()),wrap=$('#tlClips');let s=0;
 let cutAt=0;const marks=S.clips.map((c,i)=>{const L=clipLen(c);const h=i>0?`<i class="tmark ${c.trans&&c.trans.type!=='none'?'on':''}" data-tm="${i}" title="${c.trans&&c.trans.type!=='none'?esc((TRANS.find(t=>t[0]===c.trans.type)||[])[1]||''):'Add a transition'}" style="left:${cutAt/D*100}%">⧓</i>`:'';cutAt+=L;return h}).join('');
 const tlW=$('#tl').clientWidth||800,chH=wrap.clientHeight||58;
 wrap.innerHTML=S.clips.map((c,i)=>{const L=clipLen(c),m=MEDIA[c.media];if(m?.kind==='video'&&!m.stripReq)makeStrip(m);const fs=m?.strip?filmstrip(m,c,L/D*tlW,chH):'',sl=i===selClip,h=`<div class="clip ${m?.kind==='image'?'img':''} ${sl?'sel':''}" style="left:${s/D*100}%;width:calc(${L/D*100}% - 3px);${m?.thumb&&!fs?`background-image:url(${m.thumb})`:''}" data-tc="${i}">${fs}${sl?'<u class="ta" data-ct="a" title="Drag to trim the start"></u><u class="tb" data-ct="b" title="Drag to trim the end"></u><b class="cx" data-cx="'+i+'" title="Delete this clip" aria-label="Delete clip">×</b>':''}<div class="cl">${i>0&&c.trans&&c.trans.type!=='none'?'⇢ ':''}${esc(m?.name||'')}${c.look?' ✦':''}${c.muted?' 🔇':''}</div><span class="cd">${fmtT(L)}${c.speed!==1?' · ×'+c.speed:''}</span></div>`;s+=L;return h}).join('')+marks;
 {const mt=Math.max(4,Math.floor(($('#tl').clientWidth||800)/80)),st=[1/fps0(),.1,.25,.5,1,2,5,10,15,30,60,120,300,600].find(x=>D/x<=mt)||1200;let r='';for(let t=0;t<=D+1e-6;t+=st){const p=t/D*100;r+=`<i style="left:${p}%"></i>${p<96?`<span style="left:${p}%">${t>=60?Math.floor(t/60)+':'+String(Math.round(t%60)).padStart(2,'0'):(st<1/fps0()+1e-6?Math.floor(t)+'s '+Math.round((t%1)*fps0())+'f':st<1?t.toFixed(st<.5?2:1)+'s':Math.round(t)+'s')}</span>`:''}`}$('#tlRuler').innerHTML=r}
 const lane=(id,items,col)=>{const its=items.filter(Boolean),ends=[],rh=innerWidth<900?26:22;$(id).classList.toggle('none',!its.length);const rowOf=[];its.map((x,n)=>n).sort((p,q)=>its[p][0]-its[q][0]).forEach(n=>{const[a,b]=its[n];let r=ends.findIndex(e=>e<=a+1e-3);if(r<0){r=ends.length;ends.push(b)}else ends[r]=b;rowOf[n]=r});$(id).style.height=Math.max(1,ends.length)*rh-2+'px';$(id).innerHTML=its.map(([a,b,k,lbl],n)=>`<i ${k?`data-lk="${k}"`:''} class="${k&&((k[0]==='t'&&+k.slice(1)===selText)||(k[0]==='o'&&+k.slice(1)===selOv)||(k[0]==='a'&&+k.slice(1)===selAud))?'on':''}" title="${esc(lbl||'')}" style="top:${rowOf[n]*rh}px;height:${rh-2}px;left:${clamp(a/D,0,1)*100}%;width:${Math.max(.4,(clamp(b/D,0,1)-clamp(a/D,0,1))*100)}%;background:${col}">${k?'<u class="ea"></u><u class="eb"></u>':''}<em>${esc(lbl||'')}</em></i>`).join('')};
 $('#laneK').classList.toggle('none',!S.keys.length);$('#laneK').innerHTML=S.keys.map(k=>`<i style="left:calc(${clamp(k.t/D,0,1)*100}% - 4px);width:8px;background:#fbbf24;transform:rotate(45deg) scale(.8)"></i>`).join('');
 lane('#laneT',[...S.texts.map((t,i)=>{const r=absRange(t,D);return r&&[r[0],r[1],'t'+i,'T  '+t.value.split('\n')[0]]}),...S.subs.cues.map(c=>[c.s,c.e,'',c.text])],'#8b5cf6');lane('#laneO',S.overlays.map((o,i)=>{const r=absRange(o,D);return r&&[r[0],r[1],'o'+i,MEDIA[o.media]?.name||'logo']}),'#38bdf8');
 lane('#laneA',S.audio.map(a=>{const m=MEDIA[a.media],len=a.len||(a.loop?D:Math.max(0,(m?.dur||0)-a.offset));return[a.start,a.start+len,'a'+S.audio.indexOf(a),'♪ '+(m?.name||'')]}),'#34d399');
 $('#tDur').textContent=fmtT(D);updateHead()}
let tlZ=1;const tlWrap=()=>$('#tlWrap');
function maxZoom(){return clamp(seqDur()*fps0()*14/Math.max(200,tlWrap().clientWidth),2,400)}
function setZoom(z,ax){const w=tlWrap(),tlEl=$('#tl');if(!w)return;z=clamp(z,1,maxZoom());const r=tlEl.getBoundingClientRect(),wr=w.getBoundingClientRect(),x=ax??(r.left+seqT/Math.max(.01,seqDur())*r.width);const f=(x-r.left)/Math.max(1,r.width);
 tlZ=z;tlEl.style.width=(z*100)+'%';const nw=tlEl.getBoundingClientRect().width;if(!tlcOn())w.scrollLeft=f*nw-(x-wr.left);$('#tlZoom').max=maxZoom().toFixed(1);$('#tlZoom').value=z;$('#tlZv').textContent=(z<10?z.toFixed(1):Math.round(z))+'×';renderTimeline()}
function followHead(){const w=tlWrap();if(!w||tlZ<=1.01)return;const hx=seqT/Math.max(.01,seqDur())*$('#tl').clientWidth;if(hx<w.scrollLeft+30||hx>w.scrollLeft+w.clientWidth-30)w.scrollLeft=hx-w.clientWidth*.3}
function updateHead(){if(mode!=='video')return;const D=Math.max(.01,seqDur());$('#tlHead').style.left=seqT/D*100+'%';if(tlcOn())centerHead();else if(playing)followHead();$('#tNow').textContent=fmtT(seqT);const a=clipAt(seqT);$('#tClip').textContent=a?`${a.i+1}/${S.clips.length}`:'–'}
function setSeq(t,noSeek){if(mode!=='video'||!S.clips.length)return;seqT=clamp(t,0,seqDur());const a=clipAt(seqT);if(!a)return;const m=MEDIA[a.c.media];
 if(m.kind==='video'){const el=m.el;if(curSrc!==el){if(curSrc&&curSrc.pause)curSrc.pause();curSrc=el}el.playbackRate=a.c.speed;el.volume=a.c.muted?0:Math.min(1,a.c.vol/100*S.master.vol/100);if(playing)el.muted=!!a.c.muted;
  const want=a.c.in+a.local*a.c.speed;if(!noSeek&&Math.abs(el.currentTime-want)>.01)seekEl(el,want);else draw()}else{if(curSrc&&curSrc.pause)curSrc.pause();curSrc=m.src;draw()}
 syncOvVideos();updateHead();if(!playing&&(S.keys.length||lookScope==='clip'))syncLabelsLook()}
function syncLabelsLook(){$$('[data-b^="l:"]').forEach(el=>{const v=bget(el.dataset.b);if(v!==undefined&&document.activeElement!==el)el.value=v});syncLabels()}
const tl=$('#tl');let tlDrag=false;
$('#tlZi').onclick=()=>setZoom(tlZ*1.6);$('#tlZi2').onclick=()=>setZoom(tlZ*1.6);$('#tlZo2').onclick=()=>setZoom(tlZ/1.6);$('#tlZo').onclick=()=>setZoom(tlZ/1.6);$('#tlFit').onclick=()=>setZoom(1);$('#tlZoom').oninput=e=>setZoom(+e.target.value);
$('#tlWrap').addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();setZoom(tlZ*Math.exp(-e.deltaY*.012),e.clientX)}},{passive:false});
{let pz=null;const pts=new Map(),wr=$('#tlWrap');wr.addEventListener('touchstart',e=>{if(e.touches.length===2){const d=Math.abs(e.touches[0].clientX-e.touches[1].clientX);pz={d,z:tlZ,x:(e.touches[0].clientX+e.touches[1].clientX)/2}}},{passive:true});
 wr.addEventListener('touchmove',e=>{if(pz&&e.touches.length===2){e.preventDefault();const d=Math.abs(e.touches[0].clientX-e.touches[1].clientX);setZoom(pz.z*d/Math.max(10,pz.d),pz.x)}},{passive:false});wr.addEventListener('touchend',()=>pz=null)}
let TD=null;
function snapT(t,px){const D=seqDur(),w=tl.getBoundingClientRect().width||1,tol=8/w*D,pts=[0,D,seqT];let a=0;S.clips.forEach(c=>{a+=clipLen(c);pts.push(a)});let best=t,bd=tol;for(const p of pts){const d=Math.abs(p-t);if(d<bd){bd=d;best=p}}return best}
function placeAbs(L,a,b,keepClip){const D=seqDur();a=clamp(a,0,D);b=clamp(b,a+.05,D);
 if(L.clip!==undefined&&L.clip!==''&&L.clip!=null){let ci=S.clips.findIndex(c=>c.id===L.clip);if(!keepClip){const at=clipAt(Math.min(a+1e-4,D-1e-4));if(at){L.clip=at.c.id;ci=at.i}}const st=clipStart(ci),len=clipLen(S.clips[ci]);L.from=+clamp(a-st,0,len-.05).toFixed(2);const e=clamp(b-st,L.from+.05,D-st);L.to=+e.toFixed(2)}
 else{L.from=+a.toFixed(2);L.to=b>=D-.02?0:+b.toFixed(2)}}
tl.addEventListener('pointerdown',e=>{if(mode!=='video')return;const r=tl.getBoundingClientRect(),D=seqDur(),x0=e.clientX;tl.setPointerCapture(e.pointerId);clearTimeout(holdT);
 const cx=e.target.closest('[data-cx]');if(cx){TD=null;delClip(+cx.dataset.cx);return}
 const ct=e.target.closest('[data-ct]');if(ct){const i=+ct.closest('[data-tc]').dataset.tc,c=S.clips[i];if(playing)stopPlay();selClip=i;TD={type:'ctrim',i,edge:ct.dataset.ct,in0:c.in,out0:c.out,x0,D0:D,W0:r.width,moved:false};showTrimTip(e,c,ct.dataset.ct);return}
 const lk=e.target.closest('[data-lk]');
 if(lk){const k=lk.dataset.lk,i=+k.slice(1),kind=k[0];if(kind==='t'){selText=i;showTab('text')}else if(kind==='o'){selOv=i;showTab('layers')}else{selAud=i;showTab('audio')}
  const L=kind==='t'?S.texts[i]:kind==='o'?S.overlays[i]:S.audio[i];const edge=e.target.classList.contains('ea')?'a':e.target.classList.contains('eb')?'b':'m';
  let a0,b0;if(kind==='a'){const m=MEDIA[L.media];a0=L.start;b0=L.start+(L.len||(L.loop?D-L.start:Math.max(.1,(m?.dur||0)-L.offset)))}else{[a0,b0]=absRange(L,D)}
  TD={type:'layer',kind,L,edge,a0,b0,off0:L.offset,len0:b0-a0,x0,r,D,el:lk,moved:false,hold:tlcOn()&&edge==='m'};if(TD.hold)armHold();else lk.classList.add('drag');syncUI();draw();return}
 const tm=e.target.closest('[data-tm]');if(tm){selClip=+tm.dataset.tm;showTab('clip');renderLists();syncUI();if(!S.clips[selClip].trans||S.clips[selClip].trans.type==='none'){S.clips[selClip].trans={type:'cross',dur:.8};renderTimeline();draw();commit();toast('Crossfade added. Pick another effect in the Clips panel.')}TD=null;return}
 const c=e.target.closest('[data-tc]');if(c){const i=+c.dataset.tc;selClip=i;TD={type:'clip',i,x0,r,el:c,moved:false,hold:tlcOn()};renderLists();syncUI();
  const sel=$('#tlClips [data-tc="'+i+'"]');if(sel){TD.el=sel}if(TD.hold){armHold();return}}
 else TD={type:'seek',tap:tlcOn(),x0};if(!TD.tap)tlMove(e)});
tl.addEventListener('pointermove',e=>{if(!TD)return;if(TD.type==='seek'){if(!TD.tap)tlMove(e);return}const dxp=e.clientX-TD.x0;if(!TD.moved&&Math.abs(dxp)<4)return;
 if(TD.hold&&!TD.armed){if(Math.abs(dxp)>6)clearTimeout(holdT);return}
 if(TD.type==='ctrim'){TD.moved=true;clipTrimMove(e,dxp);return}
 TD.moved=true;
 if(TD.type==='clip'){const el=$('#tlClips [data-tc="'+TD.i+'"]');if(el){el.classList.add('drag');el.style.transform=`translateX(${dxp}px)`}
  const x=(e.clientX-TD.r.left)/TD.r.width*seqDur();let acc=0,ins=0,pos=0;S.clips.forEach((c,k)=>{const L=clipLen(c);if(x>acc+L/2)ins=k+1;acc+=L});acc=0;S.clips.forEach((c,k)=>{if(k<ins)acc+=clipLen(c)});TD.ins=ins;
  const m=$('#tlIns');m.style.display='block';m.style.left=(acc/seqDur()*100)+'%';return}
 const dt=dxp/TD.r.width*TD.D,{L,kind,edge,a0,b0,D}=TD;
 if(kind==='a'){const m=MEDIA[L.media];if(edge==='m'){L.start=+snapT(Math.max(0,a0+dt)).toFixed(2)}
  else if(edge==='a'){let d=snapT(a0+dt)-a0;d=clamp(d,-TD.off0,TD.len0-.1);L.start=+(a0+d).toFixed(2);L.offset=+(TD.off0+d).toFixed(2);L.len=+(TD.len0-d).toFixed(2)}
  else{const nb=snapT(b0+dt);L.len=+Math.max(.1,nb-a0).toFixed(2);if(m&&!L.loop)L.len=Math.min(L.len,+(m.dur-L.offset).toFixed(2))}}
 else{if(edge==='m'){let na=snapT(a0+dt);const len=b0-a0;na=clamp(na,0,D-len);placeAbs(L,na,na+len,false)}
  else if(edge==='a'){const ps=parentStart(L);placeAbs(L,clamp(snapT(a0+dt),ps,b0-.1),b0,true)}
  else{const pe=parentStart(L)+parentSpan(L);placeAbs(L,a0,clamp(snapT(b0+dt),a0+.1,pe),true)}}
 renderTimeline();draw();const lk=$(`[data-lk="${kind}${kind==='t'?S.texts.indexOf(L):kind==='o'?S.overlays.indexOf(L):S.audio.indexOf(L)}"]`);lk&&lk.classList.add('drag')});
const tlUp=e=>{clearTimeout(holdT);if(!TD)return;const t=TD;TD=null;$('#tlIns').style.display='none';$('#tlTip').style.display='none';$$('#tlClips .lift').forEach(x=>x.classList.remove('lift'));
 if(t.type==='ctrim'){if(t.moved)clipTrimEnd(t);else syncUI();return}
 if(t.type==='seek'&&t.tap){if(e&&e.type==='pointerup'&&Math.abs(e.clientX-t.x0)<8)tlMove(e);return}
 if(t.type==='clip'&&t.moved&&t.ins!=null){let to=t.ins;if(to>t.i)to--;if(to!==t.i){const c=S.clips.splice(t.i,1)[0];S.clips.splice(to,0,c);selClip=to;toast('Clip moved to position '+(to+1))}syncUI();setSeq(clipStart(selClip)+.001);commit();return}
 if(t.type==='layer'&&t.moved){syncUI();draw();commit();return}if(t.type!=='seek')syncUI()};
tl.addEventListener('pointerup',tlUp);tl.addEventListener('pointercancel',tlUp);
tl.insertAdjacentHTML('beforeend','<div id="tlTip"></div>');
tl.addEventListener('touchmove',e=>{if(TD&&(TD.armed||TD.type==='ctrim'||(TD.type==='layer'&&!TD.hold)))e.preventDefault()},{passive:false});
tl.addEventListener('contextmenu',e=>{if(tlcOn())e.preventDefault()});
let holdT=0;function armHold(){clearTimeout(holdT);holdT=setTimeout(()=>{if(!TD||!TD.hold)return;TD.armed=true;try{navigator.vibrate&&navigator.vibrate(12)}catch(_){}const el=TD.type==='clip'?$('#tlClips [data-tc="'+TD.i+'"]'):TD.el;el&&el.classList.add(TD.type==='clip'?'lift':'drag');toast(TD.type==='clip'?'Drag to move the clip':'Drag to move',1500)},380)}
function showTrimTip(e,c,edge){const tip=$('#tlTip'),r=tl.getBoundingClientRect();tip.style.display='block';tip.style.left=(e.clientX-r.left)+'px';tip.style.top='18px';tip.textContent=(edge==='a'?'Start ':'End ')+fmtT(edge==='a'?c.in:c.out)+' · '+fmtT(clipLen(c))}
function clipTrimMove(e,dxp){const t=TD,c=S.clips[t.i],m=MEDIA[c.media];if(!c)return;const ds=dxp/t.W0*t.D0*c.speed,isImg=m?.kind!=='video',mx=isImg?3600:m.dur;
 if(t.edge==='a'){if(isImg)c.out=+clamp(t.out0-ds,c.in+.1,mx).toFixed(3);else c.in=+clamp(t.in0+ds,0,t.out0-.1).toFixed(3)}else c.out=+clamp(t.out0+ds,c.in+.1,mx).toFixed(3);
 tl.style.width=Math.max(tlWrap().clientWidth,t.W0*seqDur()/t.D0)+'px';renderTimeline();showTrimTip(e,c,t.edge);
 const st=clipStart(t.i);setSeq(t.edge==='a'?st+.001:st+clipLen(c)-.02)}
function clipTrimEnd(t){const w=tlWrap(),cw=tl.getBoundingClientRect().width;tlZ=clamp(cw/Math.max(1,w.clientWidth),1,maxZoom());tl.style.width=(tlZ*100)+'%';fixClip(S.clips[t.i]);syncUI();setZoom(tlZ);commit();toast('Clip trimmed to '+fmtT(clipLen(S.clips[t.i])),1800)}
function delClip(i){if(i==null||!S.clips[i])return;if(S.clips.length<2){toast('A project needs at least one clip. Use Open to start over.');return}if(playing)stopPlay();const nm=MEDIA[S.clips[i].media]?.name||'clip';S.clips.splice(i,1);selClip=Math.min(i,S.clips.length-1);syncUI();setSeq(Math.min(seqT,seqDur()));renderTimeline();commit();toast('Deleted '+nm+'. Undo with Ctrl/⌘+Z or the ↶ button.',3000)}
function seekEl(el,t){const now=performance.now();if(el.seeking&&now-(el._ps||0)<600){el._pend=t;return}el._pend=null;el._ps=now;el.currentTime=t}
let progX=null;const COARSE_MQ=matchMedia('(pointer:coarse)');function tlcOn(){return document.body.classList.contains('tlc')}
function centerHead(){const w=tlWrap();if(!w)return;const hx=seqT/Math.max(.01,seqDur())*$('#tl').clientWidth;if(Math.abs(w.scrollLeft-hx)>.75){progX=hx;w.scrollLeft=hx}}
function setTlc(){const on=COARSE_MQ.matches;if(on===tlcOn())return;document.body.classList.toggle('tlc',on);if(mode==='video'){renderTimeline();if(!on)setZoom(tlZ)}}
setTlc();try{COARSE_MQ.addEventListener('change',setTlc)}catch(e){}
tlWrap().addEventListener('scroll',()=>{if(!tlcOn()||mode!=='video')return;const w=tlWrap();if(progX!=null&&Math.abs(w.scrollLeft-progX)<1.5){progX=null;return}progX=null;if(TD&&TD.type!=='seek')return;if(playing)stopPlay();
 const tw=$('#tl').clientWidth;if(tw<1)return;setSeq(clamp(w.scrollLeft/tw,0,1)*seqDur())},{passive:true});
function filmstrip(m,c,px,h){const S_=m.strip,tw=Math.max(16,h*S_.tw/S_.th),k=clamp(Math.ceil(px/tw),1,240),span=c.out-c.in;let o='';for(let j=0;j<k;j++){const t=c.in+(j+.5)/k*span,ix=clamp(Math.floor(t/m.dur*S_.n),0,S_.n-1);o+=`<s style="width:${100/k}%;background-image:url(${S_.url});background-size:${S_.n*100}% 100%;background-position:${S_.n>1?ix/(S_.n-1)*100:0}% 0"></s>`}return `<div class="fs">${o}</div>`}
async function makeStrip(m){m.stripReq=1;try{const v=document.createElement('video');v.muted=true;v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';v.src=m.el.currentSrc||m.el.src;
 await new Promise(res=>{let d=0;const go=()=>{if(!d){d=1;res()}};v.addEventListener('loadeddata',go,{once:true});v.addEventListener('error',go,{once:true});setTimeout(go,8000)});if(!v.videoWidth)return;
 try{await v.play();v.pause()}catch(_){}
 const n=Math.round(clamp(m.dur/1.2,6,48)),th=64,tw=Math.max(8,Math.round(th*v.videoWidth/v.videoHeight)),cv=document.createElement('canvas');cv.width=tw*n;cv.height=th;const x=cv.getContext('2d');
 for(let k=0;k<n;k++){const t=Math.min(m.dur-.05,(k+.5)/n*m.dur);await new Promise(r=>{let d=0;const go=()=>{if(!d){d=1;r()}};v.addEventListener('seeked',go,{once:true});v.currentTime=t;setTimeout(go,1500)});try{x.drawImage(v,k*tw,0,tw,th)}catch(_){}}
 const b=await new Promise(r=>cv.toBlob(r,'image/jpeg',.75));m.strip={url:URL.createObjectURL(b),n,tw,th};v.removeAttribute('src');try{v.load()}catch(_){}if(mode==='video')renderTimeline()}catch(e){}}
$('#delC').onclick=()=>delClip(selClip);$('#dupC').onclick=()=>$('#cDup').click();
function setTheme(t){t=t==='light'?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('tcs-theme',t)}catch(e){}const mc=document.querySelector('meta[name=theme-color]');if(mc)mc.content=t==='light'?'#f3f2f8':'#0c0b10';
 const b=$('#themeBtn');b.querySelector('use').setAttribute('href',t==='light'?'#i-moon':'#i-sun');b.title=t==='light'?'Switch to dark theme':'Switch to light theme';try{if(mode)draw()}catch(e){}}
$('#themeBtn').onclick=()=>setTheme(document.documentElement.dataset.theme==='light'?'dark':'light');setTheme(document.documentElement.dataset.theme);
{const vw=$('#viewer'),tr=$('.transport');const upd=()=>{const R=document.documentElement.style,vh=vw.getBoundingClientRect().height,th=tr.getBoundingClientRect().height;R.setProperty('--vh',vh+'px');R.setProperty('--th',th+'px');const st=getComputedStyle(tr).position==='sticky';R.scrollPaddingTop=st?(($('header').getBoundingClientRect().height||52)+vh+th+8)+'px':''};try{const ro=new ResizeObserver(upd);ro.observe(vw);ro.observe(tr)}catch(e){}addEventListener('resize',upd);upd()}
function tlMove(e){const r=tl.getBoundingClientRect();if(playing)stopPlay();setSeq((e.clientX-r.left)/r.width*seqDur())}
let playT0=0,playS0=0;
function startPlay(){if(seqT>=seqDur()-.05)seqT=0;playing=true;$('#play').innerHTML='<svg class="i"><use href="#i-pause"/></svg>';playS0=seqT;playT0=performance.now();setSeq(seqT);startClip();syncAudio(true);requestAnimationFrame(tick)}
function stopPlay(){playing=false;S.overlays.forEach(ov=>{const m=MEDIA[ov.media];if(m?.kind==='video')m.el.pause()});$('#play').innerHTML='<svg class="i"><use href="#i-play"/></svg>';if(curSrc?.pause)curSrc.pause();S.audio.forEach(a=>MEDIA[a.media]?.el?.pause());draw()}
function startClip(){const a=clipAt(seqT);if(!a)return;const m=MEDIA[a.c.media];if(m.kind==='video'){m.el.muted=!!a.c.muted;m.el.playbackRate=a.c.speed;m.el.play().catch(()=>{})}playS0=seqT;playT0=performance.now()}
function tick(){if(!playing)return;const a=clipAt(seqT),m=a&&MEDIA[a.c.media];
 if(m?.kind==='video'){seqT=a.start+(m.el.currentTime-a.c.in)/a.c.speed;if(m.el.currentTime>=a.c.out-.03||m.el.ended){const nx=a.start+a.len+.001;if(nx>=seqDur()-.01){seqT=seqDur();stopPlay();updateHead();return}setSeq(nx,false);startClip()}}
 else{seqT=playS0+(performance.now()-playT0)/1000;if(a&&seqT>=a.start+a.len){if(seqT>=seqDur()-.01){stopPlay();return}setSeq(seqT);startClip()}}
 syncAudio(false);syncOvVideos();drawNow();updateHead();requestAnimationFrame(tick)}
function syncAudio(force){S.audio.forEach(a=>{const m=MEDIA[a.media];if(!m?.el)return;const el=m.el,D=seqDur(),len=a.len||(a.loop?D:m.dur-a.offset);let local=seqT-a.start;
 if(!playing||local<0||local>len){if(!el.paused)el.pause();return}let want=a.offset+local;if(a.loop&&m.dur)want=a.offset+(local%Math.max(.1,m.dur-a.offset));
 let v=a.vol/100*S.master.vol/100;if(a.fadeIn)v*=clamp(local/a.fadeIn,0,1);if(a.fadeOut)v*=clamp((len-local)/a.fadeOut,0,1);el.volume=clamp(v,0,1);
 if(force||Math.abs(el.currentTime-want)>.3)el.currentTime=want;if(el.paused)el.play().catch(()=>{})})}
$('#play').onclick=()=>playing?stopPlay():startPlay();
const fps0=()=>{const v=S.clips.find(c=>MEDIA[c.media]?.mp);return v?MEDIA[v.media].mp.fps:30};
$('#stepB').onclick=()=>{stopPlay();setSeq(seqT-1/fps0())};$('#stepF').onclick=()=>{stopPlay();setSeq(seqT+1/fps0())};
$('#split').onclick=()=>{const a=clipAt(seqT);if(!a||a.local<.05||a.len-a.local<.05){toast('Move the playhead inside a clip to split it');return}const c=a.c,cut=c.in+a.local*c.speed,n={...clone(c),id:uid(),in:cut,trans:{type:'none',dur:.6}};const cl=a.local;[...S.texts,...S.overlays].forEach(L=>{if(L.clip!==c.id)return;if((L.from||0)>=cl){L.clip=n.id;L.from=+((L.from||0)-cl).toFixed(3);if(L.to>0)L.to=+Math.max(.05,L.to-cl).toFixed(3)}else if(!L.to)L.to=+a.len.toFixed(3)});c.out=cut;S.clips.splice(a.i+1,0,n);selClip=a.i+1;syncUI();commit();toast('Clip split')};
$('#trimL').onclick=()=>{const a=clipAt(seqT);if(!a)return;a.c.in=a.c.in+a.local*a.c.speed;fixClip(a.c);selClip=a.i;syncUI();setSeq(clipStart(a.i));commit()};
$('#trimR').onclick=()=>{const a=clipAt(seqT);if(!a)return;a.c.out=a.c.in+a.local*a.c.speed;fixClip(a.c);selClip=a.i;syncUI();commit()};
$('#cLeft').onclick=()=>{if(selClip<1)return;const c=S.clips.splice(selClip,1)[0];S.clips.splice(--selClip,0,c);syncUI();setSeq(clipStart(selClip));commit()};
$('#cRight').onclick=()=>{if(selClip>=S.clips.length-1)return;const c=S.clips.splice(selClip,1)[0];S.clips.splice(++selClip,0,c);syncUI();setSeq(clipStart(selClip));commit()};
$('#cDup').onclick=()=>{const c=S.clips[selClip];if(!c)return;S.clips.splice(selClip+1,0,{...clone(c),id:uid()});selClip++;syncUI();commit()};
$('#cDel').onclick=()=>delClip(selClip);

/* ======================= opening files ======================= */
const fileIn=$('#file');$('#openBtn').onclick=$('#openBtn2').onclick=()=>{fileIn.multiple=true;fileIn.click()};
fileIn.onchange=()=>{fileIn.files.length&&openFiles([...fileIn.files]);fileIn.value=''};
$('#addClipBtn').onclick=$('#addClip2').onclick=()=>$('#addFile').click();
$('#addFile').onchange=e=>{addClips([...e.target.files]);e.target.value=''};
stage.addEventListener('dragover',e=>{e.preventDefault();stage.classList.add('over')});stage.addEventListener('dragleave',()=>stage.classList.remove('over'));
stage.addEventListener('drop',e=>{e.preventDefault();stage.classList.remove('over');const fs=[...e.dataTransfer.files];if(!fs.length)return;if(mode==='video')addClips(fs);else openFiles(fs)});
const baseName=()=>{const m=baseMedia();return(m?.name||'export').replace(/\.[^.]+$/,'')};
async function openFiles(files){busy.show('Opening…');try{
 stopPlay();const vids=files.filter(f=>f.type.startsWith('video/')||/\.(mp4|mov|m4v|webm)$/i.test(f.name));
 S=clone(DEF);selText=selOv=selAud=-1;selClip=0;seqT=0;curSrc=null;
 if(vids.length){mode='video';for(const f of files){if(f.type.startsWith('audio/'))continue;await addClip(f)}}
 else{mode='image';const m=await loadMedia(files[0]);if(m.kind!=='image')throw new Error('Unsupported file');S.image=m.id}
 if(mode==='video'&&!S.clips.length)throw new Error('No playable video');
 last=JSON.stringify(S);undoS=[];redoS=[];document.body.classList.add('loaded');document.body.classList.toggle('isvid',mode==='video');$('#empty').classList.add('hide');$('#wrap').classList.remove('hide');
 cropMode=false;cropUI();meta();syncUI();if(mode==='video')setSeq(0);else draw();if(!$('#tabs .on')||$('#tabs .on').offsetParent===null)showTab('look')}
 catch(e){toast('Could not open: '+(e.message||e),6000)}finally{busy.hide()}}
async function addClip(f){const m=await loadMedia(f);if(m.kind==='audio')return;const c={id:uid(),media:m.id,in:0,out:m.kind==='video'?m.dur:3,speed:1,vol:100,muted:false,look:null,trans:{type:'none',dur:.6}};
 if(m.kind==='video'&&m.mp)c.out=Math.min(m.dur,m.mp.vs.reduce((a,s)=>a+s.duration,0)/m.mp.ts);S.clips.push(c);return c}
async function addClips(files){if(mode!=='video'){openFiles(files);return}busy.show('Adding clips…');try{for(const f of files)await addClip(f);meta();syncUI();commit();toast(files.length+' clip(s) added')}catch(e){toast('Could not add: '+e.message)}finally{busy.hide()}}
function meta(){const m=baseMedia();if(!m){$('#meta').textContent='';return}const mp=m.mp;
 $('#meta').textContent=mode==='video'?`${S.clips.length} clip${S.clips.length>1?'s':''} · ${m.w}×${m.h}${mp?' · '+mp.fps.toFixed(2)+' fps · '+mp.vt.codec:''}`:`${m.name} · ${m.w}×${m.h} · ${(m.file.size/1048576).toFixed(2)} MB`}
document.addEventListener('keydown',e=>{if(!mode||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;const mod=e.metaKey||e.ctrlKey;
 if(mod&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();return}if(e.key==='\\'){if(!comparing)setCmp(true);return}if(mode!=='video')return;
 const k=e.key;if(k==='='||k==='+'){setZoom(tlZ*1.6);return}if(k==='-'||k==='_'){setZoom(tlZ/1.6);return}if(k==='0'){setZoom(1);return}if(k===' '){e.preventDefault();$('#play').click()}else if(k==='ArrowLeft'){e.preventDefault();$('#stepB').click()}else if(k==='ArrowRight'){e.preventDefault();$('#stepF').click()}
 else if(k==='s'||k==='S')$('#split').click();else if(k==='[')$('#trimL').click();else if(k===']')$('#trimR').click();else if((k==='Delete'||k==='Backspace')&&!mod){e.preventDefault();delClip(selClip)}else if((k==='d'||k==='D')&&!mod)$('#cDup').click()});
document.addEventListener('keyup',e=>{if(e.key==='\\')setCmp(false)});
document.addEventListener('click',e=>{if(!e.target.closest('#recMenu'))$('#recMenu').classList.remove('open')});

/* ======================= recording ======================= */
if(IN_FRAME)$('#recMenu').classList.add('hide');
$('#recBtn').onclick=()=>$('#recMenu').classList.toggle('open');
let rec=null;
$$('[data-rec]').forEach(b=>b.onclick=async()=>{$('#recMenu').classList.remove('open');const kind=b.dataset.rec;try{
 let stream;if(kind==='screen')stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:30},audio:true});else if(kind==='camera')stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:3840},height:{ideal:2160}},audio:true});else stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:true}});
 const vmimes=['video/mp4;codecs=avc1.640033,mp4a.40.2','video/mp4;codecs=avc1,mp4a','video/mp4','video/webm;codecs=vp9,opus','video/webm'],amimes=['audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/webm;codecs=opus','audio/webm'];
 const mime=(kind==='mic'?amimes:vmimes).find(m=>MediaRecorder.isTypeSupported(m))||'';const mr=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:kind==='screen'?16e6:24e6,audioBitsPerSecond:256000});const parts=[];
 mr.ondataavailable=e=>e.data.size&&parts.push(e.data);const startAt=seqT,t0=Date.now();rec={mr,stream,timer:setInterval(()=>$('#recT').textContent='Recording '+fmtT((Date.now()-t0)/1000).slice(0,-3),500)};
 mr.onstop=async()=>{clearInterval(rec.timer);stream.getTracks().forEach(t=>t.stop());$('#recBar').classList.remove('show');const type=mr.mimeType||mime,ext=/mp4/.test(type)?(kind==='mic'?'m4a':'mp4'):'webm';
  const f=new File(parts,`${kind}-${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.${ext}`,{type:type.split(';')[0]});
  if(kind==='mic'){const m=await loadMedia(f);S.audio.push({...clone(ADEF),id:uid(),media:m.id,start:+startAt.toFixed(2),vol:100,fadeIn:0,fadeOut:0});selAud=S.audio.length-1;syncUI();commit();showTab('audio');toast('Voice-over added at '+fmtT(startAt))}
  else{if(ext==='webm')toast('This browser recorded WebM, so you can save frames but MP4 export needs Chrome 126+',7000);if(mode==='video')await addClips([f]);else await openFiles([f])}rec=null};
 stream.getVideoTracks()[0]?.addEventListener('ended',()=>mr.state!=='inactive'&&mr.stop());mr.start(1000);$('#recBar').classList.add('show');if(kind==='mic'&&mode==='video'){startPlay()}}
 catch(e){toast('Recording not available: '+(e.message||e),6000)}});
$('#recStop').onclick=()=>{if(rec&&rec.mr.state!=='inactive')rec.mr.stop();if(playing)stopPlay()};

/* ======================= export ======================= */
const busy={show(t){cancelFlag=false;$('#busyT').textContent=t;$('#busyN').textContent='';this.p(0);$('#busy').classList.add('show')},p(f,n){$('#busyBar').style.width=(clamp(f,0,1)*100).toFixed(1)+'%';if(n)$('#busyN').textContent=n},hide(){$('#busy').classList.remove('show')}};
$('#busyCancel').onclick=()=>cancelFlag=true;
$('#resSave').onclick=()=>{if(!RES)return;if(DL)dlSave(RES.blob,RES.name);else{directDownload(RES.blob,RES.name);$('#resNote').textContent=COARSE?'If no download appears, use Share / Save to Photos.':'Saved to your Downloads folder.'}};
$('#resShare').onclick=async()=>{if(!RES)return;try{await navigator.share({files:[RES.file],title:RES.name})}catch(e){if(e.name!=='AbortError')toast('Sharing failed: '+e.message)}};
$('#resClose').onclick=()=>{$('#result').classList.remove('show');const v=$('#resPrev video');if(v)v.pause()};
$('#q').oninput=()=>$('#qv').textContent=$('#q').value+'%';$('#fmt').onchange=()=>{$('#q').disabled=$('#fmt').value==='png'};
$('#quickExp').onclick=()=>{showTab('export');(mode==='video'?$('#expVid'):$('#expImg')).click()};
const isDefaultLook=()=>{const a={},b={};for(const k in DEF){if(['clips','image','audio','master'].includes(k))continue;a[k]=S[k];b[k]=DEF[k]}return JSON.stringify(a)===JSON.stringify(b)};
/* image */
async function renderImageTo(m,st,W,H){const cv=document.createElement('canvas');await ensureFonts();render(cv,m.src,m.w,m.h,0,st,{W,H,depth:m.depth});return cv}
$('#expImg').onclick=async()=>{const m=MEDIA[S.image];if(!m)return;const fmt=$('#fmt').value,mime='image/'+fmt,ext=fmt==='jpeg'?'jpg':fmt;
 if(isDefaultLook()&&m.file.type===mime){save(m.file,baseName()+'_original.'+ext);toast('No edits: saved the original file byte-for-byte');return}
 const o=outSize(),cv=await renderImageTo(m,S,o.w,o.h);let q=+$('#q').value/100,blob=await new Promise(r=>cv.toBlob(r,mime,fmt==='png'?undefined:q));const mx=iplat().maxBytes;while(mx&&blob&&blob.size>mx&&fmt!=='png'&&q>.6){q-=.03;blob=await new Promise(r=>cv.toBlob(r,mime,q))}if(mx&&blob&&blob.size<=mx&&q<+$('#q').value/100)toast('Quality set to '+Math.round(q*100)+'% to stay under '+(mx/1e6)+' MB');if(!blob){toast('Export failed: image too large for this browser');return}save(blob,baseName()+'_edit.'+ext)};
$('#batchBtn').onclick=()=>$('#batchFile').click();
$('#batchFile').onchange=async e=>{const files=[...e.target.files];e.target.value='';if(!files.length)return;const fmt=$('#fmt').value,mime='image/'+fmt,ext=fmt==='jpeg'?'jpg':fmt,zip={};busy.show('Batch processing…');
 try{for(let i=0;i<files.length;i++){if(cancelFlag)throw new Error('Cancelled');const f=files[i],b=await createImageBitmap(f),m={src:b,w:b.width,h:b.height};
  const g=geom(m.w,m.h,0,S),{Ow,Oh}=frameDims(g.c,S.frame),w=S.outW>0?S.outW:Ow,W=Math.round(w),H=Math.round(Oh*w/Ow);const cv=await renderImageTo(m,S,W,H);
  const blob=await new Promise(r=>cv.toBlob(r,mime,fmt==='png'?undefined:+$('#q').value/100));zip[f.name.replace(/\.[^.]+$/,'')+'_edit.'+ext]=[new Uint8Array(await blob.arrayBuffer()),{level:0}];busy.p((i+1)/files.length,`${i+1} / ${files.length}`);await sleep(0)}
  save(new Blob([fflate.zipSync(zip)],{type:'application/zip'}),'batch_'+files.length+'_images.zip')}catch(err){toast('Batch failed: '+err.message,6000)}finally{busy.hide()}};
/* video notes */
function vNote(){if(mode!=='video')return;const n=$('#vNote'),md=$('#vmode').value;$('#vqWrap').classList.toggle('hide',md!=='render');
 if(!('VideoEncoder' in window)){n.className='note warn';n.textContent='This browser lacks WebCodecs. Use Chrome or Edge to export video.';return}
 const bad=S.clips.map(c=>MEDIA[c.media]).find(m=>m.kind==='video'&&!m.mp);if(bad){n.className='note warn';n.textContent=`${bad.name}: ${bad.mpErr}. Remove it or convert it to MP4.`;return}
 if(md==='copy'){const why=copyBlocker();n.className='note '+(why?'warn':'ok');n.textContent=why?'Lossless copy unavailable: '+why+'. Use Render.':'Original video and audio packets are copied untouched. Cuts snap back to the nearest keyframe.'}
 else{const{o,fps,br,size,P}=specLine(),m=baseMedia(),warn=[];n.className='note';
  if(P.lim&&size>P.lim)warn.push(`Estimated ${(size/1e6).toFixed(0)} MB is over this platform's ${(P.lim/1e6).toFixed(0)} MB limit: shorten the video or pick a smaller preset.`);
  if(P.maxDur&&seqDur()>P.maxDur)warn.push(`Longer than ${P.maxDur/60} minutes, so it may not be treated as a Short.`);
  if(m&&o.w>m.w*1.05&&!/yt4k|yt1440/.test($('#vplat').value))warn.push('Upscaled from a smaller source.');
  n.textContent=`${audioPlan().note}${warn.length?' ⚠ '+warn.join(' '):''}`;if(warn.length)n.className='note warn'}
 const{o,fps,br,size,P}=specLine();$('#vpSpec').innerHTML=[`<span>Video <b>${o.w}×${o.h}</b> · <b>${fps.toFixed(fps%1?2:0)} fps</b> constant · H.264 High L${(parseInt(avcLevel(o.w,o.h,fps),16)/10).toFixed(1)}</span>`,`<span>Bitrate <b>${(br/1e6).toFixed(1)} Mbps</b> VBR · keyframe every 2 s · 4:2:0</span>`,(audioPlan().kind==='copy'?`<span>Audio <b>original track copied</b> (no re-encode)</span>`:audioPlan().kind==='none'?`<span>Audio <b>none</b></span>`:`<span>Audio <b>AAC 48 kHz stereo ${Math.min(320,audioKbps())} kbps</b></span>`),`<span>Estimated file <b>${size>1e9?(size/1e9).toFixed(2)+' GB':(size/1e6).toFixed(0)+' MB'}</b> for ${fmtT(seqDur())}</span>`,P.tip?`<span class="note">${esc(P.tip)}</span>`:''].join('')}
$('#vmode').onchange=vNote;$('#vq').onchange=vNote;$('#vfps').onchange=vNote;$('#mute').onchange=vNote;
/* Platform presets. Bitrates follow each platform's published upload guidance, aimed at the top of the range so the platform's own re-encode has the most to work with. */
const VPLAT=[
 ['custom','Custom (use Frame tab settings)',{}],
 ['master','Master / archive (source size, visually lossless)',{bpp:.42,ab:320,fpsMax:120}],
 ['yt4k','YouTube 4K 16:9 (3840×2160)',{r:16/9,w:3840,mb:[45,68],ab:384,lim:256e9,tip:'YouTube serves its best-quality VP9/AV1 streams to 4K uploads, so even 1080p footage often looks sharper uploaded at 4K.'}],
 ['yt1440','YouTube 1440p 16:9 (2560×1440)',{r:16/9,w:2560,mb:[24,36],ab:384,tip:'1440p uploads also get YouTube\'s higher-quality VP9 encode, a good middle ground for 1080p sources.'}],
 ['yt1080','YouTube 1080p 16:9',{r:16/9,w:1920,mb:[12,18],ab:384}],
 ['shorts','YouTube Shorts 9:16 (1080×1920)',{r:9/16,w:1080,mb:[12,18],ab:320,maxDur:180}],
 ['reels','Instagram Reels 9:16 (1080×1920)',{r:9/16,w:1080,mb:[10,14],ab:256,fps:30,lim:4e9,tip:'In the Instagram app turn on Settings › Data usage and media quality › "Upload at highest quality". Instagram plays Reels at 1080p, so 4K brings no benefit.'}],
 ['igfeed','Instagram feed 4:5 (1080×1350)',{r:4/5,w:1080,mb:[10,14],ab:256,fps:30,lim:4e9}],
 ['igstory','Instagram / Facebook Story 9:16',{r:9/16,w:1080,mb:[10,14],ab:256,fps:30,lim:4e9,tip:'Keep text and logos inside the middle 1080×1420 area; the top and bottom are covered by the app\'s buttons.'}],
 ['tiktok','TikTok 9:16 (1080×1920)',{r:9/16,w:1080,mb:[10,14],ab:256,fps:30,tip:'Turn on "Allow high-quality uploads" in TikTok\'s settings before posting.'}],
 ['fb','Facebook feed 16:9 1080p',{r:16/9,w:1920,mb:[10,14],ab:256,lim:10e9}],
 ['fbv','Facebook feed 4:5 (1080×1350)',{r:4/5,w:1080,mb:[10,14],ab:256,lim:10e9}],
 ['x','X (Twitter) 16:9 1080p',{r:16/9,w:1920,mb:[10,14],ab:256,lim:512e6,tip:'X limits uploads to 512 MB on most accounts.'}],
 ['linkedin','LinkedIn 16:9 1080p',{r:16/9,w:1920,mb:[10,14],ab:256,fps:30,lim:5e9}],
 ['whatsapp','WhatsApp status / share (720×1280, small)',{r:9/16,w:720,mb:[3.5,5],ab:128,fps:30,lim:64e6,tip:'Choose the HD option when sending in WhatsApp, or it is compressed again.'}],
 ['tv','4K TV / big screen (3840×2160)',{r:16/9,w:3840,mb:[50,70],ab:320,tip:'H.264 High profile, level 5.1/5.2: plays from a USB stick on most smart TVs.'}],
 ['universal','Plays on every device (1080p, H.264 level 4.0)',{r:0,w:1920,mb:[10,10],ab:256,fps:30,fit:true,tip:'Conservative settings for old phones, laptops, projectors and messaging apps.'}]];
const IPLAT=[['custom','Custom (Frame tab)',{}],['igpost','Instagram post 4:5 (1080×1350)',{r:4/5,w:1080,fmt:'jpeg',q:95}],['igsq','Instagram square (1080×1080)',{r:1,w:1080,fmt:'jpeg',q:95}],['igstory','Instagram / WhatsApp story (1080×1920)',{r:9/16,w:1080,fmt:'jpeg',q:95}],
 ['ytthumb','YouTube thumbnail (1280×720, under 2 MB)',{r:16/9,w:1280,fmt:'jpeg',q:95,maxBytes:2e6}],['ytbanner','YouTube channel banner (2560×1440)',{r:16/9,w:2560,fmt:'jpeg',q:95,maxBytes:6e6}],['x','X / Twitter post (1600×900)',{r:16/9,w:1600,fmt:'jpeg',q:95}],
 ['linkedin','LinkedIn post (1200×1200)',{r:1,w:1200,fmt:'jpeg',q:95}],['fbcover','Facebook cover (1640×624)',{r:1640/624,w:1640,fmt:'jpeg',q:95}],['wallpaper4k','4K wallpaper (3840×2160)',{r:16/9,w:3840,fmt:'png'}],['print','Print / master (original size, PNG)',{r:0,w:0,fmt:'png'}]];
$('#vplat').innerHTML=VPLAT.map(([k,l])=>`<option value="${k}">${esc(l)}</option>`).join('');$('#iplat').innerHTML=IPLAT.map(([k,l])=>`<option value="${k}">${esc(l)}</option>`).join('');
const vplat=()=>VPLAT.find(p=>p[0]===$('#vplat').value)[2],iplat=()=>IPLAT.find(p=>p[0]===$('#iplat').value)[2];
function applyFrame(P){if(P.r===undefined)return;if(P.r===0&&!P.fit){S.frame.ratio=0}else if(P.r){S.frame.ratio=P.r;if(S.frame.mode==='black'||!S.frame.mode)S.frame.mode='blur'}else S.frame.ratio=0;S.outW=P.w||0;syncUI();draw();commit()}
$('#vplat').onchange=()=>{const P=vplat(),k=$('#vplat').value;if(k==='master'){S.outW=0;syncUI();draw();commit()}else applyFrame(P);
 $('#vfps').value=P.fps?String(P.fps):'0';$('#vq').value=k==='custom'?'0.24':k==='master'?'0.42':'plat';$('#vmode').value='render';vNote()};
$('#iplat').onchange=()=>{const P=iplat();applyFrame(P);if(P.fmt){$('#fmt').value=P.fmt;$('#q').value=P.q||100;$('#qv').textContent=$('#q').value+'%';$('#q').disabled=P.fmt==='png'}ipNote()};
function ipNote(){const P=iplat(),o=outSize(),m=baseMedia();$('#ipNote').textContent=P.w?`${o.w}×${o.h} ${P.fmt==='png'?'PNG':'JPEG '+(P.q||100)+'%'}${P.maxBytes?', kept under '+(P.maxBytes/1e6)+' MB':''}${m&&o.w>m.w+1?'. Note: upscaled from a smaller source.':''}`:''}
function exportFps(){const P=vplat(),src=fps0();let f=+$('#vfps').value||src;if(P.fpsMax)f=Math.min(f,P.fpsMax);else f=Math.min(f,60);return Math.round(f*1000)/1000}
function bitrateFor(W,H,fps){const P=vplat();if($('#vq').value==='plat'&&P.mb){const hi=fps>32,base=P.mb[hi?1:0],ref=(P.w||1920)*((P.w||1920)/(P.r||16/9));return Math.round(Math.max(2e6,base*1e6*clamp(W*H/ref,.5,1.5)))}
 return Math.min(160e6,Math.max(4e6,Math.round(W*H*Math.min(fps,60)*(+$('#vq').value||.24))))}
const audioKbps=()=>(vplat().ab||256);
function avcLevel(W,H,fps){const mbs=Math.ceil(W/16)*Math.ceil(H/16),rate=mbs*fps;const L=[[8192,245760,'28'],[8704,522240,'2a'],[22080,589824,'32'],[36864,983040,'33'],[36864,2073600,'34'],[139264,4177920,'3c']];for(const[m,r,c]of L)if(mbs<=m&&rate<=r)return c;return'3c'}
function specLine(){const P=vplat(),o=outSize(),fps=exportFps(),br=bitrateFor(o.w,o.h,fps),D=seqDur(),size=(br+audioKbps()*1000)*D/8;return{o,fps,br,size,P}}
function copyBlocker(){if(!isDefaultLook())return'looks, text, watermarks or reframing are applied';if(S.clips.some(c=>c.look||(c.trans&&c.trans.type!=='none')))return'clip looks or transitions are used';const ms=S.clips.map(c=>MEDIA[c.media]);if(ms.some(m=>m.kind!=='video'))return'the timeline contains a still image';
 if(S.clips.some(c=>c.speed!==1))return'a clip has a speed change';if(S.clips.some(c=>c.vol!==100||c.muted)&&!$('#mute').checked)return'a clip volume was changed';if(S.audio.length&&!$('#mute').checked)return'music/voice tracks are added';
 const a=ms[0].mp;if(!a?.mux)return'unsupported codec';for(const m of ms){const b=m.mp;if(b.vt.codec!==a.vt.codec||b.rawW!==a.rawW||b.rawH!==a.rawH||String(b.vdesc)!==String(a.vdesc)||b.rot!==a.rot)return'the clips were recorded with different settings';
  if(!$('#mute').checked&&!!b.at!==!!a.at)return'some clips have no audio'}return''}
function audioPlan(){if($('#mute').checked)return{kind:'none',note:'No audio.'};const ms=S.clips.map(c=>MEDIA[c.media]),anyA=ms.some(m=>m.mp?.at)||S.audio.length;if(!anyA)return{kind:'none',note:'No audio in the clips.'};
 const m0=ms[0];if(S.clips.length===1&&m0.mp?.amux&&!S.audio.length&&S.clips[0].speed===1&&S.clips[0].vol===100&&!S.clips[0].muted&&S.master.vol===100&&!S.master.afIn&&!S.master.afOut)return{kind:'copy',note:'Audio is copied without re-encoding.'};
 return{kind:'mix',note:'Audio is mixed (clips + tracks) and encoded at 256 kbps.'}}
function muxer(v,a){return new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:v||undefined,audio:a||undefined,fastStart:'in-memory',firstTimestampBehavior:'cross-track-offset'})}
async function readAll(m,idx){const r=makeReader(m.mp.file,m.mp.as);return r(idx)}
async function copyAudioRange(mux,m,fromSec,toSec,off){const mp=m.mp,ats=mp.as[0]?.timescale||mp.at.timescale,rd=makeReader(m.file,mp.as);let first=!copyAudioRange.done;for(let i=0;i<mp.as.length;i++){const s=mp.as[i],t=(s.cts-mp.a0)/ats;if(t<fromSec-1e-6||t>=toSec)continue;
 mux.addAudioChunkRaw(await rd(i),'key',Math.round((t-fromSec+off)*1e6),Math.round(s.duration/ats*1e6),first?{decoderConfig:{codec:mp.at.codec,sampleRate:mp.aRate,numberOfChannels:mp.aCh,description:mp.adesc}}:undefined);first=false}copyAudioRange.done=true}
$('#expVid').onclick=async()=>{if(mode!=='video')return;if(!('VideoEncoder' in window)){toast('Use Chrome or Edge to export video');return}stopPlay();
 try{await ensureFonts();if($('#vmode').value==='copy')await exportCopy();else{try{await exportRender('mp4')}catch(e){if(!e.enc||cancelFlag)throw e;busy.show('Retrying with the software encoder…');await exportRender('mp4',true)}}}catch(e){console.error(e);toast('Export failed: '+(e.message||e),9000)}finally{busy.hide()}};
$('#expGif').onclick=async()=>{if(mode!=='video')return;stopPlay();try{await ensureFonts();await exportRender('gif')}catch(e){console.error(e);toast('GIF failed: '+(e.message||e),8000)}finally{busy.hide()}};
/* lossless join/trim */
async function exportCopy(){const why=copyBlocker();if(why)throw new Error(why);busy.show('Lossless copy…');copyAudioRange.done=false;
 const ms=S.clips.map(c=>MEDIA[c.media]),a=ms[0].mp,aOn=!$('#mute').checked&&a.at&&a.amux;
 const mux=muxer({codec:a.mux,width:a.rawW,height:a.rawH,rotation:[0,90,180,270].includes(a.rot)?a.rot:0},aOn?{codec:a.amux,numberOfChannels:a.aCh,sampleRate:a.aRate}:null);
 let off=0,first=true,done=0;const total=S.clips.length;let snapped=false;
 for(const c of S.clips){const m=MEDIA[c.media],mp=m.mp,vs=mp.vs,ts=mp.ts,T=s=>(s.cts-mp.v0)/ts,rd=makeReader(m.file,vs);
  let si=0;for(let i=0;i<vs.length;i++){if(vs[i].is_sync&&T(vs[i])<=c.in+1e-6)si=i;if(T(vs[i])>c.in)break}if(T(vs[si])<c.in-.02)snapped=true;
  let last=si;for(let i=si;i<vs.length;i++){if(T(vs[i])<c.out-1e-6)last=i;else if(vs[i].is_sync)break}
  const base=vs[si].dts;let end=0;
  for(let i=si;i<=last;i++){if(cancelFlag)throw new Error('Cancelled');const s=vs[i];const tsus=Math.round(((s.cts-base)/ts+off)*1e6);end=Math.max(end,(s.cts-base+s.duration)/ts);
   mux.addVideoChunkRaw(await rd(i),s.is_sync?'key':'delta',tsus,Math.round(s.duration/ts*1e6),first?{decoderConfig:{codec:mp.vt.codec,codedWidth:mp.rawW,codedHeight:mp.rawH,description:mp.vdesc}}:undefined,Math.round((s.cts-s.dts)/ts*1e6));first=false;
   if(i%200===0){busy.p((done+(i-si)/(last-si+1))/total,`Clip ${done+1}/${total}`);await sleep(0)}}
  if(aOn&&mp.at)await copyAudioRange(mux,m,(base-mp.v0)/ts,(base-mp.v0)/ts+end,off);off+=end;done++}
 mux.finalize();busy.hide();save(new Blob([mux.target.buffer],{type:'video/mp4'}),baseName()+(S.clips.length>1?'_joined':'_trim')+'.mp4');if(snapped)toast('Saved losslessly. Cut points snapped back to the nearest keyframes.',6000)}
async function pickEncoder(W,H,fps,br,sw){const lv=avcLevel(W,H,fps),all=['28','2a','32','33','34','3c'],opts=all.slice(all.indexOf(lv)).map(l=>'avc1.6400'+l).concat(['avc1.4d0033','avc1.42003e']);
 for(const codec of opts)for(const hw of(sw?['prefer-software','no-preference']:['prefer-hardware','no-preference'])){const cfg={codec,width:W,height:H,bitrate:br,framerate:fps,latencyMode:'quality',bitrateMode:'variable',hardwareAcceleration:hw,avc:{format:'avc'}};
  try{const r=await VideoEncoder.isConfigSupported(cfg);if(r.supported)return cfg}catch(e){}}throw new Error(`No H.264 encoder for ${W}×${H} in this browser`)}
/* decode one clip and call onFrame(frame, sourceTimeSec) in order */
async function decodeClip(c,onFrame){const m=MEDIA[c.media],mp=m.mp,vs=mp.vs,ts=mp.ts,T=s=>(s.cts-mp.v0)/ts,rd=makeReader(m.file,vs);
 const dcfg={codec:mp.vt.codec,codedWidth:mp.rawW,codedHeight:mp.rawH,description:mp.vdesc};if(!(await VideoDecoder.isConfigSupported(dcfg)).supported)throw new Error('Cannot decode '+mp.vt.codec+' in this browser');
 let err=null,pend=Promise.resolve();const dec=new VideoDecoder({output:f=>{pend=pend.then(()=>onFrame(f,(f.timestamp/1e6)-mp.v0/ts)).finally(()=>f.close())},error:e=>err=e});dec.configure(dcfg);
 let si=0;for(let i=0;i<vs.length;i++){if(vs[i].is_sync&&T(vs[i])<=c.in+1e-6)si=i;if(T(vs[i])>c.in)break}let ei=si+1;for(let i=si;i<vs.length;i++){if(T(vs[i])<c.out-1e-6)ei=i+1;else if(vs[i].is_sync&&i>ei+8)break}
 for(let i=si;i<ei;i++){if(cancelFlag)throw new Error('Cancelled');if(err)throw err;const s=vs[i];while(dec.decodeQueueSize>4||onFrame.busy()){await sleep(1);if(err)throw err}
  dec.decode(new EncodedVideoChunk({type:s.is_sync?'key':'delta',timestamp:Math.round(s.cts/ts*1e6),duration:Math.round(s.duration/ts*1e6),data:await rd(i)}))}
 await dec.flush();await pend;dec.close();if(err)throw err}
async function exportRender(kind,sw){const isGif=kind==='gif',D=seqDur();busy.show(isGif?'Rendering GIF…':'Rendering video…');
 let{w:W,h:H}=outSize();let fps=exportFps();if(isGif){fps=+$('#gifF').value;const gw=+$('#gifW').value;H=Math.round(H*gw/W/2)*2;W=gw}
 fps=Math.round(fps*1000)/1000;const total=Math.max(1,Math.round(D*fps));let enc=null,mux=null,gif=null,err=null;const plan=isGif?{kind:'none'}:audioPlan();
 let aCfg=null;if(plan.kind==='mix'){aCfg=await pickAudioEncoder().catch(()=>null);if(!aCfg){const c0=S.clips[0],m0=MEDIA[c0.media];if(S.clips.length===1&&m0.mp?.amux&&c0.speed===1){plan.kind='copy';toast('This browser cannot encode audio, so the original clip audio is kept (music tracks and volume changes are left out).',8000)}else{plan.kind='none';toast('This browser cannot encode audio, so the video is exported silent. Use Chrome on a computer for the full audio mix.',8000)}}}if(false){}else if(plan.kind==='copy'){const mp=MEDIA[S.clips[0].media].mp;aCfg={mux:mp.amux,sampleRate:mp.aRate,numberOfChannels:mp.aCh}}
 if(isGif)gif=gifWorker();else{const br=bitrateFor(W,H,fps),ecfg=await pickEncoder(W,H,fps,br,sw);mux=muxer({codec:'avc',width:W,height:H,frameRate:fps},aCfg?{codec:aCfg.mux,numberOfChannels:aCfg.numberOfChannels,sampleRate:aCfg.sampleRate}:null);
  enc=new VideoEncoder({output:(ch,md)=>mux.addVideoChunk(ch,md),error:e=>{err=new Error('Video encoder: '+(e.message||e));err.enc=true}});enc.configure(ecfg)}
 const cv=document.createElement('canvas'),kfEvery=Math.max(1,Math.round(fps*2));let n=0,start=0;busy.p(0,'Preparing transitions & overlays…');await prepStills();const OVP={};for(const ov of S.overlays){const m=MEDIA[ov.media];if(m?.kind==='video'&&m.mp)OVP[ov.id]=new SeqFrames(m)}
 const emit=async(src,sw,sh,rot,j,ci)=>{const t=j/fps,f=frameState(ci,t),ovf=await ovFramesAt(OVP,t,D);renderFrame(cv,src,sw,sh,rot,f.st,{W,H,time:t,dur:D,seed:j,tr:f.tr,ct:f.ct,cd:f.cd,depth:MEDIA[S.clips[ci].media]?.depth,ovFrames:ovf});
  if(isGif){const d=cv.getContext('2d').getImageData(0,0,W,H).data;await gif.frame(d.buffer,W,H,Math.round(1000/fps))}
  else{const vf=new VideoFrame(cv,{timestamp:Math.round(t*1e6),duration:Math.round(1e6/fps)});enc.encode(vf,{keyFrame:j%kfEvery===0});vf.close()}n++;
  if(n%6===0){busy.p(n/total,`${n} / ${total} frames · ${W}×${H}`);await sleep(0)}};
 const busyEnc=()=>!!enc&&enc.encodeQueueSize>4;
 for(let ci=0;ci<S.clips.length;ci++){const c=S.clips[ci];if(err)throw err;const m=MEDIA[c.media],L=clipLen(c),j0=Math.ceil(start*fps-1e-6),j1=Math.ceil((start+L)*fps-1e-6);
  if(m.kind==='image'){for(let j=j0;j<j1;j++){if(cancelFlag)throw new Error('Cancelled');while(busyEnc())await sleep(1);await emit(m.src,m.w,m.h,0,j,ci)}}
  else{let nextJ=j0;const on=async(f,st)=>{const loc=(st-c.in)/c.speed,fEnd=loc+(f.duration?f.duration/1e6:1/fps)/c.speed;if(fEnd<=0)return;
    while(nextJ<j1&&nextJ/fps<start+fEnd-1e-6){if(cancelFlag)throw new Error('Cancelled');while(busyEnc())await sleep(1);await emit(f,f.displayWidth,f.displayHeight,m.mp.rot,nextJ,ci);nextJ++}};
   on.busy=busyEnc;await decodeClip(c,on);
   if(nextJ<j1&&n>0){const ctx=cv.getContext('2d'),snapc=document.createElement('canvas');snapc.width=W;snapc.height=H;snapc.getContext('2d').drawImage(cv,0,0);
    for(;nextJ<j1;nextJ++){if(isGif)break;const vf=new VideoFrame(snapc,{timestamp:Math.round(nextJ/fps*1e6),duration:Math.round(1e6/fps)});enc.encode(vf,{keyFrame:false});vf.close();n++}}}
  start+=L}
 for(const k in OVP)OVP[k].close();
 if(isGif){busy.p(1,'Finishing GIF…');const bytes=await gif.finish();save(new Blob([bytes],{type:'image/gif'}),baseName()+'.gif');return}
 await enc.flush();if(err)throw err;enc.close();
 if(plan.kind==='copy'){copyAudioRange.done=false;const c=S.clips[0];await copyAudioRange(mux,MEDIA[c.media],c.in,c.out,0)}
 else if(plan.kind==='mix'){busy.p(1,'Mixing audio…');const buf=await mixAudio(48000);await encodeAudio(buf,aCfg,mux)}
 mux.finalize();busy.hide();save(new Blob([mux.target.buffer],{type:'video/mp4'}),baseName()+'_edit.mp4')}
function gifWorker(){const w=new Worker(URL.createObjectURL(new Blob([$('#gifWorkerSrc').textContent],{type:'text/javascript'})));let pend=0,res;const done=new Promise(r=>res=r);
 w.onmessage=e=>{if(e.data.t==='ack')pend--;else if(e.data.t==='done')res(e.data.bytes)};w.postMessage({t:'start'});
 return{async frame(buf,W,H,delay){while(pend>3)await sleep(2);pend++;w.postMessage({t:'frame',buf,w:W,h:H,delay},[buf])},async finish(){while(pend>0)await sleep(2);w.postMessage({t:'end'});const b=await done;w.terminate();return b}}}
/* audio: decode, mix, encode */
async function pickAudioEncoder(){for(const c of[{codec:'mp4a.40.2',mux:'aac'},{codec:'opus',mux:'opus'}]){const cfg={codec:c.codec,sampleRate:48000,numberOfChannels:2,bitrate:c.mux==='aac'?Math.min(320,audioKbps())*1000:Math.min(256,audioKbps())*1000};try{if((await AudioEncoder.isConfigSupported(cfg)).supported)return{...cfg,mux:c.mux}}catch(e){}}throw new Error('No audio encoder available. Tick "Export without audio".')}
async function decodeClipAudio(m,from,to){const mp=m.mp;if(!mp?.at)return null;const ats=mp.as[0]?.timescale||mp.at.timescale,rd=makeReader(m.file,mp.as);
 const cfg={codec:mp.at.codec,sampleRate:mp.aRate,numberOfChannels:mp.aCh,description:mp.adesc};let ok=false;try{ok=(await AudioDecoder.isConfigSupported(cfg)).supported}catch(e){}
 if(!ok){const ab=await new OfflineAudioContext(2,1,48000).decodeAudioData(await m.file.arrayBuffer());const r=ab.sampleRate,a0=Math.floor(from*r),a1=Math.min(ab.length,Math.ceil(to*r)),out=[];for(let c=0;c<ab.numberOfChannels;c++)out.push(ab.getChannelData(c).slice(a0,a1));return{rate:r,ch:out}}
 const rate=mp.aRate,N=Math.ceil((to-from)*rate)+1,ch=Array.from({length:mp.aCh},()=>new Float32Array(N));let err=null;
 const dec=new AudioDecoder({output:ad=>{const st=Math.round((ad.timestamp/1e6-from)*rate);for(let c=0;c<Math.min(ad.numberOfChannels,ch.length);c++){const tmpb=new Float32Array(ad.numberOfFrames);ad.copyTo(tmpb,{planeIndex:c,format:'f32-planar'});
  for(let i=0;i<tmpb.length;i++){const p=st+i;if(p>=0&&p<N)ch[c][p]=tmpb[i]}}ad.close()},error:e=>err=e});dec.configure(cfg);
 for(let i=0;i<mp.as.length;i++){const s=mp.as[i],t=(s.cts-mp.a0)/ats;if(t<from-.1||t>to+.05)continue;while(dec.decodeQueueSize>16)await sleep(1);dec.decode(new EncodedAudioChunk({type:'key',timestamp:Math.round(t*1e6),duration:Math.round(s.duration/ats*1e6),data:await rd(i)}))}
 await dec.flush();dec.close();if(err)throw err;return{rate,ch}}
async function mixAudio(rate){const D=seqDur(),ctx=new OfflineAudioContext(2,Math.max(1,Math.ceil(D*rate)),rate),master=ctx.createGain();master.gain.value=S.master.vol/100;master.connect(ctx.destination);
 if(S.master.afIn){master.gain.setValueAtTime(0,0);master.gain.linearRampToValueAtTime(S.master.vol/100,S.master.afIn)}if(S.master.afOut){master.gain.setValueAtTime(S.master.vol/100,Math.max(0,D-S.master.afOut));master.gain.linearRampToValueAtTime(0,D)}
 let start=0;for(const c of S.clips){const m=MEDIA[c.media],L=clipLen(c);if(m.kind==='video'&&!c.muted&&c.vol>0){const a=await decodeClipAudio(m,c.in,c.out);if(a){const b=ctx.createBuffer(a.ch.length,a.ch[0].length,a.rate);a.ch.forEach((d,i)=>b.copyToChannel(d,i));
   const src=ctx.createBufferSource();src.buffer=b;src.playbackRate.value=c.speed;const g=ctx.createGain();g.gain.value=c.vol/100;src.connect(g).connect(master);src.start(start,0,L*c.speed)}}start+=L}
 for(const t of S.audio){const m=MEDIA[t.media];if(!m)continue;const ab=m.buf||(m.buf=await ctx.decodeAudioData(await m.file.arrayBuffer()));const src=ctx.createBufferSource();src.buffer=ab;const g=ctx.createGain(),v=t.vol/100;
  const len=Math.min(D-t.start,t.len||(t.loop?D:ab.duration-t.offset));if(len<=0)continue;if(t.loop){src.loop=true;src.loopStart=t.offset;src.loopEnd=ab.duration}
  g.gain.setValueAtTime(t.fadeIn?0:v,t.start);if(t.fadeIn)g.gain.linearRampToValueAtTime(v,t.start+t.fadeIn);if(t.fadeOut){g.gain.setValueAtTime(v,Math.max(t.start,t.start+len-t.fadeOut));g.gain.linearRampToValueAtTime(0,t.start+len)}
  src.connect(g).connect(master);src.start(t.start,t.offset,t.loop?undefined:len);if(t.loop)src.stop(t.start+len)}
 return await ctx.startRendering()}
async function encodeAudio(buf,cfg,mux){let err=null;const enc=new AudioEncoder({output:(c,m)=>mux.addAudioChunk(c,m),error:e=>err=e});enc.configure({codec:cfg.codec,sampleRate:cfg.sampleRate,numberOfChannels:cfg.numberOfChannels,bitrate:cfg.bitrate});
 const L=buf.length,ch=[buf.getChannelData(0),buf.numberOfChannels>1?buf.getChannelData(1):buf.getChannelData(0)],F=4800;
 for(let i=0;i<L;i+=F){const n=Math.min(F,L-i),d=new Float32Array(n*2);d.set(ch[0].subarray(i,i+n),0);d.set(ch[1].subarray(i,i+n),n);const ad=new AudioData({format:'f32-planar',sampleRate:buf.sampleRate,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(i/buf.sampleRate*1e6),data:d});enc.encode(ad);ad.close();if(enc.encodeQueueSize>32)await sleep(1)}
 await enc.flush();enc.close();if(err)throw err}
$('#expAud').onclick=async()=>{if(mode!=='video')return;stopPlay();try{busy.show('Exporting audio…');const plan=audioPlan();if(plan.kind==='none')throw new Error('No audio to export');
  if(plan.kind==='copy'){const c=S.clips[0],mp=MEDIA[c.media].mp,mux=muxer(null,{codec:mp.amux,numberOfChannels:mp.aCh,sampleRate:mp.aRate});copyAudioRange.done=false;await copyAudioRange(mux,MEDIA[c.media],c.in,c.out,0);mux.finalize();save(new Blob([mux.target.buffer],{type:'audio/mp4'}),baseName()+'_audio.m4a')}
  else{const cfg=await pickAudioEncoder(),mux=muxer(null,{codec:cfg.mux,numberOfChannels:2,sampleRate:48000});await encodeAudio(await mixAudio(48000),cfg,mux);mux.finalize();save(new Blob([mux.target.buffer],{type:'audio/mp4'}),baseName()+'_mix.m4a')}}
 catch(e){toast('Audio export failed: '+(e.message||e),7000)}finally{busy.hide()}};
$('#grab').onclick=async()=>{const cs=currentSource();if(!cs)return;stopPlay();await ensureFonts();const o=outSize(),cv=document.createElement('canvas');const fz=mode==='video'?frameState(cs.a?cs.a.i:-1,seqT):{st:S,tr:null};if(mode==='video')await prepStills();renderFrame(cv,cs.src,cs.w,cs.h,0,fz.st,{W:o.w,H:o.h,time:seqT,dur:seqDur(),seed:3,tr:fz.tr,ct:fz.ct,cd:fz.cd,depth:cs.m?.depth});
 save(await new Promise(r=>cv.toBlob(r,'image/png')),baseName()+'_'+fmtT(seqT).replace(/[:.]/g,'-')+'.png')};

if('launchQueue' in window)launchQueue.setConsumer(async p=>{if(!p.files||!p.files.length)return;const fs=await Promise.all(p.files.map(h=>h.getFile()));openFiles(fs)});
console.info('TechCircuit Studio v2.5');window.__app={version:'2.5',setTheme,delClip,openFiles,addClips,get S(){return S},set S(v){S=v;syncUI();draw()},MEDIA,exportCopy,exportRender,mixAudio,setSeq,draw,commit,loadMedia,syncUI,get seqT(){return seqT}};
}
