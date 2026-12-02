import {Dungeon} from './game.js';
import {Sound} from './audio.js';
import {Display} from './render.js';
import {directions,rooms} from './content.js';

const $=id=>document.getElementById(id);
const sound=new Sound(), display=new Display($('screen')), chassis=$('chassis');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let signalUntil=0,booted=false,active=false,lastAmbient=0;
const dungeon=new Dungeon(sound,message=>{$('log').textContent=message;},(kind,vibration)=>{
  chassis.dataset.signal=kind==='hit'?'danger':kind;
  signalUntil=performance.now()+900;
  if(vibration) navigator.vibrate?.(vibration);
  if(kind==='hit'&&dungeon.battle?.enemy.type==='warden'&&$('effects').checked&&!reduced.matches) {
    $('glass').classList.remove('distort');
    requestAnimationFrame(()=>$('glass').classList.add('distort'));
  }
});
$('log').textContent='Standby · Power on to descend';

function audioLabel(status=sound.status()) {
  $('audioState').textContent=status;
  $('sound').textContent=sound.enabled&&sound.context?.state==='running'?'Mute audio':'Enable audio';
}

function boot(withAudio) {
  if(booted) return;
  booted=true;
  if(withAudio) sound.toggle(true).then(audioLabel);
  chassis.classList.add('online');
  $('boot').classList.add('booting');
  setTimeout(()=>{
    $('boot').hidden=true;
    active=true;
    dungeon.reset();
  },reduced.matches?0:700);
}
$('start').onclick=()=>boot(true);
$('silent').onclick=()=>boot(false);
$('sound').onclick=()=>sound.toggle(!(sound.enabled&&sound.context?.state==='running')).then(audioLabel);
$('stereo').onclick=async()=>{
  if(!sound.enabled||sound.context?.state!=='running') await sound.toggle(true);
  if(sound.context?.state==='running') {
    sound.stereo();
    audioLabel('Stereo test · left, then right');
  } else audioLabel();
};
$('volume').oninput=e=>sound.setVolume(+e.target.value/100);

function setMode(mode) {
  dungeon.setMode(mode,performance.now());
  $('menu').hidden=mode!=='pause';
  $('map').hidden=mode!=='map';
  if(mode==='pause') {
    $('inventory').textContent='Copper coil '+(dungeon.coil?'✓':'—')+'  ·  Quiet Vein relic '+(dungeon.relic?'✓':'—');
    audioLabel();
  }
  if(mode==='map') {
    $('rooms').replaceChildren(...rooms.flatMap((r,i)=>{
      if(i===3&&!dungeon.secret) return [];
      const box=document.createElement('span');
      box.textContent=dungeon.known.has(i)?r.name:i===3?'Hidden branch':'Unexplored';
      box.dataset.room=i;
      if(i===dungeon.room) box.className='here';
      return [box];
    }));
  }
}
$('resume').onclick=$('closemap').onclick=()=>setMode('play');
$('reset').onclick=()=>{dungeon.reset();setMode('play');};
function press(key) {
  if(!active) return;
  if(key==='pause'||key==='map') setMode(dungeon.mode===key?'play':key);
  else dungeon.act(key,performance.now());
}

const held=new Map();
function stopHold(button) {
  clearInterval(held.get(button));
  held.delete(button);
  button.classList.remove('pressed');
}
const buttons=[...document.querySelectorAll('[data-key]')];
for(const button of buttons) {
  const key=button.dataset.key;
  button.onpointerdown=e=>{
    if(!(key in directions)||e.button!==0) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    stopHold(button);
    button.classList.add('pressed');
    press(key);
    held.set(button,setInterval(()=>press(key),175));
  };
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=()=>stopHold(button);
  button.onclick=e=>{if(!(key in directions)||e.detail===0) press(key);};
}
const keys={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',KeyZ:'strike',Space:'strike',KeyX:'pulse',KeyM:'map',Escape:'pause'};
document.addEventListener('keydown',e=>{
  const key=keys[e.code];
  if(!active||!key||e.target.matches('input,button,a')&&['Space','Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)) return;
  e.preventDefault();
  buttons.find(b=>b.dataset.key===key)?.classList.add('pressed');
  if(!e.repeat||key in directions) press(key);
});
document.addEventListener('keyup',e=>buttons.find(b=>b.dataset.key===keys[e.code])?.classList.remove('pressed'));
window.addEventListener('blur',()=>buttons.forEach(stopHold));
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&active&&dungeon.mode==='play') setMode('pause');
});
const screen=$('screen');
let swipe;
screen.onpointerdown=e=>{
  if(e.pointerType==='mouse'||dungeon.battle) return;
  swipe={id:e.pointerId,x:e.clientX,y:e.clientY};
  screen.setPointerCapture(e.pointerId);
};
screen.onpointermove=e=>{
  if(swipe?.id!==e.pointerId||dungeon.battle) return;
  const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
  if(Math.max(Math.abs(dx),Math.abs(dy))<22) return;
  press(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');
  swipe={id:e.pointerId,x:e.clientX,y:e.clientY};
};
screen.onpointerup=screen.onpointercancel=screen.onlostpointercapture=()=>{swipe=null;};
screen.addEventListener('dblclick',e=>e.preventDefault());

function frame(t) {
  dungeon.update(t);
  const room=rooms[dungeon.room], beat=sound.beat(t);
  sound.scene={root:room.root,battle:!!dungeon.battle,paused:!active||dungeon.mode!=='play'};
  if(active && dungeon.mode==='play' && !dungeon.battle && t-lastAmbient>2600) {
    lastAmbient=t;
    const object=room.objects.find(([x,y,type])=>['lamp','rune','crystal'].includes(type)&&Math.abs(x-dungeon.x)+Math.abs(y-dungeon.y)<7);
    if(object) sound.ambient(object[2],Math.max(-.95,Math.min(.95,(object[0]-dungeon.x)/5)));
  }
  if(t>=signalUntil) chassis.dataset.signal=dungeon.battle?'danger':'idle';
  chassis.style.setProperty('--level',String(.62+beat*.30));
  display.draw(dungeon,t,reduced.matches?0:beat);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
