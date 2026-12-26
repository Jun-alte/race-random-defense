// 밝은 심지 → 색이 있는 불꽃 → 퍼지는 파편과 연기. 모든 시각 효과는 전투 시계에만 종속한다.
const CINDER = [1,0.41,0.055];
const ASH = [0.11,0.10,0.15];
const SPUME = [0.17,1,0.56];
const IMPACT_LIMIT = 320;

export class ImpactFx {
  constructor() {
    this.pending = [];
    this.recent = new Map();
    this.serial = 0;
    this.strength = 0;
  }

  // 같은 장소로 한꺼번에 떨어진 화살은 하나의 더 큰 섬광으로 합친다.
  push(clock,x,y,z,color,size,mode='hit') {
    const key = (Math.round(x*0.8)+160)*512 + (Math.round(z*0.8)+64)*4 +
      (mode==='heal'?3:mode==='blast'?2:mode==='cast'?1:0);
    const last=this.recent.get(key);
    if(last && clock-last.at<0.105){
      last.size=Math.min(Math.max(size,last.base)*1.66,Math.max(size,last.size)*1.1);
      last.base=Math.max(last.base,size);
      return;
    }
    if(this.pending.length>=IMPACT_LIMIT) return;
    const life=mode==='blast'?0.76:mode==='heal'?0.82:mode==='cast'?0.52:0.35;
    const e={key,at:clock,x,y,z,color,base:size,size,mode,life,seed:++this.serial*2.4};
    this.pending.push(e);
    this.recent.set(key,e);
  }

  draw(scene) {
    const {renderer:r,clock,detail,fxMode}=scene;
    let kept=0,energy=0;
    for(const e of this.pending) {
      const {key,at,x,y,z,color,size:s,mode,seed,life}=e;
      const t=(clock-at)/life;
      if(t>=1){
        if(this.recent.get(key)===e) this.recent.delete(key);
        continue;
      }
      this.pending[kept++]=e;
      if(t<0 || !scene.fxVisible(x,z)) continue;
      const fade=1-t, wave=Math.sqrt(t), blast=mode==='blast', heal=mode==='heal';
      const weight=fxMode===0?0.29:fxMode===1?0.65:1;
      if(heal){
        const halo=Math.sin(Math.PI*wave);
        r.mark('ring',x,z,s*(0.24+wave),s*(0.24+wave),...SPUME,0.7*halo*weight);
        for(let i=0;i<2+detail*3;i++){
          const a=seed+i*2.4+0.57*t, d=s*(0.19+0.23*((i*3)%7)/7);
          const h=y+t*(2.6+i%3), w=0.22+0.36*halo;
          r.flare?.(x+d*Math.cos(a),h,z+d*Math.sin(a),w,w*1.67,0,SPUME,1.16*halo*weight);
        }
        continue;
      }
      const bright=fade*fade*weight;
      const rr=s*(0.72+wave*0.58);
      const cast=mode==='cast';
      if(blast && detail && t>0.17) {
        for(let j=0;j<3;j++) {
          const a=seed+2.09*j,d=(0.3+t*0.55)*s;
          r.flare?.(x+Math.cos(a)*d,y+3.3*t,z+Math.sin(a)*d,rr*0.75,rr*0.66,a,ASH,0.29*Math.sin((t-0.17)*3.78)*weight,3);
        }
      }
      r.flare?.(x,y,z,rr*1.65,rr,Math.sin(seed)*0.45,color,bright*(blast?1.5:1.14));
      if(detail || blast){
        const ring=s*(0.23+(blast?1.96:1.45)*wave);
        r.flare?.(x,y,z,ring,ring*(cast?0.96:0.60),0,color,0.78*bright,1);
      }
      if(cast || blast){
        const ring=s*(0.8+2.9*wave);
        r.mark('glow',x,z,ring,ring,...color,0.31*bright);
        if(detail) r.flare?.(x,y+s*t,z,rr*0.3,rr*2.8,0,color,0.69*bright);
      }
      if(detail) {
        const n=(blast?5:1)+detail*2;
        for(let j=0;j<n;j++){
          const a=seed+6.283*j/n, k=(j%3+1)*0.22+0.51;
          const d=s*k*(0.18+wave*1.53), px=x+Math.cos(a)*d;
          const pz=z+Math.sin(a)*d, py=y+(blast?1.9:0.74)*Math.sin(t*3.14)*k;
          const v=s*fade;
          r.flare?.(px,py,pz,v*0.68,v*0.15,-a,j%3?color:CINDER,1.08*weight*fade,2);
        }
      }
      energy+=Math.min(4,s)*fade;
    }
    this.pending.length=kept;
    this.strength=energy;
  }
}
