import {blocked,directions,foes,height,rooms,width} from './content.js';

export class Dungeon {
  constructor(sound, notify, signal) {
    Object.assign(this,{sound,notify,signal});
    this.reset();
  }

  reset() {
    Object.assign(this,{
      room:0,x:7,y:6,hp:5,energy:3,coil:false,relic:false,secret:false,finished:false,
      battle:null,mode:'play',known:new Set([0]),lastStep:0,lastPulse:-2000,hit:-1000,facing:'right',
      enemies:rooms.flatMap((r,i)=>r.enemies.map(([x,y,type])=>({id:i,room:i,x,y,type,hp:foes[type].hp}))),
    });
    this.say('Find the copper coil. Bring it to the Glass Ossuary.');
  }

  say(message) { this.notify(message); }

  setMode(mode,now) {
    if(this.mode==='play' && mode!=='play') this.pausedAt=now;
    if(this.mode!=='play' && mode==='play' && this.battle) this.battle.until+=now-this.pausedAt;
    this.mode=mode;
  }

  walk(key,now) {
    this.facing=key;
    const [dx,dy]=directions[key];
    if(this.battle) {
      if(dx) {
        this.battle.lane=Math.max(0,Math.min(2,this.battle.lane+dx));
        this.sound.fx('step',dx*.65);
      }
      return;
    }
    const x=this.x+dx,y=this.y+dy, room=rooms[this.room];
    const exit=room.exits.find(([a,b,,,,hidden])=>a===x && b===y && (!hidden || this.secret));
    if(exit) {
      [, ,this.room,this.x,this.y]=exit;
      this.known.add(this.room);
      this.sound.fx('door',dx*.65);
      this.say(this.room===1?'A seam in the north wall hums. Try Pulse nearby.':this.room===2?'Reach the altar with the copper coil.':rooms[this.room].name);
      return;
    }
    if(x<1||x>=width-1||y<1||y>=height-1||room.objects.some(([a,b,type])=>a===x&&b===y&&blocked.has(type))) return;
    const enemy=this.enemies.find(e=>e.room===this.room&&e.x===x&&e.y===y);
    if(enemy) {
      this.battle={enemy,lane:1,round:0};
      this.windup(now);
      this.signal('danger',25);
      return;
    }
    this.x=x; this.y=y; this.lastStep=now;
    this.sound.fx('step',dx*.55);
  }

  windup(now) {
    const b=this.battle;
    b.phase='warn';
    b.duration=foes[b.enemy.type].windup;
    b.until=now+b.duration;
    const lane=(1+b.round*2)%3;
    b.pattern=b.enemy.type==='warden'&&b.round%2 ? [lane,(lane+1)%3] : [lane];
    this.say('Attack incoming. Move left or right to a clear lane.');
    this.sound.fx('warn',(lane-1)*.75);
  }

  update(now) {
    const b=this.battle;
    if(!b || this.mode!=='play' || now<b.until) return;
    if(b.phase==='open') {
      b.round++;
      this.windup(now);
      return;
    }
    if(b.pattern.includes(b.lane)) {
      this.hp--;
      this.hit=now;
      this.signal('hit',45);
      this.sound.fx('hit');
      if(!this.hp) {
        this.battle=null;
        this.say('Signal lost. Open Pause to restart.');
        return;
      }
      this.say('Hit. Counter now with A or B.');
    } else {
      this.energy=Math.min(3,this.energy+1);
      this.sound.fx('evade',(b.lane-1)*.6);
      this.say('Evaded. Counter with A or spend one charge with B.');
    }
    Object.assign(b,{phase:'open',duration:2100,until:now+2100,struck:false});
  }

  act(key,now) {
    if(this.mode!=='play'||!this.hp||this.finished) return;
    if(key in directions) { this.walk(key,now); return; }
    const pulse=key==='pulse', b=this.battle;
    if(b) {
      if(b.phase!=='open'||b.struck) return;
      if(pulse&&!this.energy) { this.say('Evade an attack to restore Pulse charge.'); return; }
      b.struck=true;
      const onBeat=this.sound.beat(now)>.65;
      b.enemy.hp-=pulse?3:onBeat?2:1;
      this.hit=now;
      if(pulse) { this.energy--; this.pulse(now); }
      else { this.sound.fx('strike'); this.signal('danger',25); }
      if(b.enemy.hp<=0) {
        this.enemies=this.enemies.filter(e=>e!==b.enemy);
        this.battle=null;
        this.energy=Math.min(3,this.energy+1);
        this.sound.fx('evade');
        this.say('Signal dispersed. Continue your descent.');
      } else this.say(pulse?'Pulse counter ×3':onBeat?'Beat strike ×2':'Counter landed');
      return;
    }
    if(pulse) {
      if(now-this.lastPulse<650) return;
      this.pulse(now);
      if(this.room===1 && !this.secret && Math.abs(this.x-8)+this.y<=4) {
        this.secret=true;
        this.signal('secret');
        this.say('The north wall opens. A hidden chamber answers.');
        this.sound.fx('secret');
      } else this.say('Pulse scans the room. Listen for resonant stone.');
      return;
    }
    const item=rooms[this.room].objects.find(([x,y,type])=>Math.abs(x-this.x)+Math.abs(y-this.y)<=1&&['chest','altar','relic','rune'].includes(type));
    if(!item) { this.say('A interacts with objects beside you.'); return; }
    const type=item[2];
    if(type==='chest'&&!this.coil) {
      this.coil=true;
      this.hp=5;
      this.sound.fx('secret');
      this.signal('secret');
      this.say('Copper coil acquired. Vitality restored.');
    } else if(type==='relic'&&!this.relic) {
      this.relic=true;
      this.hp=5;
      this.energy=3;
      this.sound.fx('secret');
      this.signal('secret');
      this.say('Quiet Vein relic recovered. Vitality and Pulse restored.');
    } else if(type==='altar') {
      if(!this.coil) this.say('The altar needs a copper coil from The Hollow.');
      else if(this.enemies.some(e=>e.type==='warden')) this.say('The Warden still jams the altar.');
      else {
        this.finished=true;
        this.sound.fx('secret');
        this.signal('secret');
        this.say('Frequency restored. Open Pause to begin another descent.');
      }
    } else if(type==='rune') this.say('The seam responds to B Pulse.');
    else this.say('Already recovered.');
  }

  pulse(now) {
    this.lastPulse=now;
    this.signal('pulse',18);
    this.sound.fx('pulse');
  }
}
