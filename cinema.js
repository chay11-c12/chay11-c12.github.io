/* Original 192-frame take. Motion-first dual-resolution renderer. The display
   is baked into each original frame, so scrolling does not calculate a mesh. */
function startCinema(){
 const $=s=>document.querySelector(s),section=$('.opening'),scene=$('.hero-scene'),stage=$('.film'),canvas=$('#film'),hero=$('.hero-layout'),foot=$('.hero-bottom'),intro=$('.intro-screen'),hud=$('.cinema-hud'),bar=$('.cinema-progress i'),label=$('.cinema-instruction'),chapter=$('.cinema-stage');
 const ctx=canvas.getContext('2d',{alpha:false}),n=192,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},lerp=(a,b,t)=>a+(b-a)*t;
 const atlas=Array(12),loadingAtlases=new Set(),mid=new Map(),loadingMid=new Set(),high=new Map(),loadingHigh=new Set();let ready=false,dirty=true,p=0,goal=0,raf=0,last=0,shown=0,hasShown=false,velocity=0,frameRequests=0;
 const folder='assets/smooth/',pad=(i,l=3)=>String(i).padStart(l,'0');
 // All 192 temporal samples are available in twelve compressed sheets. No
 // seek or forward/backwards image-nearest shortcut on quick scrolling.
 function loadAtlas(j){if(j<0||j>=12||atlas[j]||loadingAtlases.has(j))return;loadingAtlases.add(j);let im=new Image();im.decoding='async';im.src=folder+'atlas/'+pad(j,2)+'.webp';im.decode().then(()=>{atlas[j]=im;dirty=true;queue()}).catch(()=>{}).finally(()=>loadingAtlases.delete(j))}
 for(let j=0;j<12;j++)loadAtlas(j);
 function loadHi(i){if(i<0||i>=n||high.has(i)||loadingHigh.has(i)||loadingHigh.size>=6)return;loadingHigh.add(i);let im=new Image();im.decoding='async';im.src=folder+'frames/'+pad(i)+'.webp';im.decode().then(()=>{high.set(i,im);dirty=true;queue()}).catch(()=>{}).finally(()=>loadingHigh.delete(i))}
 loadHi(0);loadHi(n-1);const board=new Image();board.decoding='async';board.src=folder+'dashboard.webp';board.decode().then(()=>{dirty=true;queue()}).catch(()=>{});
 function loadMid(j){if(j<0||j>=12||mid.has(j)||loadingMid.has(j))return;loadingMid.add(j);let im=new Image();im.decoding='async';im.src=folder+'mid/'+pad(j,2)+'.webp';im.decode().then(()=>{mid.set(j,im);dirty=true;queue()}).catch(()=>{}).finally(()=>loadingMid.delete(j))}
 loadMid(0);loadMid(1);
 function near(i){const batch=Math.floor(i/16);loadAtlas(batch);loadAtlas(Math.floor((i+1)/16));for(let j=batch-1;j<=batch+1;j++)loadMid(j);for(const j of [...mid.keys()])if(Math.abs(j-batch)>2)mid.delete(j);const ahead=Math.sign(goal-p)||1;for(const j of (innerWidth<801?(Math.abs(goal-p)<.001?[i,i+1]:[]):[i,i+1,i-1,i+2*ahead,i+4*ahead]))loadHi(j);for(const j of [...high.keys()])if(Math.abs(j-i)>12&&j!==0&&j!==n-1)high.delete(j)}
 function midSource(i){const im=mid.get(Math.floor(i/16)),j=i%16;return im?{im,sx:j%4*640,sy:Math.floor(j/4)*360,sw:640,sh:360}:null}
 function available(i){return i>=0&&i<n&&(high.has(i)||!!atlas[Math.floor(i/16)])}
 function source(i,forceLow){if(!forceLow&&high.has(i))return {im:high.get(i),sx:0,sy:0,sw:1280,sh:720};let im=atlas[Math.floor(i/16)],j=i%16;if(im)return {im,sx:j%4*640,sy:Math.floor(j/4)*360,sw:640,sh:360};if(high.has(i))return {im:high.get(i),sx:0,sy:0,sw:1280,sh:720};return null}
 function draw(src,x,y,w,h,a=1){if(!src)return;ctx.globalAlpha=a;ctx.drawImage(src.im,src.sx,src.sy,src.sw,src.sh,x,y,w,h);ctx.globalAlpha=1;}
 const finalScreen=[[596,171],[1100,171],[1078,505],[574,477]];
 function updateUI(){const fade=smooth(p/.105);hero.style.opacity=(1-fade).toFixed(3);hero.style.transform=`translate3d(0,${-20*fade}px,0)`;hero.style.visibility=fade>=.99?'hidden':'visible';hero.inert=fade>=.99;foot.style.opacity=(1-fade).toFixed(3);foot.style.visibility=fade>=.99?'hidden':'visible';scene.style.setProperty('--title-fade',1-fade);bar.style.transform=`scaleX(${p})`;const status=p<.13?'Scroll to enter the workspace':p<.73?'Explore the workstation':p<.94?'Enter the security workspace':'Continue to the portfolio';if(label.textContent!==status)label.textContent=status;chapter.textContent=p<.13?'01 / 03':p<.73?'02 / 03':'03 / 03';const rev=smooth((p-.925)/.075);intro.style.opacity=rev;intro.style.visibility=rev>.01?'visible':'hidden';intro.style.pointerEvents=rev>.95?'auto':'none';intro.inert=rev<.95;intro.querySelector('.intro-inner').style.transform=`translate3d(0,${26*(1-rev)}px,0)`;hud.style.opacity=1-rev;}
 function render(){
  const motion=clamp((p-.012)/.715),idx=motion*(n-1),i=Math.floor(idx),f=idx-i,j=Math.min(n-1,i+1);near(i);
  // Don't flash to the first/last image if a network request is late. Keep
  // the last real sample until the requested sheet arrives.
  if(available(i)){shown=idx;hasShown=true}else if(!hasShown)return;
  const moving=Math.abs(goal-p)>.0007;
  const sample=moving?Math.min((n-1)*2,Math.round(shown*2)):Math.round(shown)*2;
  const a=Math.floor(sample/2),isMid=sample%2===1;
  // Motion-compensated half-frames supply 48 temporal positions per second.
  // At rest, draw one full-resolution original; no ghosted double outlines.
  const inter=isMid?midSource(a):null,low=moving&&!!atlas[Math.floor(a/16)];
  const im=inter||source(isMid?Math.round(shown):a,low)||source(Math.floor(shown),low);if(!im)return;
  // Render resolution responds to display size, not to wheel frequency.
  const dpr=Math.min(devicePixelRatio||1,1.35),w=Math.max(1,Math.round(stage.clientWidth*dpr)),h=Math.max(1,Math.round(stage.clientHeight*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const phone=innerWidth<801,navH=$('.nav').clientHeight*dpr,fit=Math.min(w/1280,(h-navH-26*dpr)/720),cover=Math.max(w/1280,h/720);
  // Portrait framing only: preserve the original 192 frames, desktop
  // composition, easing, scroll range and laptop-screen rectification.
  // The face and laptop are reframed as the original camera moves.
  const mobileExpand=smooth(p/.16),mobileCenterX=lerp(910,680,smooth((motion-.06)/.50))+130*smooth((motion-.55)/.40);
  const mobileBase=Math.max(w/1280,lerp(h*.47,h*.50,mobileExpand)/720);
  const base=phone?mobileBase:lerp(fit,cover,smooth((p-.06)/.13));
  const viewY=phone?lerp(h*.655,h*.52,mobileExpand):h/2;
  // Continuous camera push, followed by a single screen rectification.
  const push=smooth((p-.725)/.19),z=base*(1+push*1.6),fx=finalScreen.reduce((v,P)=>v+P[0],0)/4,fy=finalScreen.reduce((v,P)=>v+P[1],0)/4,x=w/2-lerp(phone?mobileCenterX:640,fx,push)*z,y=viewY-lerp(360,fy,push)*z+(phone?0:navH*.30*(1-smooth(p/.18)));
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.fillStyle='#07172a';ctx.fillRect(0,0,w,h);draw(im,x,y,1280*z,720*z);
  canvas.dataset.renderedFrame=String(a);canvas.dataset.temporalSample=String(sample);canvas.dataset.sample=inter?'motion-interpolated':low?'atlas':'detail';
  if(p>.727&&board.complete&&board.naturalWidth){
   const morph=smooth((p-.743)/.164),shade=smooth((p-.746)/.15),availableH=h-navH-56*dpr,k=Math.min((w-32*dpr)/1000,availableH/640),tx=(w-1000*k)/2,ty=navH+(availableH-640*k)/2;
   ctx.globalAlpha=shade;ctx.fillStyle='#081624';ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
   const dst=[[tx,ty],[tx+1000*k,ty],[tx+1000*k,ty+640*k],[tx,ty+640*k]],q=finalScreen.map((P,m)=>[lerp(x+P[0]*z,dst[m][0],morph),lerp(y+P[1]*z,dst[m][1],morph)]),[A,B,,D]=q;
   // The last laptop view is nearly affine. Starting at its screen corners
   // and straightening continuously avoids a duplicate-image crossfade.
   ctx.save();ctx.globalAlpha=smooth((p-.727)/.018);ctx.transform((B[0]-A[0])/1000,(B[1]-A[1])/1000,(D[0]-A[0])/640,(D[1]-A[1])/640,A[0],A[1]);ctx.drawImage(board,0,0,1000,640);ctx.restore();
  }
  if(!ready){ready=true;stage.classList.add('cinema-ready')}updateUI();
 }
 function target(force=false){const rect=section.getBoundingClientRect(),range=section.offsetHeight-scene.offsetHeight,newGoal=clamp(-rect.top/Math.max(1,range));if(newGoal===goal&&!force)return;goal=newGoal;dirty=true;queue()}
 function tick(t){raf=0;const dt=last?Math.min(40,t-last):16;last=t;let delta=goal-p;if(Math.abs(delta)<.0001)p=goal;else p+=delta*(1-Math.exp(-dt/64));velocity=Math.abs(delta);if(dirty||Math.abs(delta)>.0001){dirty=false;render()}if(Math.abs(goal-p)>.0001)queue();else last=0}
 function queue(){if(!raf)raf=requestAnimationFrame(tick)}
 addEventListener('scroll',()=>target(),{passive:true});addEventListener('resize',()=>target(true));target(true);
}
/* Wheel detents create discrete 100–120px steps. Ease coarse mouse-wheel
   gestures into native scrollTop; precision trackpads, touch, keyboard,
   scrollbar and links keep their natural behavior. */
function startSmoothWheel(){
 if(!matchMedia('(hover: hover) and (pointer: fine)').matches)return;
 let goal=scrollY,position=scrollY,raf=0,last=0;const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
 const stop=()=>{if(raf)cancelAnimationFrame(raf);raf=0;last=0;position=scrollY;goal=scrollY};
 function tick(t){const dt=last?Math.min(40,t-last):16;last=t;position+=(goal-position)*(1-Math.exp(-dt/125));if(Math.abs(goal-position)<.8){window.scrollTo(0,goal);stop();return}window.scrollTo(0,position);raf=requestAnimationFrame(tick)}
 addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||document.querySelector('dialog[open]')||e.target.closest?.('textarea,input,select,[contenteditable]'))return;
  // Smooth discrete mouse-wheel input. Precision-trackpad gestures already
  // arrive at a high frequency and must not be intercepted.
  if(e.deltaMode===0&&(Math.abs(e.deltaY)<70||Math.abs(e.deltaY%1)>.001)){if(raf)stop();return}
  if(!e.cancelable)return;const dy=e.deltaMode===1?e.deltaY*32:e.deltaMode===2?e.deltaY*innerHeight:e.deltaY;if(!dy)return;e.preventDefault();if(!raf){position=scrollY;goal=position;last=0}goal=clamp(goal+dy,0,Math.max(0,document.documentElement.scrollHeight-innerHeight));if(!raf)raf=requestAnimationFrame(tick);
 },{passive:false});
 addEventListener('pointerdown',stop,{passive:true});addEventListener('touchstart',stop,{passive:true});addEventListener('keydown',stop);addEventListener('resize',stop);addEventListener('hashchange',stop);
}
