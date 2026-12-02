const STEP=60/116/2;

export class Sound {
  constructor() {
    this.volume=.55;
    this.step=0;
    this.enabled=false;
    this.flash=-1000;
  }

  async toggle(enable) {
    this.enabled=enable;
    if(!enable) {
      clearInterval(this.timer);
      if(this.context) {
        this.master.gain.setTargetAtTime(0,this.context.currentTime,.02);
        await this.context.suspend();
      }
      return 'Audio muted';
    }
    try {
      if(!this.context) {
        const Audio=window.AudioContext||window.webkitAudioContext;
        this.context=new Audio();
        this.master=this.context.createGain();
        this.master.gain.value=0;
        this.master.connect(this.context.destination);
        const unlock=this.context.createBufferSource();
        unlock.buffer=this.context.createBuffer(1,1,this.context.sampleRate);
        unlock.connect(this.master);
        unlock.start();
      }
      await this.context.resume();
      if(!this.enabled||this.context.state!=='running') return 'Audio interrupted · tap Enable audio';
      this.setVolume(this.volume);
      this.next=this.context.currentTime+.035;
      clearInterval(this.timer);
      this.timer=setInterval(()=>this.schedule(),35);
      this.schedule();
      return this.status();
    } catch {
      return 'Audio unavailable · tap Enable audio to retry';
    }
  }

  status() {
    return !this.enabled?'Audio muted':this.context?.state==='running'?'Stereo audio active':'Audio interrupted · tap Enable audio';
  }

  setVolume(volume) {
    this.volume=volume;
    if(this.master&&this.enabled) this.master.gain.setTargetAtTime(volume*.56,this.context.currentTime,.035);
  }

  tone(f,d,v,type='sine',pan=0,ratio=1,time=this.context?.currentTime) {
    const c=this.context;
    if(!this.enabled||c?.state!=='running') return;
    const o=c.createOscillator(),g=c.createGain();
    o.type=type;
    o.frequency.setValueAtTime(f,time);
    o.frequency.exponentialRampToValueAtTime(Math.max(22,f*ratio),time+d);
    g.gain.setValueAtTime(.0001,time);
    g.gain.exponentialRampToValueAtTime(v,time+.012);
    g.gain.exponentialRampToValueAtTime(.0001,time+d);
    o.connect(g);
    if(c.createStereoPanner) {
      const p=c.createStereoPanner();
      p.pan.value=pan;
      g.connect(p);
      p.connect(this.master);
      o.onended=()=>{g.disconnect();p.disconnect();};
    } else {
      g.connect(this.master);
      o.onended=()=>g.disconnect();
    }
    o.start(time);
    o.stop(time+d+.01);
  }

  schedule() {
    const c=this.context;
    if(!this.scene||c.state!=='running') return;
    if(this.next<c.currentTime) this.next=c.currentTime+.015;
    while(this.next<c.currentTime+.12) {
      const {root,battle,paused}=this.scene, i=this.step++, t=this.next;
      if(i%2===0) this.flash=performance.now()+(t-c.currentTime)*1000;
      if(!paused) {
        if(i%2===0) this.tone(112,.20,battle?.36:.23,'sine',0,.36,t);
        this.tone(root*(i%8===7?1.5:1),.24,.26,'triangle',0,.96,t);
        const ratio=[2,3,2.378,4,3,4.756,2.378,3][i%8];
        this.tone(root*ratio,.42,battle?.11:.075,'sine',Math.sin(i*1.8)*.8,.998,t+.035);
        if(i%8===0) for(const [r,p] of [[2,-.74],[2.378,.64],[3,.1]]) this.tone(root*r,1.9,.055,'sine',p,1.008,t);
        if(battle) this.tone(root*(i%2?6:4),.09,.035,'square',i%2?.7:-.7,1.07,t+.12);
      }
      this.next+=STEP;
    }
  }

  beat(now) {
    const phase=((now-this.flash)%(STEP*2000)+STEP*2000)%(STEP*2000);
    return Math.exp(-Math.min(phase,STEP*2000-phase)/110);
  }

  fx(kind,pan=0) {
    const t=this.context?.currentTime;
    if(t===undefined) return;
    const cues={
      step:[83,.07,.13,'triangle',.65],door:[146,.38,.13,'sine',1.6],
      warn:[170,.44,.17,'triangle',1.42],hit:[91,.28,.32,'triangle',.32],
      strike:[245,.16,.19,'triangle',.3],evade:[441,.3,.13,'sine',1.4],
      pulse:[108,.65,.22,'triangle',3.4],secret:[297,.7,.14,'sine',1.01],
    };
    const [f,d,v,type,ratio]=cues[kind];
    this.tone(f,d,v,type,pan,ratio);
    if(kind==='pulse'||kind==='secret') {
      this.tone(f*1.5,.49,.12,'sine',-.79,1.5,t+.07);
      this.tone(f*2,.60,.13,'sine',.79,1.3,t+.16);
    }
  }

  ambient(type,pan) {
    this.tone(type==='rune'?301:216,.75,.085,'sine',pan,.97);
  }

  stereo() {
    const t=this.context.currentTime;
    this.tone(425,.35,.26,'sine',-1,1,t+.025);
    this.tone(640,.35,.26,'sine',1,1,t+.56);
  }
}
