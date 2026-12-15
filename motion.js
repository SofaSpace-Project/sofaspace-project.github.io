'use strict';
// All paths are the original unsmoothed segments, with unwrapped angles in degrees.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,u)=>a.map((x,i)=>x+(b[i]-x)*u);
const span=(points)=>{let x=points.map(p=>p[0]),y=points.map(p=>p[1]);return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]};
function route(s,run){
 const poses={...s.starts},frames=[{...poses}],clock=[0],trace=[poses.T],order=[];
 const moves=run?[['T',run.path]]:s.moves||[['T',s.path]];
 let stop=Infinity;
 for(const [k,path] of moves){
  const r=Math.max(...s.bodies[k].map(v=>Math.hypot(...v)));
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i];
   const length=Math.hypot(b[0]-a[0],b[1]-a[1])+r*Math.abs(b[2]-a[2])*Math.PI/180;
   const t=clock.at(-1),end=s.times?s.times[i]:t+Math.max(.00001,length);
   if(run?.hit?.segment===i-1) stop=t+(end-t)*run.hit.u;
   clock.push(end);poses[k]=b;frames.push({...poses});order.push(k);
   if(k==='T')trace.push(b);
  }
 }
 const T=clock.at(-1);
 function sample(at){
  const time=Math.min(stop,T*clamp(at));
  let i=0;while(i<clock.length-2&&clock[i+1]<time)i++;
  const u=clamp((time-clock[i])/(clock[i+1]-clock[i]));
  const k=order[i],b={...frames[i]};b[k]=mix(b[k],frames[i+1][k],u);
  return {b,time,k,i,u,hit:time>=stop,progress:time/T};
 }
 return {sample,trace,frames,clock,T,stop:stop/T,hit:run?.hit};
}
const colors={
 body:['#9aead1','#32bf99','#006753'],goal:['#e2eeff','#d4e7ff','#2869db'],
 aux:['#dfccfa','#b895e5','#7448a4'],bad:['#ffb39c','#ef7159','#a32f29'],
 start:['#dbf1e8','#bfe7d9','#459d86']
};
function shapePath(rings){
 let p=new Path2D(); for(const ring of rings){
  p.moveTo(ring[0][0],ring[0][1]);for(let i=1;i<ring.length;i++)p.lineTo(...ring[i]);p.closePath()
 } return p;
}
const mapCache=new WeakMap();
function drawing(s){
 if(!mapCache.has(s))mapCache.set(s,{free:shapePath(s.free),pieces:Object.fromEntries(Object.entries(s.bodies).map(([k,v])=>[k,shapePath([v])])),box:span(s.free[0])});
 return mapCache.get(s)
}
const layers=new WeakMap();
function ground(s,m,w,h,scale,x,y,style,r){
 // Wall hatching is clipped to the exterior of the exact free-space polygon.
 const off=document.createElement('canvas');off.width=Math.round(w*r);off.height=Math.round(h*r);
 const c=off.getContext('2d');c.scale(r,r);c.translate(x,y);c.scale(scale,-scale);
 const U=1/scale;const [l,d,rr,t]=m.box;
 c.lineJoin='round';
 const hero=style==='hero',lab=style==='focus',tiny=style==='tiny',dark=style==='model';
 const depth=hero?8:lab?5:tiny?1:2.5;
 const thick=hero&&s.id==='SS3K-DV0074'?Math.min(10,scale*.97):hero?Math.min(s.id==='SS3K-DV0020'?16:20,scale*1.48):lab?14:tiny?4:dark?6:6;
 // Rounded strokes add visual depth outward, leaving the traversable boundary unchanged.
 c.save();
 c.translate(0,-depth*U);
 c.fillStyle=hero?'#748883':'#879790';
 c.lineWidth=2*thick*U;c.strokeStyle=c.fillStyle;
 c.shadowColor='rgba(18,45,38,.16)';c.shadowBlur=(hero?10:3)*r;c.shadowOffsetY=depth*r*.7;
 c.stroke(m.free);c.fill(m.free,'evenodd');c.restore();
 const wall=c.createLinearGradient(l,t,rr,d);
 wall.addColorStop(0,'#e2e8e2');wall.addColorStop(.55,'#c6d3cc');wall.addColorStop(1,'#dbe2dd');
 c.lineWidth=(2*thick+1.6)*U;c.strokeStyle='#637871';c.stroke(m.free);
 c.lineWidth=2*thick*U;c.strokeStyle=wall;c.stroke(m.free);c.fillStyle=wall;c.fill(m.free,'nonzero');
 for(const hole of s.free.slice(1)){c.fill(shapePath([hole]))}
 if(hero||lab){
  c.save();c.globalCompositeOperation='source-atop';c.lineWidth=.65*U;c.strokeStyle='rgba(78,104,93,.18)';
  c.beginPath();for(let j=l-(t-d)-8;j<rr+8;j+=6*U){c.moveTo(j,d-6);c.lineTo(j+(t-d+12),t+6)}c.stroke();c.restore();
 }
 c.save();
 c.fillStyle='#fffefa';c.fill(m.free,'evenodd');c.clip(m.free,'evenodd');
 if(hero||lab){
  c.fillStyle='rgba(48,98,79,.12)';
  for(let i=Math.floor(l);i<rr;i++)for(let j=Math.floor(d);j<t;j++)c.fillRect(i-.6*U,j-.6*U,1.2*U,1.2*U);
  c.strokeStyle='rgba(25,54,45,.08)';c.lineWidth=6*U;c.stroke(m.free)
 }
 c.restore();c.strokeStyle=hero?'#3d574e':'#586e65';c.lineWidth=(hero?1.5:tiny?.8:1.1)*U;c.stroke(m.free);
 return off
}
function paint(el,s,tr,t,opt={}){
 const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
 const r=clamp(window.devicePixelRatio||1,1.6,2.5);
 const style=opt.style||'normal',hero=style==='hero',focus=style==='focus',tiny=style==='tiny',model=style==='model';
 let m=drawing(s),[l,d,rr,top]=opt.box||m.box;
 const docking=hero&&s.id==='SS3K-DV0074';
 const pad=docking?Math.min(19,h*.062):hero?(s.id==='SS3K-DV0020'?Math.min(26,w*.056):Math.min(35,w*.07)):focus?24:tiny?8:model?10:12;
 const scale=Math.min((w-2*pad)/(rr-l),(h-2*pad)/(top-d)),X=w*.5-(l+rr)*scale/2,Y=h*.5+(d+top)*scale/2-(hero?4:0);
 const W=Math.round(w*r),H=Math.round(h*r);
 if(el.width!==W||el.height!==H){el.width=W;el.height=H}
 const ctx=el.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);
 const frame=tr.sample(t),u=1/scale;
 let z=layers.get(el);
 if(!z||z.s!==s||z.w!==w||z.h!==h||z.r!==r||z.style!==style){
  z={s,w,h,r,style,img:ground(s,m,w,h,scale,X,Y,style,r)};layers.set(el,z)
 }
 ctx.save();ctx.scale(r,r);ctx.lineJoin='round';ctx.lineCap='round';
 const walls=opt.walls??1;
 if(walls<1&&hero){
  ctx.save();ctx.translate(X,Y);ctx.scale(scale,-scale);ctx.strokeStyle='rgba(141,91,35,.45)';ctx.lineWidth=1.25*u;ctx.setLineDash([4*u,4*u]);ctx.stroke(m.free);ctx.restore()
 }
 if(walls>0){
  ctx.save();ctx.globalAlpha=clamp(walls*3);
  if(walls<1){ctx.beginPath();ctx.rect(0,0,w*walls,h);ctx.clip()}
  ctx.drawImage(z.img,0,0,w,h);ctx.restore()
 }
 ctx.translate(X,Y);ctx.scale(scale,-scale);
 function piece(p,k,theme,alpha=1,raised=false){
  const [a,b,ink]=colors[theme],poly=m.pieces[k],rad=p[2]*Math.PI/180,goal=theme==='goal';
  const sw=hero?2.1:focus?1.9:tiny?1:model?1.35:1.25;
  ctx.save();ctx.globalAlpha=alpha;ctx.translate(p[0],p[1]);
  if(raised&&(hero||focus)){
   ctx.save();ctx.translate(0,-u*(hero?3.7:2.2));ctx.rotate(rad);ctx.fillStyle=ink;ctx.strokeStyle=ink;ctx.lineWidth=sw*u;ctx.stroke(poly);ctx.fill(poly);ctx.restore()
  }
  ctx.rotate(rad);
  const grad=ctx.createLinearGradient(-1,2,1,-1.6);grad.addColorStop(0,a);grad.addColorStop(1,b);
  ctx.fillStyle=grad;ctx.strokeStyle=ink;ctx.lineWidth=sw*u;
  if(goal){ctx.setLineDash([(hero?6:3)*u,(hero?4:2.8)*u]);ctx.lineCap='butt'}
  ctx.fill(poly);ctx.stroke(poly);
  if(raised&&(hero||focus)){
   ctx.save();ctx.clip(poly);ctx.strokeStyle='rgba(255,255,255,.48)';ctx.lineWidth=sw*2.9*u;ctx.stroke(poly);ctx.restore();ctx.stroke(poly)
  }
  ctx.restore()
 }
 function line(pts,stroke,lw,pattern=[]){
  ctx.save();ctx.strokeStyle=stroke;ctx.lineWidth=lw*u;ctx.setLineDash(pattern.map(v=>v*u));ctx.beginPath();
  pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.restore()
 }
 function dot(p,r,col){ctx.fillStyle=col;ctx.beginPath();ctx.arc(p[0],p[1],r*u,0,Math.PI*2);ctx.fill()}
 if(opt.wire){
  ctx.save();ctx.strokeStyle='#1e8290';ctx.lineWidth=1.3*u;ctx.stroke(m.free);
  for(const ring of s.free){for(let i=0;i<ring.length;i+=Math.ceil(ring.length/14))dot(ring[i],1.9,'#167481')}
  ctx.restore();ctx.restore();return frame
 }
 if(opt.layoutOnly){ctx.restore();return frame}
 for(const g of s.gates){
  const open=g.open[0]<=frame.time&&frame.time<=g.open[1];
  const [a,b,c,d]=g.bounds;
  ctx.save();ctx.fillStyle=open?'#fff3c7':'#f3a62f';ctx.fillRect(a,b,c-a,d-b);
  ctx.lineWidth=(open?.75:1.4)*u;ctx.strokeStyle=open?'#c98822':'#9f5800';
  if(open)ctx.setLineDash([3*u,3*u]);ctx.strokeRect(a,b,c-a,d-b);ctx.restore()
 }
 if(opt.poses){
  line(tr.trace,'#5d9688',1.1,[4,4]);for(const p of tr.trace)piece(p,'T','body');ctx.restore();return frame
 }
 if(model&&s.id==='SS3K-TE0264'){
  // The outlined locator surrounds each tiny post without changing its footprint.
  for(const ring of s.free.slice(1)){
   const [x1,y1,x2,y2]=span(ring),a=(x1+x2)*.5,b=(y1+y2)*.5;
   ctx.save();ctx.strokeStyle='#5c4851';ctx.lineWidth=1.2*u;ctx.beginPath();ctx.arc(a,b,3.5*u,0,2*Math.PI);ctx.stroke();ctx.restore()
  }
 }
 if(docking&&walls>=.999){
  // The amber bars use the original post footprints. A small halo draws the eye to each pair.
  ctx.save();
  for(const ring of s.free.slice(1)){
   const [x0,y0,x1,y1]=span(ring),target=y0>15;
   const emphasis=target?clamp((t-.76)/.19):clamp(1-t/.21);
   if(emphasis>0){
    ctx.beginPath();ctx.arc((x0+x1)/2,(y0+y1)/2,Math.max(6.4*u,1.04),0,Math.PI*2);
    ctx.lineWidth=1.2*u;ctx.strokeStyle='rgba(184,103,26,'+.52*emphasis+')';ctx.stroke();
   }
   const post=shapePath([ring]);
   ctx.fillStyle='#f0ae3e';ctx.strokeStyle='#84450c';ctx.lineWidth=1.2*u;
   ctx.fill(post);ctx.stroke(post);
  }
  ctx.restore()
 }
 if(!opt.noGoal&&frame.progress>=.91)piece(s.goal,'T','goal');
 const path=tr.trace;
 if(!opt.input&&walls>=.99){
  if(hero||focus||model||opt.trail){
   if((hero||opt.trail)&&!docking){
    for(const a of [.2,.38,.56,.74]){
     if(Math.abs(a-frame.progress)>.106)piece(tr.sample(a).b.T,'T','body',hero?.19:.34)
    }
   }
   line(path,model?'#85a398':hero?'#43a68d':'#71ad9d',hero?2:1.2,hero?[5,6]:[3,4])
  }
  const trail=tr.frames.slice(0,frame.i+1).map(p=>p.T).concat([frame.b.T]);
  line(trail,'#02816d',hero?2.3:focus?2:1.4,hero||focus?[6,5]:[3,3]);
  if(model||opt.trail)for(const p of path)dot(p,model?1.65:1,'#43897c');
  if(hero||focus)piece(s.starts.T,'T','start',.78);
 }
 if(!opt.noGoal&&frame.progress<.91)piece(s.goal,'T','goal');
 for(const [k,p] of Object.entries(frame.b))if(k!=='T')piece(p,k,'aux',1,true);
 if(opt.trail)piece(s.starts.T,'T','body');
 else piece(frame.b.T,'T',frame.hit?'bad':'body',1,!frame.hit);
 if(frame.hit){
  const overlap=tr.hit.overlap;
  for(const pol of overlap.type==='Polygon'?[overlap.coordinates]:overlap.coordinates){
   const collision=shapePath(pol);ctx.fillStyle='#c22217';ctx.fill(collision,'evenodd');
   const [x0,y0,x1,y1]=span(pol[0]);
   ctx.save();ctx.strokeStyle='#d63928';ctx.lineWidth=1.5*u;
   ctx.beginPath();ctx.arc((x0+x1)/2,(y0+y1)/2,Math.max(7*u,.56*Math.hypot(x1-x0,y1-y0)+3*u),0,2*Math.PI);ctx.stroke();ctx.restore()
  }
 }
 ctx.restore();return frame
}

