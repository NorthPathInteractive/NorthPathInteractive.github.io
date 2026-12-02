import {height,rooms,tile,width} from './content.js';

const sprites={
  player:[
    '....kkkk....','...kssssk...','...ksllsk...','...kssssk...','..krrrrrrk..',
    '..krrvvrrk..','..krvvvvrkg.','..krvvvvrkyg','...krrrrk.g.','...kRkkRk...',
    '..kkk..kkk..',
  ],
  moth:[
    'pp........pp','pvp......pvp','pvvpk..kpvvp','.pvpkkkkpvp.','..ppyypppp..',
    '.pvpyypypvp.','pvp.pppp.pvp','pp...pp...pp','.....pp.....',
  ],
  warden:[
    '.....p......','....pvp.....','...pvvvp....','..pvvsvvp...','.pvvsssvvp..',
    'pvvkkvkkvvp.','pvvykvyvvvp.','.pvvvsvvvp..','..pvslsvp...','...pvvvp....',
    '....pvp.....','.....p......',
  ],
};
const ink={k:'#111821',s:'#c6a58b',l:'#fff2cc',r:'#a04767',R:'#622f51',v:'#6b3b65',g:'#e5a65c',y:'#ffe17b',p:'#8a559a'};
const W=width*tile,H=252;
const fixed=(a,b)=>((a*619+b*193+a*b*91)>>>0)%607/607;

export class Display {
  constructor(canvas) { this.g=canvas.getContext('2d'); }
  rect(x,y,w,h,c) { this.g.fillStyle=c; this.g.fillRect(Math.round(x),Math.round(y),w,h); }
  text(text,x,y,c='#e1eddf',size=11,align='left') {
    const g=this.g;
    g.fillStyle=c; g.font='bold '+size+'px monospace'; g.textAlign=align; g.fillText(text,x,y);
  }
  sprite(name,x,y,scale=1,flip=false) {
    sprites[name].forEach((row,b)=>{
      [...row].forEach((p,a)=>{
        if(ink[p]) this.rect(x+(flip?row.length-1-a:a)*scale,y+b*scale,scale,scale,ink[p]);
      });
    });
  }
  glow(x,y,r,inner,outer) {
    const g=this.g, gradient=g.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,inner);gradient.addColorStop(1,outer);
    g.fillStyle=gradient;g.fillRect(x-r,y-r,r*2,r*2);
  }
  room(d,t,beat) {
    const r=rooms[d.room], [base,alt,stone,rim,light]=r.colors;
    this.rect(0,0,W,H,'#10181a');
    for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
      const px=x*tile,py=y*tile,v=fixed(x,y),wall=x===0||y===0||x===width-1||y===height-1;
      const exit=r.exits.some(([a,b,,,,secret])=>a===x&&b===y&&(!secret||d.secret));
      this.rect(px+1,py+1,20,20,exit?'#090c14':wall?stone:v>.62?alt:base);
      if(wall&&!exit) {
        this.rect(px+1,py+1,20,2,rim);this.rect(px+2,py+16,18,3,'#0003');
        this.rect(px+2+v*9,py+7,7,1,'#fff2');
      } else if(!wall) {
        this.rect(px+2,py+2,16,1,'#fff1');
        this.rect(px+6+v*6,py+8+v*6,Math.floor(v*5)+1,1,rim+'44');
        if(v>.79) this.rect(px+2,py+16,6,2,light+'45');
      }
      if(exit) {
        this.rect(px+3,py+3,2,15,light);this.rect(px+16,py+3,2,15,light);
      }
    }
    for(const [x,y,type] of r.objects) this.object(type,x*tile,y*tile,d,t,light);
    for(const e of d.enemies.filter(e=>e.room===d.room)) {
      const a=e.x*tile,b=e.y*tile;
      this.rect(a+4,b+15,13,4,'#080b1477');
      this.sprite(e.type,a+5,b+4+Math.sin(t/200+e.id)*2);
    }
    const px=d.x*tile+10,py=d.y*tile+10;
    const g=this.g;
    g.save();
    g.beginPath();g.rect(0,0,W,231);g.clip();
    this.glow(px,py,210,'#0000','#03060cce');
    g.globalCompositeOperation='screen';
    this.glow(px+5,py,43+beat*8+Math.sin(t/260)*2,'#b9813c65','#0000');
    g.globalCompositeOperation='source-over';
    for(let i=0;i<35;i++) {
      const x=(fixed(i,12)*W+t*(1+i%3)/150)%W,y=(fixed(i,52)*230+t/180)%230;
      this.rect(x,y,i%6===0?2:1,1,light+(i%3===0?'99':'50'));
    }
    g.restore();
    const bob=t-d.lastStep<160?Math.round(Math.sin((t-d.lastStep)/160*Math.PI)*2):0;
    this.rect(px-6,py+5,13,4,'#070b0f99');
    this.sprite('player',px-6,py-7-bob,1,d.facing==='left');
    if(t-d.lastPulse<610) this.ring(px,py,t-d.lastPulse,light);
  }

  object(type,x,y,d,t,light) {
    const R=(a,b,w,h,c)=>this.rect(x+a,y+b,w,h,c);
    const lamp=()=>{this.glow(x+10,y+9,26,light+'43','#0000');R(8,5,4,8,light);R(9,6,2,3,'#ffe8b0');R(6,13,8,3,'#342f32');};
    switch(type) {
      case 'pillar':
        R(4,4,13,15,'#142025');R(7,3,8,14,'#506260');R(8,4,2,12,'#74897d');R(4,2,13,3,'#90a196');R(4,16,13,2,'#70867c');break;
      case 'chest':
        R(3,7,15,12,'#211823');R(4,d.coil?4:7,13,4,'#a46d4a');R(4,12,13,5,'#724d3f');R(6,8,2,8,'#c99659');R(13,8,2,8,'#c99659');R(9,10,3,3,'#ffe392');break;
      case 'cap':
        R(8,10,4,8,'#999174');R(3,8,14,5,'#a4a55c');R(5,6,10,2,'#c3c975');R(6,8,2,2,'#eee6a7');R(12,9,2,1,'#eee6a7');break;
      case 'crystal':
        R(6,10,10,8,'#3b324e');R(8,5,6,10,light);R(9,2,4,5,light);R(9,4,2,9,'#f6ccf6');R(14,10,2,5,'#8465a5');break;
      case 'rune':
        this.glow(x+10,y+10,15+Math.sin(t/260)*3,light+'5d','#0000');
        R(9,5,3,2,light);R(7,7,2,6,light);R(12,7,2,6,light);R(9,13,3,2,light);break;
      case 'altar':
        R(4,13,13,6,'#60566e');R(2,10,17,4,'#9684a4');lamp();break;
      case 'relic':
        R(5,15,11,4,'#8c6157');if(!d.relic)lamp();break;
      case 'lamp': lamp();break;
    }
  }

  ring(x,y,age,color) {
    const g=this.g;
    g.save();g.globalAlpha=Math.max(0,1-age/610)*.8;g.strokeStyle=color;g.lineWidth=2;
    g.beginPath();g.arc(x,y,6+age*.18,0,Math.PI*2);g.stroke();g.restore();
  }

  combat(d,t,beat) {
    const b=d.battle, elder=b.enemy.type==='warden', hot=b.phase==='warn';
    this.rect(0,0,W,H,elder?'#20192d':'#151e24');
    const g=this.g, light=elder?'#c18ee1':'#9be1c4';
    this.glow(168,80,110,elder?'#794980a3':'#276e63a3','#0000');
    for(let i=0;i<8;i++) {
      g.strokeStyle=light+'2b';g.beginPath();g.ellipse(168,77,27+i*11+beat*3,21+i*7,0,0,Math.PI*2);g.stroke();
    }
    const scale=elder?6:5;
    this.sprite(b.enemy.type,168-6*scale,83-6*scale+Math.sin(t/220)*4,scale);
    this.text(elder?'GLASS WARDEN':'VELVET MOTH',168,19,light,12,'center');
    for(let i=0;i<b.enemy.hp;i++) this.rect(168-b.enemy.hp*5+i*10,126,7,4,light);
    for(let i=0;i<3;i++) {
      const x=12+i*106, danger=hot&&b.pattern.includes(i);
      this.rect(x,148,100,58,danger?'#6a3849':'#26343d');
      this.rect(x,148,100,2,danger?'#ffa28b':'#718e93');
      this.text(danger?'DANGER':'CLEAR',x+50,163,danger?'#ffc1a5':'#a3bcb8',10,'center');
      if(b.lane===i) this.sprite('player',x+37,171,2);
    }
    this.rect(12,211,312,3,'#394348');
    this.rect(12,211,312*Math.max(0,Math.min(1,(b.until-t)/b.duration)),3,hot?'#e99a92':light);
    this.text(hot?'DODGE  ←  →':b.struck?'COUNTER LANDED':'COUNTER  A / B',168,227,hot?'#ffc5ac':light,12,'center');
    if(t-d.lastPulse<610) this.ring(168,83,t-d.lastPulse,light);
  }

  draw(d,t,beat) {
    if(d.battle) this.combat(d,d.mode==='play'?t:d.pausedAt,beat);
    else this.room(d,t,beat);
    this.rect(0,232,W,20,'#0d171b');
    this.text('♥'.repeat(d.hp)+'♡'.repeat(5-d.hp),8,246,'#f0a7ac',12);
    this.text(rooms[d.room].name.toUpperCase(),168,246,'#c1d8cd',11,'center');
    this.text('B '+ '●'.repeat(d.energy)+'○'.repeat(3-d.energy),328,246,'#9fdfcb',11,'right');
    if(!d.hp||d.finished) {
      this.rect(22,86,292,55,'#152126');
      this.text(d.finished?'FREQUENCY RESTORED':'SIGNAL LOST',168,111,'#bbf5db',18,'center');
      this.text('Pause  /  Restart',168,128,'#cbdbd3',11,'center');
    }
  }
}
