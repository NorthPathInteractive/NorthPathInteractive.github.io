'use strict';
const $=id=>document.getElementById(id),a=$('audio'),file=$('file'),seek=$('seek'),play=$('play'),timer=$('timer'),status=$('status');
let key='',url='',deadline=0,ctx=null,gain=null,source=null,tickId=0,lastSave=0;
const fmt=s=>{s=Math.max(0,Math.floor(Number.isFinite(s)?s:0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function getSaved(){try{return Number(localStorage.getItem(key))||0}catch{return 0}}
function save(){if(key&&Number.isFinite(a.currentTime)){try{localStorage.setItem(key,String(a.currentTime))}catch{}}}
function update(){const t=a.currentTime||0;$('elapsed').textContent=fmt(t);if(Number.isFinite(a.duration)){$('duration').textContent=fmt(a.duration);seek.max=a.duration;seek.value=t;}if(Date.now()-lastSave>4000){save();lastSave=Date.now()}}
async function audioGraph(){try{if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ctx=new C();source=ctx.createMediaElementSource(a);gain=ctx.createGain();source.connect(gain);gain.connect(ctx.destination)}if(ctx.state==='suspended')await ctx.resume()}catch{}}
function setGain(v){if(gain&&ctx)gain.gain.setValueAtTime(v,ctx.currentTime);else a.volume=v}
function resetTimer(message){deadline=0;clearInterval(tickId);timer.value='0';setGain(1);if(message)status.textContent=message}
function tick(){if(!deadline)return;const left=(deadline-Date.now())/1000;if(left<=0){a.pause();save();resetTimer('Sleep timer complete. Good night.');return}setGain(Math.min(1,left/15));status.textContent='Sleep timer · '+fmt(Math.ceil(left))+' remaining'}
file.addEventListener('change',()=>{const f=file.files[0];if(!f)return;save();a.pause();resetTimer();if(url)URL.revokeObjectURL(url);key='lantern:tower:'+f.name+':'+f.size;url=URL.createObjectURL(f);a.src=url;a.load();status.textContent='Loading '+f.name+'…';for(const id of ['play','back','forward','seek'])$(id).disabled=true});
a.addEventListener('loadedmetadata',()=>{const saved=getSaved();if(saved>0&&saved<a.duration-1)a.currentTime=saved;for(const id of ['play','back','forward','seek'])$(id).disabled=false;update();status.textContent=saved>0?'Recording ready. Your saved place has been restored.':'Recording ready. Press play.';});
a.addEventListener('error',()=>{status.textContent='This audio could not be opened. Choose a valid MP3.'});
a.addEventListener('timeupdate',update);a.addEventListener('pause',()=>{play.textContent='▶ Play';save()});a.addEventListener('play',()=>{play.textContent='Ⅱ Pause'});a.addEventListener('ended',()=>{resetTimer('Story finished.');try{localStorage.removeItem(key)}catch{}});
play.addEventListener('click',async()=>{if(a.paused){await audioGraph();try{await a.play()}catch{status.textContent='Playback could not start. Try selecting the file again.'}}else a.pause()});
seek.addEventListener('input',()=>{a.currentTime=Number(seek.value);update();save()});$('back').onclick=()=>{a.currentTime=Math.max(0,a.currentTime-15);save()};$('forward').onclick=()=>{a.currentTime=Math.min(a.duration,a.currentTime+30);save()};$('speed').onchange=e=>a.playbackRate=Number(e.target.value);
timer.onchange=()=>{clearInterval(tickId);setGain(1);const n=Number(timer.value);if(!n){resetTimer('Sleep timer off.');return}if(!url){resetTimer('Choose your MP3 before starting a timer.');return}deadline=Date.now()+n*60000;tick();tickId=setInterval(tick,250)};
$('dark').onclick=()=>{$('blackout').hidden=false;$('restore').focus()};$('restore').onclick=()=>{$('blackout').hidden=true;$('dark').focus()};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('blackout').hidden)$('restore').click()});window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{save();tick()});
