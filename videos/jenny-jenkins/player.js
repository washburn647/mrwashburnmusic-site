'use strict';
// Jenny Jenkins: the intro, then the instrumental loops while kids pick a color; each pick plays a
// take of that color not heard yet, from the next bar. End (the corner button, after the intro)
// plays the ending from the next bar, or straight after a verse that's playing.
const CLIPS = window.CLIPS;
const COLORS=[['red','#e53935',['red1','red2','red3']],['orange','#fb8c00',['orange1','orange2']],['yellow','#fdd835',['yellow1','yellow2']],
 ['green','#43a047',['green1','green2','green3']],['blue','#1e88e5',['blue1','blue2','blue3']],['purple','#8e24aa',['purple1','purple2']],
 ['pink','#f06292',['pink1','pink2','pink3']],['white','#ffffff',['white1','white2','white3']],['black','#17171b',['black1','black2']]];
const BAR_BEATS=4, LEAD=0.05;
let VOL=1;try{VOL=+(localStorage.getItem('jjvol')??1)}catch(e){}
const vol=document.getElementById('vol');vol.value=VOL;vol.oninput=()=>{VOL=+vol.value;try{localStorage.setItem('jjvol',VOL)}catch(e){};document.querySelectorAll('video').forEach(v=>{if(!v.paused)v.volume=VOL;});};
const vids={}, box=document.getElementById('vids');
for(const k in CLIPS){const v=document.createElement('video');v.preload=(k==='intro'||k==='music')?'auto':'none';v.src=CLIPS[k].file;v.playsInline=true;box.appendChild(v);vids[k]=v;}
const bar=document.getElementById('bar'), play=document.getElementById('play'), skip=document.getElementById('skip'), endB=document.getElementById('end');
const left={}, btns={}, used=new Set();
let cur=null, pending=null, mode='idle';
COLORS.forEach(([name,col,list])=>{const b=document.createElement('button');b.className='c';b.style.background=col;b.setAttribute('aria-label',name);
  if(name==='white')b.style.borderColor='#cfd6e0';
  left[name]=[...list];b.onclick=()=>choose(name,list,b);btns[name]=b;bar.appendChild(b);});
let ending=false;
endB.onclick=()=>{if(ending)return;ending=true;endB.classList.add('hide');if(mode==='music'&&!pending)queue('ending');};

function start(k, from){const v=vids[k];v.currentTime=from;v.volume=VOL;v.play().catch(()=>{});
  if(cur&&vids[cur]!==v){const o=vids[cur];fadeOut(o);o.classList.remove('on');}
  v.classList.add('on');cur=k;}
function fadeOut(v){const t0=performance.now();(function f(){const p=(performance.now()-t0)/90;v.volume=Math.max(0,1-p)*VOL;if(p<1)requestAnimationFrame(f);else{v.pause();v.volume=VOL;}})();}
function prep(k){const v=vids[k],t=Math.max(0,CLIPS[k].first-LEAD);if(v.readyState<1){v.preload='auto';v.addEventListener('loadedmetadata',()=>{v.currentTime=t;},{once:true});v.load();}else{v.pause();v.currentTime=t;}}
function choose(name,list,b){if(mode!=='music'||pending||!left[name].length)return;
  const i=Math.floor(Math.random()*left[name].length);const k=left[name].splice(i,1)[0];
  queue(k,b);if(!left[name].length){b.classList.add('done');b.disabled=true;}}
function queue(k,b){if(mode!=='music'||pending)return;if(b){b.classList.add('pick');setTimeout(()=>b.classList.remove('pick'),300);}
  const m=CLIPS.music, t=vids.music.currentTime, step=m.beat*BAR_BEATS;
  let at=m.first+Math.ceil((t+0.15-m.first)/step)*step; if(at>m.last)at=m.last;
  pending={k,at};prep(k);}
function tick(){
  if(cur){const v=vids[cur],c=CLIPS[cur],t=v.currentTime;
    if(cur==='music'){
      if(pending&&t>=pending.at-LEAD){const k=pending.k;pending=null;mode=k==='ending'?'ending':'verse';bar.classList.add('hide');start(k,Math.max(0,CLIPS[k].first-LEAD));}
      else if(t>=c.last-LEAD){loopMusic();}
    } else if(cur==='ending'){ if(v.ended||t>=c.last+2.5){v.classList.remove('on');cur=null;mode='idle';play.classList.remove('hide');document.dispatchEvent(new Event('videos:done'));} }
    else if(t>=c.last-LEAD){toMusic();}
  }
  requestAnimationFrame(tick);}
// two copies of the instrumental so the loop point needs no seek
const mus=[vids.music,(()=>{const v=document.createElement('video');v.src=CLIPS.music.file;v.preload='auto';v.playsInline=true;box.appendChild(v);return v;})()];
let mi=0;
function loopMusic(){const a=mus[mi];mi^=1;const b=mus[mi];vids.music=b;b.currentTime=Math.max(0,CLIPS.music.first-LEAD);b.volume=VOL;b.play().catch(()=>{});b.classList.add('on');
  fadeOut(a);a.classList.remove('on');}
function toMusic(){skip.classList.add('hide');start('music',Math.max(0,CLIPS.music.first-LEAD));mode='music';
  if(ending){queue('ending');return;}
  bar.classList.remove('hide');endB.classList.remove('hide');}
// iPads only let a video make sound after a tap: give every video its tap now
function unlock(){box.querySelectorAll('video').forEach(v=>{const p=v.play();if(p)p.catch(()=>{});v.pause();});}
play.onclick=()=>{play.classList.add('hide');unlock();COLORS.forEach(([n,c,l])=>{left[n]=[...l];btns[n].classList.remove('done');btns[n].disabled=false;});
  ending=false;mode='intro';start('intro',Math.max(0,CLIPS.intro.first-0.6));skip.classList.remove('hide');};
skip.onclick=()=>{if(mode==='intro')toMusic();};
requestAnimationFrame(tick);
