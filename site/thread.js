// The red thread. Drawn on a canvas that stays in view while the page scrolls under it.
const mixc=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)),rgb=(c,o=1)=>`rgba(${c},${o})`;
const parse=s=>{s=s.trim();return s[0]=='#'?[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)):s.match(/\d+/g).slice(0,3).map(Number)};
/** Turns a few guide points into a smooth line with a point every 3px. */
export function smooth(q){
 const out=[];let L=0,last;
 for(let i=0;i<q.length-1;i++){const a=q[i-1]||q[i],b=q[i],c=q[i+1],d=q[i+2]||c,len=Math.hypot(c[0]-b[0],c[1]-b[1]),n=Math.max(4,Math.ceil(len/2));
  const da=Math.sqrt(Math.hypot(b[0]-a[0],b[1]-a[1]))||1,db=Math.sqrt(len)||1,dc=Math.sqrt(Math.hypot(d[0]-c[0],d[1]-c[1]))||1;
  const m=k=>{const m1=len<.01?0:(b[k]-a[k])/da-(c[k]-a[k])/(da+db)+(c[k]-b[k])/db,m2=(c[k]-b[k])/db-(d[k]-b[k])/(db+dc)+(d[k]-c[k])/dc;return[m1*db,m2*db]},X=m(0),Y=m(1);
  for(let j=0;j<n;j++){const t=j/n,t2=t*t,t3=t2*t,h=(k,M)=>(2*t3-3*t2+1)*b[k]+(t3-2*t2+t)*M[0]+(-2*t3+3*t2)*c[k]+(t3-t2)*M[1],x=h(0,X),y=h(1,Y);
   if(last){const s=Math.hypot(x-last[0],y-last[1]);if(s<2.6)continue;L+=s}out.push(last=[x,y,L])}}
 return out}
/** Loops that sit in a gap. k = 1 loose, k = 0 pulled straight. */
export function coil(r,k=1,loops=3){const p=[],n=loops*14,A=r.w*.38/loops*k;for(let i=0;i<=n;i++){const t=i/n,a=t*Math.PI*2*loops-Math.PI/2;p.push([r.x+(r.w-A)*t+A*(Math.sin(a)+1)*.92,r.y+r.h*(.5+k*.42*Math.cos(a)*(1+.16*Math.sin(a*.5+1)))])}return p}
/** One loop around a box, square enough to clear the corners of the words inside. */
export const ring=(r,px=20,py=15)=>{const p=[],cx=r.x+r.w/2,cy=r.y+r.h/2,a=r.w/2+px,b=r.h/2+py,q=(v,e)=>Math.sign(v)*Math.abs(v)**e;for(let i=0;i<=34;i++){const t=-Math.PI*.8+i/34*Math.PI*2.1,g=1+i*.0016,w=1+.018*Math.sin(t*3+1);p.push([cx+q(Math.cos(t),.48)*a*g*w,cy+q(Math.sin(t),.48)*b*g*w])}return p};
/** Draws the rope. runs = lists of [x, y, length so far]. */
export function rope(x,runs,W,K,shade=.16,end=true){
 const line=(g,ox=0,oy=0)=>{x.beginPath();for(const r of g){if(!r.length)continue;x.moveTo(r[0][0]+ox,r[0][1]+oy);for(let i=1;i<r.length;i++)x.lineTo(r[i][0]+ox,r[i][1]+oy)}x.stroke()};
 x.lineCap=x.lineJoin='round';const dark=mixc(K,[30,6,6],.5),lite=mixc(K,[255,190,170],.32);
  // painted in short pieces, so where the thread crosses itself the later part lies on top
  for(const r of runs)for(let i=0;i<r.length-1;i+=26){const g=[r.slice(i,i+28)];
   for(const[a,o]of[[2.5,.3],[1.7,.45],[1.05,.6]]){x.lineWidth=W*a;x.strokeStyle=rgb([18,28,24],shade*o);line(g,W*.35,W*.62)}
   x.lineCap='round';x.strokeStyle=rgb(dark);x.lineWidth=W;line(g);x.strokeStyle=rgb(K);x.lineWidth=W*.78;line(g,-W*.04,-W*.06);
   if(W<2.6)continue;const pit=W*1.05;for(const[o,col,lw,al]of[[0,dark,.17,.75],[.5,lite,.2,.5]]){x.strokeStyle=rgb(col,al);x.lineWidth=W*lw;x.beginPath();
    const s=g[0];for(let j=0;j<Math.min(26,s.length-1);j++){const a=s[j],b=s[j+1],l=b[2]-a[2]||1;for(let k=Math.ceil(a[2]/pit-o)+o;k*pit<b[2];k++){const u=(k*pit-a[2])/l,X=a[0]+(b[0]-a[0])*u,Y=a[1]+(b[1]-a[1])*u,tx=(b[0]-a[0])/l,ty=(b[1]-a[1])/l;x.moveTo(X-ty*W*.38-tx*W*.42,Y+tx*W*.38-ty*W*.42);x.lineTo(X+ty*W*.38+tx*W*.42,Y-tx*W*.38+ty*W*.42)}}x.stroke()}}
  // the loose end
  const r=runs.at(-1);if(r&&r.length>3){const a=r.at(-1),b=r.at(-3);if(end){const q=Math.atan2(a[1]-b[1],a[0]-b[0]);x.strokeStyle=rgb(K);x.lineWidth=Math.max(.6,W*.16);for(let i=-3;i<4;i++){const t=q+i*.17,l=W*(1.5-Math.abs(i)*.14);x.beginPath();x.moveTo(a[0]-Math.sin(q)*i*W*.12,a[1]+Math.cos(q)*i*W*.12);x.quadraticCurveTo(a[0]+Math.cos(q)*l*.6,a[1]+Math.sin(q)*l*.6,a[0]+Math.cos(t)*l,a[1]+Math.sin(t)*l);x.stroke()}}}}
/** The thread that runs down the page. It draws itself as he scrolls, on one canvas that never catches a tap. */
export class Thread{
 constructor({route,width}){Object.assign(this,{route,width,L:0,push:0,P:[],want:null,ease:.055,still:false});
  this.c=document.createElement('canvas');this.c.className='thread';this.c.setAttribute('aria-hidden','true');document.body.prepend(this.c);this.x=this.c.getContext('2d');
  addEventListener('scroll',()=>this.wake(),{passive:true});
  addEventListener('pointermove',e=>{if(e.pointerType=='touch')return;this.ptr=[e.clientX,e.clientY];this.wake()},{passive:true});
  // a finger works like the mouse, and lets go a moment after it lifts
  const tap=e=>{const q=e.touches[0];if(!q)return;clearTimeout(this.off);this.ptr=[q.clientX,q.clientY];this.wake()};addEventListener('touchstart',tap,{passive:true});addEventListener('touchmove',tap,{passive:true});for(const n of['touchend','touchcancel'])addEventListener(n,()=>{clearTimeout(this.off);this.off=setTimeout(()=>{this.ptr=null;this.wake()},700)},{passive:true});document.addEventListener('pointerleave',()=>{this.ptr=null;this.wake()})}
 build(){const w=document.documentElement.clientWidth,h=innerHeight,d=Math.min(devicePixelRatio||1,2);if(this.c.width!=Math.round(w*d)||this.c.height!=Math.round(h*d)){this.c.width=Math.round(w*d);this.c.height=Math.round(h*d);this.c.style.width=w+'px';this.c.style.height=h+'px'}this.d=d;
  this.col=parse(getComputedStyle(document.documentElement).getPropertyValue('--thread'));
  const r=this.route();this.P=r.points.length>1?smooth(r.points):[];this.full=r.full;this.mark=r.mark?smooth(r.points.slice(0,r.mark)).at(-1)[2]:0;let m=-1e9;this.low=this.P.map(p=>m=Math.max(m,p[1]));this.len=this.P.at(-1)?.[2]||0;this.L=Math.min(this.L,this.len);this.wake()}
 target(){if(this.want!=null)return Math.min(this.want,this.len);if(this.full||this.still)return this.len;const H=innerHeight,all=document.documentElement.scrollHeight,lim=scrollY+H*(scrollY+H>all-8?2:.78);let a=0,b=this.low.length-1;while(a<b){const m=a+b+1>>1;this.low[m]<lim?a=m:b=m-1}return this.P[a]?.[2]||0}
 wake(){this.id||=requestAnimationFrame(()=>this.tick())}
 tick(){this.id=0;const now=performance.now(),fr=Math.min(6,Math.max(.3,(now-(this.was||now-17))/16.7));this.was=now;const t=this.target(),dl=t-this.L;let busy=false;if(this.still||Math.abs(dl)<1)this.L=t;else{this.L+=Math.sign(dl)*Math.min(Math.abs(dl),Math.max(3*fr,Math.abs(dl)*(1-(1-this.ease)**fr)));busy=true}
  const w=this.ptr&&!this.still?1:0;if(Math.abs(w-this.push)>.01){this.push+=(w-this.push)*.12;busy=true}else this.push=w;if(this.ptr)this.last=this.last?this.last.map((v,i)=>{const n=v+(this.ptr[i]-v)*.16;if(Math.abs(n-this.ptr[i])>.4)busy=true;return n}):[...this.ptr];
  this.paint();if(busy)this.wake();else this.was=0}
 paint(){const{x,P,d,c}=this,st=scrollY,h=c.height/d;x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,c.width,c.height);if(!P.length)return;
  const runs=[];let run=null;for(let i=0;i<P.length&&P[i][2]<=this.L;i++){let[X,Y,s]=P[i];Y-=st;if(Y<-60||Y>h+60){run=null;continue}
   if(this.push&&this.last){const ax=X-this.last[0],ay=Y-this.last[1],q=Math.hypot(ax,ay);if(q<110&&q>.1){const f=(1-q/110)**2*16*this.push*Math.min(1,(q/45)**2);X+=ax/q*f;Y+=ay/q*f}}
   if(!run)runs.push(run=[]);run.push([X,Y,s])}
  const z=runs.at(-1)?.at(-1);this.fibres(runs,z);rope(x,runs,this.width(),this.col,.16,!!z&&this.L-z[2]<4)}
 /** Tiny loose fibres. They reach out near the finger or mouse, and around the moving end while he scrolls. */
 fibres(runs,tip){if(this.still)return;const x=this.x,W=this.width(),K=this.col,moving=Math.min(1,Math.abs(this.target()-this.L)/60),now=performance.now()/900,H=n=>{const s=Math.sin(n*91.7)*43758.5;return s-Math.floor(s)};x.lineCap='round';
  for(const r of runs)for(let i=2,at=-9;i<r.length-2;i++){const[X,Y,s]=r[i];if(s-at<4.5)continue;at=s;
   let f=0;if(this.push&&this.last){const q=Math.hypot(X-this.last[0],Y-this.last[1]);f=Math.max(0,1-q/95)*this.push}if(tip&&moving>.05)f=Math.max(f,Math.max(0,1-(tip[2]-s)/80)*moving*.75);if(f<.04)continue;
   const a=r[i-2],b=r[i+2],n=Math.atan2(b[1]-a[1],b[0]-a[0]),k=Math.round(s/4.5);
   for(let j=0;j<2;j++){const h=H(k*2+j),g=H(k*5+j+3),side=(k+j)%2?1:-1,ang=n+side*(.75+g*.95)+Math.sin(now+k)*.12,l=(9+h*25)*f,bend=(g-.5)*1.1;
    x.strokeStyle=rgb(h>.72?mixc(K,[255,190,170],.35):h<.25?mixc(K,[40,6,6],.35):K,.9);x.lineWidth=.6+g*.7;x.beginPath();x.moveTo(X,Y);x.quadraticCurveTo(X+Math.cos(ang)*l*.6,Y+Math.sin(ang)*l*.6,X+Math.cos(ang+bend)*l,Y+Math.sin(ang+bend)*l);x.stroke()}}
  // keep them breathing while something is near
  if(this.push>.02||moving>.05)this.wake()}}
