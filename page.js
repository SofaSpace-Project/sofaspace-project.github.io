'use strict';
const $=s=>document.querySelector(s),icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
// Keep the compact navigation usable by touch, keyboard, and outside clicks.
const mast=$('.mast'),menuButton=$('#section-toggle'),sectionNav=$('#sections');
function setMenu(open){
 menuButton.setAttribute('aria-expanded',String(open));
 menuButton.setAttribute('aria-label',open?'Close section menu':'Open section menu')
}
menuButton.addEventListener('click',()=>setMenu(menuButton.getAttribute('aria-expanded')!=='true'));
function dismissMenu(e){
 if(menuButton.getAttribute('aria-expanded')==='true'&&!sectionNav.contains(e.target)&&!menuButton.contains(e.target))setMenu(false)
}
document.addEventListener('pointerdown',dismissMenu);
document.addEventListener('focusin',dismissMenu);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&menuButton.getAttribute('aria-expanded')==='true'){setMenu(false);menuButton.focus({preventScroll:true})}
});
sectionNav.addEventListener('click',e=>{
 if(e.target.closest('a'))setMenu(false)
});
window.addEventListener('hashchange',()=>setMenu(false));
matchMedia('(max-width:720px)').addEventListener('change',()=>setMenu(false));

const loops=[];
const observer=new IntersectionObserver(entries=>{for(const e of entries)for(const loop of loops)if(loop.el===e.target)loop.visible=e.isIntersecting},{rootMargin:'30px'});
function ticker(el,fn,fps=36){
 const loop={el,fn,visible:false,prev:0,interval:1000/fps};
 loops.push(loop);observer.observe(el);
}
function step(now){
 for(const a of loops)if(a.visible&&now-a.prev>a.interval-.4){
  a.fn(Math.min(now-a.prev,72));a.prev=now
 }
 requestAnimationFrame(step)
}
requestAnimationFrame(step);
const redraws=[];
function player(id,region,label,seconds,draw,start=.015){
 const e=$(id);
 e.innerHTML='<button class="play"></button><input aria-label="'+label+' progress" type="range" min="0" max="1000" value="0"><button class="again" aria-label="Restart '+label+'">'+icon('again')+'</button>';
 const play=e.querySelector('.play'),bar=e.querySelector('input'),again=e.querySelector('.again');
 let t=reduced?.56:start,running=!reduced;
 const update=()=>{
  play.innerHTML=icon(running?'pause':'play');
  play.title=(running?'Pause ':'Play ')+label;
  play.setAttribute('aria-label',play.title)
 };
 function render(){
  const p=clamp(t);bar.value=Math.round(p*1000);bar.style.setProperty('--p',(100*p)+'%');
  bar.setAttribute('aria-valuetext',Math.round(p*100)+'%');draw(p)
 }
 let segment=null;
 function set(v,auto){segment=null;t=v;running=auto;update();render()}
 function replayPart(start,end){set(start,true);segment={end,speed:(end-start)*seconds/3.6}}
 play.onclick=()=>set(!running&&t>=1?0:t,!running);
 bar.oninput=()=>set(+bar.value/1000,false);
 again.onclick=()=>set(0,true);
 update();render();redraws.push(render);
 ticker($(region),delta=>{
  if(!running)return;
  const before=t;t+=delta/seconds/1000*(segment?.speed??1);
  if(segment&&t>=segment.end){set(segment.end,false);return}
  if(t>1.17)t=0;
  if(before<1||t===0)render()
 },50);
 return {set,render,replayPart,active:()=>running}
}
const S=SOFA.tasks.S,GP=SOFA.tasks.GP,tS=route(S),tGP=route(GP),heroGP=SOFA.heroGP,tHeroGP=route(heroGP);
player('#heroControls','.teaser','teaser',10.5,p=>{
 const q=paint($('#plan'),S,tS,clamp((p-.045)/.91),{style:'hero'});
 const v=clamp((p-.155)/.8);
 paint($('#construct'),heroGP,tHeroGP,v,{style:'hero',walls:clamp((p+.018)/.155)});
 if(q)$('#heading').textContent='θ = '+Math.round(q.b.T[2]).toString().replace('-','−')+'°';
 $('#design-stage').textContent=p<.137?'Drawing the layout':p<.155?'Layout ready':v>=1?'Goal reached':v<.30?'Clearing the first pair':v<.55?'Reorienting':v<.73?'Passing through the gap':'Fitting the second pair'
},.235);
const corner=SOFA.models[0],demo=route(corner,corner.runs[4]);
let explainTime=1;
function demoDraw(){
 paint($('#poses'),corner,demo,0,{poses:true});
 paint($('#cross'),corner,demo,(demo.clock[1]+(demo.stop*demo.T-demo.clock[1])*clamp(explainTime))/demo.T+1e-8,{style:'normal',box:[5,9,16,27]})
}
$('#explain').onclick=()=>{explainTime=0;demoDraw()};
ticker($('.collision'),dt=>{if(explainTime<1){explainTime+=dt/2450;demoDraw()}});
demoDraw();redraws.push(demoDraw);
const tasks=[
 ['R','Layout reconstruction','Recover the boundaries from the scene image.','Scene image','Geometry',{input:true},{wire:true,walls:0}],
 ['S','Continuous motion planning','Find a continuous route through the given space.','Scene + rules','Motion',{input:true},{trail:true}],
 ['G','Layout design','Place the walls so all three passages work.','Endpoints + rules','Layout',{input:true,walls:0},{layoutOnly:true}],
 ['GP','Joint layout and motion generation','Design the space and submit one complete route.','Endpoints + rules','Layout + motion',{input:true,walls:0},{trail:true}]
];
for(const [id,title,brief,first,last,fi,la] of tasks){
 let el=document.createElement('article');el.innerHTML='<div class="fighead"><span class="role '+(id[0]==='G'?'amber':'')+'">'+id+'</span><h3>'+title+'</h3></div><p>'+brief+'</p><div class="steps"><figure><canvas aria-label="'+first+'"></canvas><figcaption>'+first+'</figcaption></figure>'+icon('arr')+'<figure><canvas aria-label="'+last+'"></canvas><figcaption>'+last+'</figcaption></figure></div>';
 $('#tasks').append(el);
 const [a,b]=el.querySelectorAll('canvas');
 function render(){paint(a,GP,tGP,0,fi);paint(b,GP,tGP,1,la)}
 render();redraws.push(render)
}
const names={
 C03:['Continuous reorientation','The L-shaped body starts and ends level. Between the central blocks, it turns from 75° to 20° as it slides. Turning in place at either end of this slide would cause a collision.','Watch the turn'],
 C04:['Concavity-aware maneuvering','Four posts sit inside alternating slots of the body. A short slide frees room to turn, letting the arms disengage one after another.','Watch the four posts'],
 C01:['Preparatory reorientation','The body turns before reaching the baffles. Its wide ends need different angles to clear the alternating gaps.','Turn before entry'],
 C02:['Route selection','The upper branch allows a little forward motion but no complete passage. The body backs out and crosses through the lower branch.','Switch to the lower branch'],
 C05:['Retreat and reconfiguration','The goal is just to the right, but the body faces the wrong way. It backs into the lower chamber, turns around and returns through the same opening.','Retreat, turn and return'],
 C06:['Multi-object rearrangement','The green body backs away. Two purple pieces turn aside in sequence, leaving enough room for the green body to rotate into the exit.','Make room to rotate'],
 C07:['Spatiotemporal coordination','The body takes the lower passage and waits between gates. The first opens at 12 s and closes at 22 s. The second opens at 26 s and closes at 35 s.','Wait between the gates']
};
const groups=[['Geometric compatibility',['C03','C04']],['Nonlocal maneuver planning',['C01','C02','C05']],['Interactive and temporal coordination',['C06','C07']]];
const codes=groups.flatMap(x=>x[1]),tracks={},mini=[];
let selected='C03',mechPlayer,miniTime=.33;
for(const [family,keys] of groups){
 const group=document.createElement('div');group.className='family';
 group.innerHTML='<h3>'+family+'</h3><div class="minis"></div>';$('#families').append(group);
 for(const k of keys){
  const s=SOFA.mechanisms[k];tracks[k]=route(s);
  const e=document.createElement('button');e.id=k;e.setAttribute('aria-controls','details');
  e.innerHTML='<canvas aria-hidden="true"></canvas><b>'+k+'</b><span>'+names[k][0]+'</span>';
  e.onclick=()=>choose(k,true);group.lastChild.append(e);mini.push([e.firstChild,k])
 }
}
function small(){
 for(const [canvas,k] of mini)if(!mechPlayer||k!==selected)paint(canvas,SOFA.mechanisms[k],tracks[k],clamp(miniTime),{style:'tiny'})
}
small();redraws.push(small);
ticker($('#families'),dt=>{if(mechPlayer.active()){miniTime+=dt/11500;if(miniTime>1.09)miniTime=0;small()}},18);
function choose(k,scroll=false){
 selected=k;const s=SOFA.mechanisms[k];$('#windows').hidden=!s.times;$('#turnAt').hidden=k!=='C03';
 for(const c of codes)$('#'+c).setAttribute('aria-pressed',String(k===c));
 $('#mtitle').textContent=names[k][0];$('#mtext').textContent=names[k][1];
 $('#mtag').textContent=k+'  /  '+s.id+(s.tags.length>1?'  ·  Also '+s.tags.find(a=>a!==k):'');
 $('#detailCanvas').setAttribute('aria-label',names[k][0]+' demonstration');
 if(mechPlayer)mechPlayer.set(reduced?.5:0,!reduced);
 if(scroll){
  const b=$('#details').getBoundingClientRect();
  if(b.bottom>innerHeight||b.top<0)$('#details').scrollIntoView({block:'center',behavior:reduced?'instant':'smooth'})
 }
}
choose(selected);
$('#previous').onclick=()=>choose(codes[(codes.indexOf(selected)+6)%7]);
$('#next').onclick=()=>choose(codes[(codes.indexOf(selected)+1)%7]);
mechPlayer=player('#mechanismControls','#details','mechanism',11,p=>{
 const s=SOFA.mechanisms[selected],f=paint($('#detailCanvas'),s,tracks[selected],p,{style:'focus'});
 if(!f)return;
 if(s.times)$('#windows').style.setProperty('--clock',clamp(p)*100+'%');
 paint($('#'+selected+' canvas'),s,tracks[selected],p,{style:'tiny'});
 $('#mstate').textContent=s.times?('t = '+f.time.toFixed(1)+' s   ·   '+(f.time>=19.3&&f.time<26.2?'Waiting between gates':f.time>=12&&f.time<=22?'First gate open':f.time>=26&&f.time<=35?'Second gate open':'Lower gates closed')):s.moves?(p===1?'Goal reached':f.k==='T'?'Main body moving':'Moving piece '+f.k):'x = '+f.b.T[0].toFixed(1)+'    y = '+f.b.T[1].toFixed(1)+'    θ = '+Math.round(f.b.T[2])+'°'
},.09);
$('#turnAt').onclick=()=>{
 const {clock,T}=tracks.C03;
 mechPlayer.replayPart(clock[2]/T,clock[3]/T)
};
$('#waitAt').onclick=()=>mechPlayer.set(24/tracks.C07.T,false);
const replayLabels=['Island detour','Two fixed posts'];
const modelNames=SOFA.results.map(row=>row.name);
let current=0,runs=[],replayPlayer,inspecting=-1;
const cells=[];
for(let i=0;i<replayLabels.length;i++){
 const el=document.createElement('button');el.textContent=replayLabels[i];el.onclick=()=>selectScene(i);$('#scenes').append(el)
}
for(const n of modelNames){
 const node=document.createElement('figure');
 node.innerHTML='<figcaption><b>'+n+'</b><span></span></figcaption><canvas aria-label="'+n+' trajectory"></canvas>';
 $('#models').append(node);cells.push(node)
}
function selectScene(i){
 current=i;inspecting=-1;
 const s=SOFA.models[i];runs=s.runs.map(v=>route(s,v));
 [...$('#scenes').children].forEach((e,j)=>e.setAttribute('aria-pressed',String(i===j)));
 $('#scene-name').textContent=s.id;
 let count=0;
 runs.forEach((run,j)=>{
  const type=run.hit?.kind||'valid';if(!run.hit)count++;
  cells[j].className=type;
  const item=cells[j],label={valid:'Valid',between:'Between poses',pose:'At pose'}[type];
  item.querySelector('span').textContent=label;
  item.querySelector('button')?.remove();
  if(run.hit){
   const inspect=document.createElement('button');inspect.className='inspect';
   inspect.title='Inspect '+modelNames[j]+' collision';inspect.setAttribute('aria-label',inspect.title);
   inspect.onclick=()=>{
    inspecting=j;
    const h=run.hit;
    const model=document.createElement('strong'),note=document.createElement('span');
    model.textContent=modelNames[j];
    note.className='hit-note';note.textContent=' · Red marks the overlap.';
    const where=h.kind==='pose'?'Submitted pose '+(h.segment+2):'Segment '+(h.segment+1)+' · '+(h.u*100).toFixed(1)+'% through the move';
    $('#inspect').replaceChildren(model,' · '+where,note);
    replayPlayer.set(Math.min(1,run.stop+1e-10),false);
    if(matchMedia('(max-width:820px)').matches){
     const tile=item.getBoundingClientRect(), limit=$('.replay-dock').getBoundingClientRect().top-8;
     const top=matchMedia('(max-width:720px)').matches?mast.getBoundingClientRect().bottom+8:8;
     if(tile.bottom>limit||tile.top<top){
      const dy=tile.height>limit-top?tile.top-top:tile.bottom>limit?tile.bottom-limit:tile.top-top;
      window.scrollBy({top:dy,behavior:reduced?'instant':'smooth'})
     }
    }
   };
   item.append(inspect)
  }
 });
 $('#model-note').textContent=count+' of 8 valid. '+[modelNames[4]+' clears every submitted pose but clips the slanted corner between poses 2 and 3.','Two small posts sit inside the notches at the start. Watch the right post as '+modelNames[0]+' slides the body sideways and turns it.'][i];
 replayPlayer?.set(reduced?.75:0,!reduced)
}
selectScene(0);
replayPlayer=player('#modelControls','#replay','all eight models',10,p=>{
 if(inspecting!==-1&&Math.abs(p-runs[inspecting].stop)>.00005)inspecting=-1;
 $('#inspect').hidden=inspecting===-1;
 runs.forEach((tr,i)=>{
  cells[i].classList.toggle('inspected',i===inspecting);
  paint(cells[i].querySelector('canvas'),SOFA.models[current],tr,p,{style:'model'})
 })
});
const requested = {
 "GPT-6 Astra": "xhigh",
 "Claude Fable 5.1": "Adaptive thinking · max",
 "DeepSeek V4.1 Flash": "Thinking enabled · max",
 "Gemini 4 Argon": "High-reasoning endpoint",
 "GLM-5.3-Flash": "Thinking enabled · max",
 "Grok 4.7": "xhigh",
 "Kimi K3": "Max effort",
 "Qwen3.5-9B": "Thinking enabled"
};
for(const {name,values} of SOFA.results){
 const row=document.createElement('tr');
 row.innerHTML='<th scope="row">'+name+'<span class="setting-small">'+requested[name]+'</span></th><td class="effort">'+requested[name]+'</td>'+values.map((v,i)=>'<td class="'+(v===Math.max(...SOFA.results.map(r=>r.values[i]))?'best':'')+'">'+v.toFixed(2)+'</td>').join('');
 $('#scores').append(row)
}
// A single tab stop per chart. Arrow keys move across a stage or a model.
for(const figure of document.querySelectorAll('.research-graph')){
 const tip=document.createElement('div');tip.className='plot-tip';tip.hidden=true;
 tip.setAttribute('aria-hidden','true');figure.append(tip);
 let hot=null;
 function hide(){
  if(hot)hot.classList.remove('active');
  tip.hidden=true;hot=null
 }
 function reveal(target){
  if(!target||target===hot)return;
  hide();hot=target;hot.classList.add('active');
  const head=document.createElement('b');head.textContent=hot.dataset.head;
  tip.replaceChildren(head,document.createTextNode(hot.dataset.hint.split('|').join('\n')));
  tip.style.left='0px';tip.style.top='0px';tip.hidden=false;
  const box=figure.getBoundingClientRect(), hit=hot.querySelector('.hitbox').getBoundingClientRect();
  const cx=hit.left-box.left+hit.width/2, above=hit.top-box.top-tip.offsetHeight-10;
  const below=hit.bottom-box.top+10;
  const y=above>=4||below+tip.offsetHeight>box.height?above:below;
  tip.style.left=clamp(cx-tip.offsetWidth/2,5,figure.clientWidth-tip.offsetWidth-5)+'px';
  tip.style.top=Math.max(y,3)+'px'
 }
 figure.addEventListener('pointerover',e=>{
  if(e.pointerType!=='mouse')return;
  const target=e.target.closest('.datum');
  if(target)reveal(target);else hide()
 });
 figure.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hide()});
 figure.addEventListener('focusin',e=>reveal(e.target.closest('.datum')));
 figure.addEventListener('focusout',hide);
 figure.addEventListener('click',e=>reveal(e.target.closest('.datum')));
 document.addEventListener('pointerdown',e=>{if(hot&&!hot.contains(e.target))hide()});
 document.addEventListener('keydown',e=>{if(hot&&e.key==='Escape')hide()});
 figure.addEventListener('keydown',e=>{
  const cell=e.target.closest('.datum');
  if(!cell)return;
  if(e.key==='Enter'||e.key===' '){e.preventDefault();reveal(cell);return}
  const plot=cell.closest('.plot'),cells=Array.from(plot.querySelectorAll('.datum'));
  const index=cells.indexOf(cell),width=Number(plot.dataset.step);
  const offsets={ArrowDown:width,ArrowUp:-width,ArrowLeft:-1,ArrowRight:1,Home:-index,End:cells.length-index-1};
  if(!Object.prototype.hasOwnProperty.call(offsets,e.key))return;
  e.preventDefault();
  const next=cells[clamp(index+offsets[e.key],0,cells.length-1)];
  cell.setAttribute('tabindex','-1');next.setAttribute('tabindex','0');next.focus()
 });
 window.addEventListener('resize',hide)
}

$('#copy').onclick=async()=>{
 const t=$('#bib').textContent;let success=false;
 try{await navigator.clipboard.writeText(t);success=true}catch{
  const range=document.createRange();range.selectNodeContents($('#bib'));const sel=getSelection();sel.removeAllRanges();sel.addRange(range);success=document.execCommand('copy');if(success)sel.removeAllRanges()
 }
 $('#copy span').textContent=success?'Copied':'Select and copy';
 setTimeout(()=>$('#copy span').textContent='Copy BibTeX',2000)
};
let resize;
window.addEventListener('resize',()=>{cancelAnimationFrame(resize);resize=requestAnimationFrame(()=>redraws.forEach(f=>f()))});

