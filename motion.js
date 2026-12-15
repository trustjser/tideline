// Opt-in only. Work in screen coordinates, with the top edge facing away
// from the angler. Acceleration is measured in m/s², angular rate in °/s.
const { abs, min, max, cos, sin, hypot, exp, atan2, PI } = Math;
const clamp = (x,lo,hi) => min(hi,max(lo,x));
const finite = Number.isFinite;
const vector = a => finite(a?.x) && finite(a?.y) && finite(a?.z);
const noop = () => {};

export class RodMotion {
  static supported(){
    return typeof window !== 'undefined' &&
      (window.isSecureContext !== false || window.location?.protocol === 'file:') &&
      !!(window.DeviceMotionEvent || 'ondevicemotion' in window);
  }
  constructor(onGesture=noop,onStatus=noop){
    this.gesture=onGesture;
    this.notify=onStatus;
    this.status='off';
    this.enabled=false;
    this.sample=e=>this.read(e);
    this.visibility=()=>this.reset();
    this.reset();
  }
  reset(){
    this.stop();
    this.last=null;
    this.readyAt=Infinity;
    this.lockUntil=0;
    this.pulse=null;
    this.gravity=null;
    this.polarity=1;
    this.hasLinear=false;
    this.quiet=0;
  }
  stop(){
    clearTimeout(this.stopTimer);
    if(this.swing){
      this.swing=false;
      this.gesture('stop',0);
    }
  }
  settle(status){
    clearTimeout(this.timeout);
    this.enabled=status==='active';
    if(!this.enabled){
      if(this.listening){
        window.removeEventListener('devicemotion',this.sample);
        document.removeEventListener('visibilitychange',this.visibility);
        this.listening=false;
      }
      this.reset();
    }
    this.resolve?.(this.enabled);
    this.resolve=this.pending=null;
    if(this.status!==status){
      this.status=status;
      this.notify(status);
    }
  }
  // Call directly in a click handler. Safari needs transient user activation.
  async enable(){
    if(this.enabled)return true;
    if(this.pending)return this.pending;
    if(!RodMotion.supported()){this.settle('unavailable');return false}
    const pending=this.pending=new Promise(resolve=>this.resolve=resolve);
    this.status='pending';this.notify('pending');
    const listen=permission=>{
      if(this.pending!==pending)return; // Cancelled while permission UI was open.
      if(permission!=='granted'){this.settle('denied');return}
      try{
        this.listening=true;
        window.addEventListener('devicemotion',this.sample,{passive:true});
        document.addEventListener('visibilitychange',this.visibility);
        this.timeout=setTimeout(()=>this.settle('unavailable'),3200);
      }catch{this.settle('unavailable')}
    };
    const failed=error=>{
      if(this.pending===pending)this.settle(error?.name==='NotAllowedError'||error?.name==='SecurityError'?'denied':'unavailable');
    };
    try{
      const source=window.DeviceMotionEvent;
      if(typeof source?.requestPermission==='function'){
        Promise.resolve(source.requestPermission()).then(listen,failed);
      }else listen('granted');
    }catch(error){failed(error)}
    return pending;
  }
  disable(){this.settle('off')}
  read(e){
    if(!this.listening||document.hidden)return;
    const raw=vector(e.accelerationIncludingGravity)?e.accelerationIncludingGravity:null;
    const a=vector(e.acceleration)?e.acceleration:null;
    if(!raw&&!a)return;
    const energy=a?hypot(a.x,a.y,a.z):0;
    const g=raw?hypot(raw.x,raw.y,raw.z):0;
    // Some browsers expose the interface on machines with no physical sensor.
    if(!this.enabled && raw && g<2 && energy<.01)return;
    const degrees=window.screen?.orientation?.angle??window.orientation??0;
    const time=finite(e.timeStamp)?e.timeStamp:performance.now();
    if(this.angle!==degrees || (this.last!==null && (time-this.last>350||time<this.last))){
      this.reset();
      this.angle=degrees;
    }
    const first=this.last===null;
    const elapsed=!first&&time>this.last?time-this.last:(e.interval||16.67);
    const dt=clamp(elapsed,4,70)*.001;
    this.last=time;
    const rad=degrees*PI/180,c=cos(rad),s=sin(rad);
    // In landscape the long and short axes exchange roles. The gyro reports
    // rotations around the natural X and Y axes in alpha and beta.
    const top=v=>s*v.x+c*v.y, right=v=>c*v.x-s*v.y;
    const rate=e.rotationRate;
    let pitch=-(c*(rate?.alpha||0)-s*(rate?.beta||0));
    if(!finite(pitch)||abs(rate?.gamma||0)>abs(pitch)*1.4)pitch=0;
    if(energy>.016)this.hasLinear=true;
    if(first){
      this.readyAt=time+180;
      if(raw){
        // Older sensors can use the opposite polarity. Infer it from the
        // up vector at rest, without asking the player to calibrate.
        const up=top(raw)+raw.z-(a?top(a)+a.z:0);
        this.polarity=up < -3 ? -1 : 1;
      }
    }
    const direction=this.polarity;
    let t=0,z=0,side=0;
    if(raw){
      const gy=top(raw)*direction,gz=raw.z*direction,gx=right(raw)*direction;
      if(!this.gravity)this.gravity={y:gy,z:gz,x:gx};
      const base=this.gravity;
      t=gy-base.y;z=gz-base.z;side=gx-base.x;
      // Low-pass baseline for devices that provide only the raw accelerometer.
      const k=1-exp(-dt/(this.hasLinear ? .085 : .25));
      base.y+=k*(t-(a?top(a)*direction:0));
      base.z+=k*(z-(a?a.z*direction:0));
      base.x+=k*(side-(a?right(a)*direction:0));
    }
    if(a&&(this.hasLinear||!raw)){
      t=direction*top(a);z=direction*a.z;side=direction*right(a);
    }
    if(first)return;
    if(!this.enabled){
      this.settle('active');
      if(!this.enabled)return;
    }
    if(time<this.readyAt)return;
    // Project a push onto the horizontal plane. A face-up phone moves mainly
    // along its top axis. A more upright phone moves mostly through its back.
    const angle=this.gravity?clamp(atan2(this.gravity.y,this.gravity.z),.24,1.34):.56;
    let force=t*cos(angle)-z*sin(angle);
    const turn=clamp(pitch,-340,340)*.021;
    // Wrist motion assists a small push. Avoid interpreting changes of gravity
    // during rotation as translation on accelerometer-only devices.
    if(!this.hasLinear && abs(turn)>1.75 && force*turn<0)force=0;
    if(abs(side)>max(2.5,abs(force)*1.24))force=0;
    let drive=force+(force*turn>=0||abs(force)<1.15?turn:0);
    if(abs(side)>max(3.6,abs(drive)*1.7))drive=0;
    this.detect(time,dt,drive);
  }
  detect(time,dt,drive){
    const magnitude=abs(drive);
    if(this.lockUntil){
      // The opposite acceleration that brakes a cast is not a hook-set.
      this.quiet=magnitude<1.38?this.quiet+dt:0;
      if(this.quiet>=.065)this.stop();
      if(time>=this.lockUntil&&this.quiet>=.065)this.lockUntil=0;
      return;
    }
    if(!this.pulse){
      if(magnitude<2.16)return;
      this.pulse={start:time,dir:Math.sign(drive),samples:0,peak:0,impulse:0};
    }
    const p=this.pulse,age=time-p.start,signed=p.dir*drive;
    if(signed>1.4){
      p.samples++;p.peak=max(p.peak,signed);
      p.impulse+=min(16,signed)*dt;
    }
    // Collect the leading edge to estimate distance. A single tap or spike
    // should never make a cast, even when its peak acceleration is high.
    if(age<78 && signed>p.peak*.72)return;
    this.pulse=null;
    if(p.samples<2||p.impulse<.142||p.peak<2.72)return;
    const strength=clamp((p.peak-2.32)/7.8,.06,1);
    this.swing=true;
    this.lockUntil=time+290;
    this.quiet=0;
    this.stopTimer=setTimeout(()=>this.stop(),460);
    this.gesture(p.dir>0?'cast':'pull',strength);
  }
}
