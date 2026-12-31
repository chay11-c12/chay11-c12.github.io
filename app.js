(() => {
'use strict';
const q = (s, root=document) => root.querySelector(s);
const qa = (s, root=document) => [...root.querySelectorAll(s)];
const clamp = (v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth = v=>{v=clamp(v);return v*v*(3-2*v)};
const mix=(a,b,t)=>a+(b-a)*t;
const projects={
 ad:{title:'Active Directory lab',art:'infrastructure.webp',summary:'A personal Windows domain lab for practicing the core responsibilities of IT support and junior system administration.',scope:['Windows Server 2019 and Windows 11 client environment.','Organizational units, group policies, user and group management.','DNS, DHCP, account provisioning and client connectivity troubleshooting.'],tools:'Windows Server · Active Directory · Group Policy · DNS · DHCP'},
 soc:{title:'Threat detection lab',art:'detection.webp',summary:'A home-lab environment for understanding security event telemetry, search and alert investigation.',scope:['Explore Windows Event Logs and Sysmon telemetry in Splunk.','Practice searches and detection rules mapped to relevant MITRE ATT&CK techniques.','Investigate events, identify indicators and document findings.'],tools:'Splunk · Sysmon · Windows Event Logs · MITRE ATT&CK'},
 phish:{title:'Phishing analysis lab',art:'phishing.webp',summary:'A controlled learning workflow for evaluating suspicious email and documenting indicators of compromise.',scope:['Review sender information, headers, links and attachments.','Investigate indicators in a safe, controlled environment.','Practice classification, triage and evidence documentation.'],tools:'Email headers · IOC analysis · Safe sandboxing · Wireshark'}
};
const dialog=q('#project-dialog');let priorFocus;
qa('[data-open]').forEach(button=>button.addEventListener('click',()=>{
 const project=projects[button.dataset.open];if(!project)return;priorFocus=button;
 q('#dialog-title').textContent=project.title;q('.dialog-art').src='assets/'+project.art;
 q('.dialog-summary').textContent=project.summary;q('.dialog-tools').textContent=project.tools;
 q('.dialog-list').replaceChildren(...project.scope.map(s=>{const li=document.createElement('li');li.textContent=s;return li;}));
 dialog.showModal();document.body.style.overflow='hidden';q('.dialog-close').focus();
}));
q('.dialog-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
dialog.addEventListener('close',()=>{document.body.style.overflow='';priorFocus?.focus({preventScroll:true})});
const menu=q('.menu-toggle'),links=q('.nav nav');
menu.addEventListener('click',()=>{const open=links.classList.toggle('open');menu.setAttribute('aria-expanded',String(open))});
qa('.nav nav a').forEach(a=>a.addEventListener('click',()=>{links.classList.remove('open');menu.setAttribute('aria-expanded','false')}));
const motionEnabled=document.documentElement.classList.contains('motion-on');
const motionButton=q('.motion-switch');
motionButton.setAttribute('aria-pressed',String(motionEnabled));
q('.motion-switch-label').textContent=motionEnabled?'Motion on':'Enable animation';
function changeMotion(enabled){
 const url=new URL(location.href);url.searchParams.set('motion',enabled?'on':'off');
 try{localStorage.setItem('cc-motion-choice',enabled?'on':'off')}catch(e){}
 // Bring the reader back to the relevant section after changing the mode.
 const aboutRect=q('#about').getBoundingClientRect();
 if(aboutRect.top<innerHeight/2&&aboutRect.bottom>60)url.hash='about';
 location.replace(url.href);
}
motionButton.addEventListener('click',()=>changeMotion(!motionEnabled));
qa('[data-motion-enable]').forEach(b=>b.addEventListener('click',()=>changeMotion(true)));
if(!motionEnabled)return;
// The cinematic opening is a single sticky viewport; every point in the
// scroll range maps to a moment in the original continuous camera take.
startCinema();
startSmoothWheel();
if(!window.gsap||!window.ScrollTrigger)return;
gsap.registerPlugin(ScrollTrigger);
const desktop=gsap.matchMedia();
desktop.add('(min-width: 801px)',()=>{
const rail=q('.skill-rail'),railProgress=q('.rail-progress i');
const distance=()=>Math.max(0,rail.scrollWidth-window.innerWidth);
gsap.to(rail,{x:()=>-distance(),ease:'none',scrollTrigger:{trigger:'.skills',start:'top top',end:()=>'+='+Math.max(window.innerHeight*1.1,distance()*1.30),pin:'.skills-pin',scrub:.24,anticipatePin:1,invalidateOnRefresh:true,onUpdate:self=>railProgress.style.width=(self.progress*100)+'%'}});
const slides=qa('.project-slide'),indicator=q('.current-project'),galleryProgress=q('.gallery-indicator i');
function galleryRender(p){
 const segment=clamp(p)*2,base=Math.min(1,Math.floor(segment)),t=smooth(segment-base),index=t>.52?base+1:base;
 slides.forEach((el,i)=>{
  const previous=i===base,next=i===base+1,visible=previous||next;
  const alpha=previous?1:next?t:0;
  // Keep the original artwork crossfade and camera movement, but sequence
  // the text fades independently: no two titles are visible together.
  const textAlpha=previous?1-smooth(clamp((t-.34)/.155)):next?smooth(clamp((t-.505)/.155)):0;
  gsap.set(el,{autoAlpha:visible?alpha:0,yPercent:next?mix(9,0,t):previous?mix(0,-5,t):0,scale:next?mix(1.035,1,t):1,zIndex:next?3:previous?2:0,pointerEvents:i===index&&textAlpha>.05?'auto':'none'});
  gsap.set([el.querySelector('.project-content'),el.querySelector('.art-note')],{autoAlpha:textAlpha});
  el.inert=i!==index||textAlpha<=.05;el.classList.toggle('active',i===index);
 });
 indicator.textContent=String(index+1).padStart(2,'0');galleryProgress.style.width=(p*100)+'%';
}
galleryRender(0);let g={p:0};
gsap.to(g,{p:1,ease:'none',onUpdate:()=>galleryRender(g.p),scrollTrigger:{trigger:'.gallery',start:'top top',end:()=>'+='+window.innerHeight*2.7,pin:'.gallery-pin',scrub:.28,anticipatePin:1}});
gsap.to('.marquee-track',{x:()=>-Math.min(q('.marquee-track').scrollWidth-window.innerWidth,window.innerWidth*.9),ease:'none',scrollTrigger:{trigger:'.marquee',start:'top bottom',end:'bottom top',scrub:.3}});
qa('.reveal').forEach(el=>gsap.fromTo(el,{opacity:.08,y:45},{opacity:1,y:0,duration:.8,ease:'power2.out',scrollTrigger:{trigger:el,start:'top 94%',toggleActions:'play none none none'}}));
if(document.fonts?.ready)document.fonts.ready.then(()=>ScrollTrigger.refresh());
return ()=>{gsap.set([rail,...slides,...qa('.project-content'),...qa('.art-note')],{clearProps:'all'});slides.forEach(s=>s.inert=false);};
});
})();
