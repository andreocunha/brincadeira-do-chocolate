import {motion} from './physics.js';
import {VIEW_K,VIEW_V,GOLD,STEEL,WOOD,LACQUER,tone,mirror,screenMirror,lathe,bead,orb,pearlShade,gemShade,metalShade,bulbShade} from './materials.js';
const tau = 2*Math.PI;
const cos = Math.cos, sin = Math.sin;
const clamp = t => Math.max(0, Math.min(1,t));
const smooth = t => clamp(t)**2*(3-2*clamp(t));
const metal = ['#5a2709','#ffe29a','#d49436','#88501e','#ffedaf','#b16b22','#693510'];
function gradient(g, colors) {
  colors.forEach((v,i) => g.addColorStop(i/(colors.length-1), v));
  return g;
}
export function brass(c, r) {
  return gradient(c.createLinearGradient(-r,-r,r,r),
    ['#763609','#df982f','#fff5bd','#b46516','#ffdf84','#92501b','#f6c457','#fff1a9','#673010']);
}
export function circle(c, r, fill, stroke, w = 1, x = 0, y = 0) {
  c.beginPath();c.arc(x,y,r,0,tau);
  if(fill){ c.fillStyle=fill; c.fill() }
  if(stroke){ c.lineWidth=w; c.strokeStyle=stroke;c.stroke() }
}
function ring(c,r,w,colors) {
  circle(c,r-w/2,null,gradient(c.createRadialGradient(0,0,r-w,0,0,r),colors),w);
}
export function sphere(c,x,y,r,colors) {
  circle(c,r,gradient(c.createRadialGradient(x-.35*r,y-.45*r,0,x,y,r),colors),null,0,x,y);
}
export function halo(c,x,y,r,colors) {
  circle(c,r,gradient(c.createRadialGradient(x,y,0,x,y,r),colors),null,0,x,y);
}
export function flake(c,r,ink) {
  c.save();c.scale(r/60,r/60);c.lineJoin=c.lineCap='round';
  c.lineWidth=4;c.strokeStyle=ink;
  for(let i=0;i<6;i++) {
    c.beginPath();c.moveTo(0,0);c.lineTo(0,-54);
    for(const y of [-27,-39]) {
      c.moveTo(-11,y-10);c.lineTo(0,y);c.lineTo(11,y-10);
    }
    c.moveTo(0,-22);c.lineTo(11,-19);c.lineTo(19,-11);c.stroke();
    circle(c,3,ink,null,0,0,-57);
    c.rotate(tau/6);
  }
  c.restore();
}
function wings(c) {
  c.save();c.fillStyle='#ffe39a';c.strokeStyle='#ffeda4';c.lineWidth=3;
  c.beginPath();c.ellipse(0,-16,11,4,0,0,tau);c.stroke();
  for(let j=0;j<2;j++) {
    c.scale(-1,1);
    c.beginPath();c.moveTo(2,12);c.quadraticCurveTo(2,-1,29,-8);
    c.quadraticCurveTo(26,1,17,4);c.lineTo(25,2);c.quadraticCurveTo(19,12,2,12);c.fill();
  }
  c.restore();
}
// Imagens das peças pequenas, calculadas uma única vez.
const cache={};
const art=(name,build)=>cache[name]??=build();
const pearlArt=()=>art('pearl',()=>orb(pearlShade,320));
const rubyArt=()=>art('ruby',()=>orb(gemShade([88,2,14],[226,18,40]),256));
const goldArt=()=>art('gold',()=>orb(metalShade(GOLD),128));
const glowArt=()=>art('glow',()=>{
  const layer=document.createElement('canvas');layer.width=layer.height=96;
  halo(layer.getContext('2d'),48,48,48,['#fffbe0','#ffd05c80','#ff9e0000']);return layer;
});
const shadowArt=()=>art('shadow',()=>{
  const layer=document.createElement('canvas');layer.width=layer.height=512;
  halo(layer.getContext('2d'),256,256,256,['#000d','#000d','#000c','#000000a0','#00000030','#0000']);return layer;
});
const bulbArt=()=>art('bulb',()=>orb(bulbShade,64));
function stamp(c,image,x,y,r){c.drawImage(image,x-r,y-r,2*r,2*r)}
function random(seed){return ()=>(seed=seed*16807%2147483647)/2147483647}

// Peças que não giram: aro, luzes, pista de madeira e a iluminação sobre o disco.
// Como esta camada fica parada, os reflexos não acompanham a rotação.
function fixture(c) {
  // Sombras e luz sobre o disco giratório.
  const wash=(r1,r2,colors)=>{
    c.beginPath();c.arc(0,0,r2,0,tau);if(r1)c.arc(0,0,r1,0,tau,true);
    c.fillStyle=gradient(c.createRadialGradient(0,0,r1,0,0,r2),colors);c.fill();
  };
  if(c.createConicGradient){
    const sheen=c.createConicGradient(0,0,0);
    for(let i=0;i<=72;i++){
      const a=i/72*tau,w=cos(a+2.25),narrow=Math.max(0,cos(a+2.25))**9,back=Math.max(0,cos(a-.75))**14;
      const light=.1*narrow+.06*back+.03*Math.max(0,w),dark=.13*Math.max(0,-w)*(1-back*.8);
      sheen.addColorStop(i/72,light>dark?`rgba(255,240,205,${(light-dark).toFixed(3)})`:`rgba(4,2,3,${(dark-light).toFixed(3)})`);
    }
    circle(c,398,sheen);
  }
  wash(300,350,['#0000','#0002','#0000005c']);
  wash(100,190,['#000000b8','#0000004a','#0000']);
  wash(353,398,['#00000094','#0000001c','#0000','#00000052','#000000d9']);
  lathe(c,349,355,bead,GOLD);
  lathe(c,102,107,bead,GOLD);

  lathe(c,397.5,404,bead,GOLD);
  // Pista da esfera em madeira envernizada, côncava.
  lathe(c,404,444,u=>-.12-.62*u*u,WOOD,1);
  c.save();
  const grain=random(733);
  for(let i=0;i<620;i++){
    const r=405+38*grain(),a=grain()*tau,len=.12+.7*grain();
    c.beginPath();c.arc(0,0,r,a,a+len);
    c.lineWidth=.25+.75*grain();
    c.strokeStyle=grain()>.42?`rgba(16,4,1,${(.08+.24*grain()).toFixed(2)})`:`rgba(236,150,84,${(.04+.1*grain()).toFixed(2)})`;
    c.stroke();
  }
  c.restore();
  wash(404,444,['#0000009c','#0000','#0000','#0000','#0000007a']);
  // Filete claro deixado pela luz no verniz.
  if(c.createConicGradient){
    const gloss=c.createConicGradient(0,0,0);
    for(let i=0;i<=48;i++){
      const a=i/48*tau,g=.5*Math.max(0,cos(a-.85))**5+.34*Math.max(0,cos(a+2.2))**7;
      gloss.addColorStop(i/48,`rgba(255,226,186,${g.toFixed(3)})`);
    }
    circle(c,431,null,gloss,2.6);circle(c,426,null,gloss,1);
  }
  lathe(c,443,451,bead,GOLD);
  // Canaleta das luzes.
  lathe(c,451,472,u=>.75*(1-2*u),LACQUER,.85);
  wash(451,472,['#000000a8','#0000','#0000','#00000085']);
  lathe(c,471,480,bead,GOLD);
  for(let i=0;i<60;i++) {
    const a=i*tau/60,x=461.5*sin(a),y=-461.5*cos(a);
    halo(c,x,y,17,['#ffb43c9c','#ff8a1c3d','#ff7a0000']);
    circle(c,7.4,'#1d0803',null,0,x+.6,y+1.2);
    circle(c,7,tone(GOLD,.5),null,0,x,y);
    stamp(c,bulbArt(),x,y,5.7);
    halo(c,x,y,13,['#fff6c4b0','#ffc24a40','#ff9e0000']);
  }
}

function disk(c, slots) {
  const n=slots.length || 12, step=tau/n;
  c.save();c.scale(1.085,1.085);
  c.save();c.rotate(-Math.PI/2);
  for(let i=0; i<n; i++){
    const angel=slots[i]===null;
    const tones=angel?['#6b3809','#b97e22','#e3b04c','#c48a2b','#8a5413']:
      i%2?['#00201a','#06503f','#0b7556','#075f48','#033c2e']:
      ['#48060f','#97101f','#cf1c33','#b01229','#6d0a1a'];
    c.beginPath();c.moveTo(0,0);c.arc(0,0,368,0,step+.001);c.closePath();
    c.fillStyle=gradient(c.createRadialGradient(0,0,88,0,0,368),tones);c.fill();
    c.rotate(step);
  }
  c.restore();
  ring(c,367,43,['#0b0203b8','#0a010170','#07010080','#0b0304a8','#120505a0']);
  // Trama fina do acabamento acetinado.
  const weave=random(91);
  for(let i=0;i<420;i++){
    const a=weave()*tau,r=105+190*weave();
    c.beginPath();c.arc(0,0,r,a,a+.1+.5*weave());
    c.lineWidth=.5;c.strokeStyle=weave()>.5?'#ffffff0d':'#00000014';c.stroke();
  }
  circle(c,317.5,null,'#ffe5a266',1);
  circle(c,101.5,null,'#ffe5a266',1);
  for(let i=0;i<n;i++) {
    c.save();c.rotate(i*step);
    if(n>1){
      c.fillStyle='#1b0403a0';c.fillRect(-1.2,-324,5,228);
      c.fillStyle=gradient(c.createLinearGradient(-1.8,0,1.8,0),['#5b2e09','#ffe7a4','#fff6d2','#c5842c','#4a2205']);
      c.fillRect(-1.6,-324,3.2,228);
    }
    c.rotate(step/2);
    const angel=slots[i]===null;
    if (n<=40) {
      c.save();c.translate(0,-345);
      if(angel){c.scale(.76,.76);wings(c)}
      else { c.rotate(Math.PI/4);c.fillStyle='#ffde8a80';c.fillRect(-4.5,-4.5,9,9) }
      c.restore();
    }
    c.restore();
  }
  c.restore();
}

function hub(c) {
  c.save();c.shadowColor='#130000dc';c.shadowOffsetY=8;c.shadowBlur=22;
  circle(c,117,'#401605');c.restore();
  lathe(c,108,117.5,bead,GOLD);
  lathe(c,98,108,u=>.55*(1-u),GOLD);
  lathe(c,93,98,bead,GOLD);
  lathe(c,0,93,u=>.34*u,LACQUER,.6);
  halo(c,0,8,92,['#000000d8','#0000008c','#0000']);
  for(let i=0;i<48;i++) {
    c.rotate(tau/48);
    stamp(c,goldArt(),0,-84,2.3);
  }
}

function pearl(c,x,y,r,z) {
  c.save();c.translate(x,y);
  // A sombra se afasta e clareia quando a esfera quica.
  c.save();c.translate(r*.28+z*.5,r*.72+z*.25);c.scale(1,.62);
  c.globalAlpha=1/(1+z*.05);
  halo(c,0,0,r*1.5+z*.3,['#000000e6','#0a0201a8','#0000']);
  c.restore();
  stamp(c,pearlArt(),-z*.22,-z*.65,r+z*.12);
  c.restore();
}

// Projeção ortográfica. O eixo vertical da mesa aponta para a câmera.
// As faces horizontais usam texturas em cache e as peças altas têm volumes próprios.
const sideTones=(ramp,gain)=>Array.from({length:21},(_,i)=>{
  const x=i/10-1,glow=t=>Math.exp(-t*t);
  return tone(ramp,gain*(.3+.48*glow((x+.5)/.17)+.34*glow((x-.62)/.12)+.12*glow(x/.3)-.2*x**4));
});
const woodSide=sideTones(WOOD,1.2), sideGold=sideTones(GOLD,1.3);
function cylinder(c,r,y,depth,k,colors){
  const paint=gradient(c.createLinearGradient(-r,0,r,0),colors);
  c.beginPath();c.ellipse(0,y+depth,r,r*k,0,0,Math.PI);
  c.lineTo(-r,y);c.ellipse(0,y,r,r*k,0,Math.PI,0,true);
  c.closePath();c.fillStyle=paint;c.fill();
}
function cabinet(c,k,v){
  // Sombra da mesa no ambiente.
  c.save();c.translate(14,104*v);c.scale(1,k);
  stamp(c,shadowArt(),0,0,590);c.restore();
  cylinder(c,479,0,83*v,k,['#120502','#1d0904']);
  cylinder(c,478,10*v,50*v,k,woodSide);
  c.lineWidth=1;
  for(let j=0;j<11;j++){
    const y=(16+j*4+j*j*3%5*.5)*v;
    c.beginPath();c.ellipse(0,y,477.5,477.5*k,0,.02+.09*(j*7%5),Math.PI-.02-.08*(j*5%7));
    c.strokeStyle=j%3?'#12030038':'#ffb8761c';c.stroke();
  }
  cylinder(c,478,10*v,9*v,k,['#0000009c','#00000070','#0000009c']);
  cylinder(c,480,0,11*v,k,sideGold);
  cylinder(c,480,59*v,7*v,k,sideGold);
  cylinder(c,478,66*v,11*v,k,woodSide);
  cylinder(c,480,76*v,7*v,k,sideGold);
}

// Pinheiro com agulhas individuais, bolas e luzes. A imagem é gerada uma única vez.
function pineTree(){
  const size=900,canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d'),rand=random(2512),k=VIEW_K,v=VIEW_V;
  c.setTransform(size/200,0,0,size/200,size/2,size*.69);
  c.lineCap='round';
  const radius=f=>{const t=f*5,saw=1-(t-Math.floor(t));return 70*(1-f)**.92*(.56+.44*saw)+2};
  const place=(f,a,r)=>[r*cos(a),r*sin(a)*k-(10+158*f)*v];
  const needles=[];
  for(let i=0;i<9000;i++){
    const f=rand()**1.35*.985,a=rand()*tau;
    needles.push([f,a,Math.floor(f*5)*10+sin(a),rand(),rand()]);
  }
  needles.sort((a,b)=>a[2]-b[2]);
  const greens=['#01130d','#04281b','#0a4029','#14613a','#2c8650','#69b36d'].map(s=>s);
  for(const [f,a,,p,q] of needles){
    const r=radius(f),t=f*5,under=t-Math.floor(t);
    const [x,y]=place(f,a,r*(.5+.35*p)),[ex,ey]=place(f-.035-.02*q,a+(q-.5)*.34,r*(.95+.2*p));
    const lit=.4-.25*cos(a)+.12*sin(a)-.62*under**1.6+.34*(p-.35);
    c.strokeStyle=greens[Math.max(0,Math.min(5,Math.floor(lit*5.4)))];
    c.lineWidth=.45+.65*q;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+ex)/2,(y+ey)/2-1.4,ex,ey);c.stroke();
    if(q>.93&&sin(a)>-.2){c.strokeStyle='#eafff2b0';c.lineWidth=.6;c.beginPath();c.moveTo((x+2*ex)/3,(y+2*ey)/3-.4);c.lineTo(ex,ey);c.stroke()}
  }
  for(let tier=0;tier<5;tier++){
    const f=tier/5+.018,r=radius(f)*1.02,count=11-2*tier;
    for(let j=0;j<count;j++){
      const a=.18+tier*.4+j*Math.PI/count;
      if(sin(a)<-.05)continue;
      const [x,y]=place(f+.012*(j%2),a,r),s=5.4-.62*tier;
      halo(c,x+1,y+2.4,s*1.35,['#000b','#0006','#0000']);
      stamp(c,(j+tier)%2?rubyArt():goldArt(),x,y,s);
    }
    for(let j=0;j<12-2*tier;j++){
      const a=rand()*Math.PI,[x,y]=place(f+.07+.05*rand(),a,radius(f+.09)*1.03);
      halo(c,x,y,7,['#fff2b2d0','#ffb93a55','#ff9a0000']);circle(c,1.15,'#fffbe0',null,0,x,y);
    }
  }
  // Estrela facetada.
  const top=-(10+158)*v-9;
  halo(c,0,top,20,['#fff3b0d0','#ffc34a42','#ffb00000']);
  for(let j=0;j<10;j++){
    const a=j*tau/10-Math.PI/2,b=a+tau/10,r=j%2?6.4:15,s=j%2?15:6.4;
    c.beginPath();c.moveTo(0,top);c.lineTo(cos(a)*r,top+sin(a)*r);c.lineTo(cos(b)*s,top+sin(b)*s);c.closePath();
    const m=(a+b)/2+(j%2?-.5:.5);
    c.fillStyle=c.strokeStyle=tone(GOLD,.62-.36*cos(m-.9));c.lineWidth=.3;c.fill();c.stroke();
  }
  return canvas;
}
function tree(c,k,v) {
  const foot=-17*v;
  cylinder(c,117,foot,20*v,k,sideGold);
  const cap=art('hub',()=>{
    const layer=document.createElement('canvas');layer.width=layer.height=720;
    const g=layer.getContext('2d');g.setTransform(720/300,0,0,720/300,360,360);hub(g);return layer;
  });
  c.save();c.translate(0,foot);c.scale(1,k);c.drawImage(cap,-150,-150,300,300);c.restore();
  c.save();c.translate(0,foot);c.scale(1,.5+.5*v/VIEW_V);
  c.drawImage(art('tree',pineTree),-100,-138,200,200);c.restore();
}

// Lançador tangente à pista. Tudo é desenhado no eixo do tubo, com reflexos pela normal real.
const BARREL=[172,352], COIL=16.8, WIRE=2.8, TURNS=8;
function railPoint(k,v,yaw){
  const dx=cos(.24+yaw),dz=sin(.24+yaw);
  return (u,h=0,l=0)=>[dx*u-dz*(422+l),k*(dz*u+dx*(422+l))-v*(18+.18*u+h)];
}
// Posição do tubo na tela: origem, inclinação e comprimento aparente.
function tubePose(k,v,yaw){
  const dx=cos(.24+yaw),dz=sin(.24+yaw),sx=dx,sy=k*dz-.18*v;
  return {dx,dz,sx,sy,L:Math.hypot(sx,sy),origin:railPoint(k,v,yaw)(0),angle:Math.atan2(sy,sx),flip:dz*v+.18*k<0};
}
// `quick` desenha no eixo do próprio tubo e com menos tons, para o zoom.
function launcher(c,k,v,press,front,yaw,quick=false) {
  const FINE=quick?28:52,SHADES=quick?7:18;
  const {dx,dz,sx,sy,L,origin,angle}=tubePose(k,v,yaw),q=dz*v+.18*k,size=Math.hypot(L,q);
  const ux=sx/L,uy=sy/L,tilt=q/size,flat=L/size;
  // Brilho de uma normal dada no eixo local (a ao longo do tubo, p para baixo, d para a câmera).
  const shine=(a,p,d)=>screenMirror(a*ux-p*uy,a*uy+p*ux,d,k,v);
  const offset=(h,l)=>{const x=-dz*l,y=k*dx*l-v*h;return [x*ux+y*uy,-x*uy+y*ux]};
  const skin=(r,y,ramp,gain=1,hollow=1)=>{
    const g=c.createLinearGradient(0,y-r,0,y+r);
    for(let i=0;i<=SHADES;i++){
      const p=2*i/SHADES-1,d=Math.sqrt(Math.max(0,1-p*p));
      g.addColorStop(i/SHADES,tone(ramp,gain*shine(-tilt*d*hollow,p*hollow,flat*d)));
    }
    return g;
  };
  const bulge=Math.abs(tilt);
  function tube(u1,u2,r,ramp,{gain=.84,h=0,l=0,cap=true}={}){
    const [ox,oy]=offset(h,l),x1=u1*L+ox,x2=u2*L+ox;
    c.beginPath();c.ellipse(x1,oy,r*bulge,r,0,Math.PI/2,Math.PI*1.5);
    c.ellipse(x2,oy,r*bulge,r,0,-Math.PI/2,Math.PI/2);c.closePath();
    c.fillStyle=skin(r,oy,ramp,gain);c.fill();
    if(cap){
      const near=tilt>0?x2:x1,s=Math.sign(tilt)||1;
      c.beginPath();c.ellipse(near,oy,r*bulge,r,0,0,tau);
      c.fillStyle=gradient(c.createLinearGradient(0,oy-r,0,oy+r),
        [tone(ramp,gain*shine(s*flat,-.35,bulge)+.1),tone(ramp,gain*shine(s*flat,.2,bulge)*.8)]);c.fill();
      c.lineWidth=.8;c.strokeStyle=tone(ramp,.85);c.stroke();
    }
  }
  const face=225+68*press;
  c.save();
  if(!quick){c.translate(...origin);c.rotate(angle)}
  const knob=face+190;
  const handle=()=>{
    tube(BARREL[1],knob-16,5,STEEL,{cap:false});
    tube(knob-30,knob-19,9,GOLD);tube(knob-21,knob-13,12.5,GOLD);
  };
  const handleEnd=()=>{
    c.save();c.translate(knob*L,0);c.rotate(-angle);
    stamp(c,rubyArt(),0,0,25);c.restore();
  };
  if(!front){
    // Sombra suave da peça sobre o aro.
    c.lineCap='round';
    c.strokeStyle='#0000000f';
    for(let w=78;w>30;w-=4){
      c.beginPath();c.moveTo(80*L,14);c.lineTo((BARREL[1]-8)*L,24);c.lineWidth=w;c.stroke();
    }
    if(tilt<0){handleEnd();handle()}
    // Calha aberta até a pista.
    const far=offset(-9,-19),near=offset(-9,19),x1=44*L,x2=BARREL[0]*L;
    c.beginPath();c.moveTo(x1+far[0],far[1]);c.lineTo(x2+far[0],far[1]);
    c.lineTo(x2+near[0],near[1]+5);c.lineTo(x1+near[0],near[1]+5);c.closePath();
    c.fillStyle=gradient(c.createLinearGradient(0,far[1],0,near[1]+5),['#070201','#2a0f06','#5d2a11','#8a4a21','#32130a']);c.fill();
    c.beginPath();c.moveTo(x1+far[0],far[1]);c.quadraticCurveTo(x1+(far[0]+near[0])/2-3,(far[1]+near[1])/2+5,x1+near[0],near[1]+3);
    c.lineWidth=4;c.strokeStyle='#5f330c';c.stroke();c.lineWidth=2.2;c.strokeStyle='#f3cf80';c.stroke();
    tube(44,BARREL[0],3.4,GOLD,{h:-6,l:-19});
    // Interior do tubo, visto através do vidro.
    const a=BARREL[0]*L,b=BARREL[1]*L;
    c.beginPath();c.ellipse(a,0,24*bulge,24,0,Math.PI/2,Math.PI*1.5);c.lineTo(b,-24);c.lineTo(b,24);c.closePath();
    c.fillStyle=gradient(c.createLinearGradient(0,-24,0,24),['#0a1512c4','#0b1a1694','#1329228c','#0a1411b8','#050a08de']);c.fill();

    // Mola de aço: extremidades fechadas e passo variável no meio.
    const start=face+7,end=BARREL[1]-1,closed=6,pitch=(end-start-2*closed)/(TURNS-2);
    const along=t=>start+(t<1?t*closed:t>TURNS-1?end-start-(TURNS-t)*closed:closed+(t-1)*pitch);
    const path=Array.from({length:TURNS*FINE+1},(_,i)=>{
      const t=i/FINE,w=t*tau;return [along(t)*L-tilt*COIL*sin(w),COIL*cos(w)];
    });
    // Brilho e lado iluminado do fio em cada ponto da volta.
    const raw=Array.from({length:FINE},(_,j)=>{
      const w=(j+.5)/FINE*tau,slope=pitch/(tau*COIL);
      let t=[slope*flat-tilt*cos(w),-sin(w),slope*tilt+flat*cos(w)];
      const len=Math.hypot(...t);t=t.map(n=>n/len);
      // Componente da luz perpendicular ao fio, em (a,p,d).
      const la=-.5*ux-.7*uy,lp=.5*uy-.7*ux,ld=.5,along=la*t[0]+lp*t[1]+ld*t[2];
      const n=[la-along*t[0],lp-along*t[1],ld-along*t[2]],m=Math.hypot(...n)||1;
      return [shine(n[0]/m,n[1]/m,Math.max(0,n[2]/m)),n[0]/m,n[1]/m];
    });
    // A média com os vizinhos evita rebarbas nas curvas fechadas.
    const wire=raw.map((_,j)=>[0,1,2].map(i=>{
      let sum=0;for(let d=-4;d<=4;d++)sum+=(5-Math.abs(d))*raw[(j+d+FINE)%FINE][i];
      return sum/25;
    }));
    const coil=visible=>{
      const spans=[];
      for(let j=0;j<FINE;j++){
        const mid=(j+.5)/FINE*tau;
        if((sin(mid)>0)===visible)spans.push(j);
      }
      c.lineCap='round';c.beginPath();
      for(const j of spans)for(let n=0;n<TURNS;n++){
        const p=path[n*FINE+j],r=path[n*FINE+j+1];c.moveTo(...p);c.lineTo(...r);
      }
      c.lineWidth=2*WIRE+1.3;c.strokeStyle=visible?'#05080bd9':'#04060899';c.stroke();
      // Corpo, meia-luz e filete de brilho deslocados na direção da luz.
      for(const [size,shift,gain,lift] of [[1.75,.12,.7,.1],[1.05,.34,1.05,.14],[.42,.52,1.2,.32]]){
        c.lineWidth=WIRE*size;
        byTone(c,spans,j=>(visible?1:.6)*(gain*wire[j][0]+lift),j=>{
          const ox=wire[j][1]*WIRE*shift,oy=wire[j][2]*WIRE*shift;
          for(let i=0;i<TURNS;i++){
            const p=path[i*FINE+j],r=path[i*FINE+j+1];
            c.moveTo(p[0]+ox,p[1]+oy);c.lineTo(r[0]+ox,r[1]+oy);
          }
        },level=>{c.strokeStyle=tone(STEEL,level);c.stroke()},quick?9:TONES);
      }
    };
    coil(false);
    tube(face,BARREL[1],4.6,STEEL,{cap:false});
    coil(true);
    // Êmbolo com batente vermelho.
    const disc=[()=>tube(face-3,face+2,18,LACQUER,{gain:1}),()=>tube(face+2,face+8,21,GOLD)];
    if(tilt<0)disc.reverse();
    disc.forEach(draw=>draw());
  }else{
    const a=BARREL[0]*L,b=BARREL[1]*L,r=25;
    // Vidro: borda, faixa de luz principal e reflexo fino embaixo.
    const glass=c.createLinearGradient(0,-r,0,r);
    for(const [t,color] of [[0,'#e8fff466'],[.05,'#d9fff01a'],[.15,'#ffffff12'],[.19,'#ffffff78'],[.29,'#ffffff4a'],[.33,'#ffffff0f'],
      [.62,'#ffffff05'],[.83,'#fff1d614'],[.87,'#fff1d652'],[.9,'#fff1d614'],[.96,'#00000038'],[1,'#e8fff44d']])glass.addColorStop(t,color);
    const collar=(u)=>{
      tube(u-7,u+7,28,GOLD);
      c.lineWidth=1;
      for(const s of [-3.4,3.4]){
        c.beginPath();c.ellipse((u+s)*L,0,28*bulge,28,0,tilt>0?Math.PI/2:-Math.PI/2,tilt>0?Math.PI*1.5:Math.PI/2);
        c.strokeStyle='#3a1a04b0';c.stroke();
      }
    };
    tube(44,BARREL[0],3.8,GOLD,{h:-10,l:19});
    if(tilt>0)collar(BARREL[0]);
    c.beginPath();c.ellipse(a,0,r*bulge,r,0,Math.PI/2,Math.PI*1.5,tilt>0);c.lineTo(b,-r);c.lineTo(b,r);c.closePath();
    c.fillStyle=glass;c.fill();
    if(tilt>0){collar(BARREL[1]+4);handle();handleEnd()}
    else{collar(BARREL[1]+4);collar(BARREL[0])}
  }
  c.restore();
}

// Junta em um só traço as partes de mesmo tom. Muitos traços pequenos pesam em celulares simples.
const TONES=28;
function byTone(c,items,level,trace,paint,tones=TONES){
  const groups=new Map();
  for(const item of items){
    const key=Math.round(clamp(level(item))*tones);
    if(groups.has(key))groups.get(key).push(item);else groups.set(key,[item]);
  }
  for(const [key,group] of groups){c.beginPath();group.forEach(trace);paint(key/tones)}
}

// Divisórias verticais das casas. O brilho muda conforme cada uma passa pela luz.
function frets(c,angles,k,v){
  const h=9*v,all=angles.map(a=>[sin(a),-cos(a)]);
  const line=(r1,r2,up)=>([dx,dz])=>{c.moveTo(r1*dx,r1*dz*k-up);c.lineTo(r2*dx,r2*dz*k-up)};
  const stroke=(width,color)=>{c.lineWidth=width;c.strokeStyle=color;c.stroke()};
  c.beginPath();all.forEach(line(354,397,0));stroke(7,'#0000006b');
  byTone(c,all,([dx,dz])=>{const side=dx<0?-1:1;return .12+.75*mirror(-side*dz,.15,side*dx,k,v)},([dx,dz])=>{
    c.moveTo(354*dx,354*dz*k);c.lineTo(397*dx,397*dz*k);c.lineTo(397*dx,397*dz*k-h);c.lineTo(354*dx,354*dz*k-h);c.closePath();
  },level=>{c.fillStyle=tone(GOLD,level);c.fill()});
  const top=line(353.5,397,h);
  c.beginPath();all.forEach(top);stroke(3.6,'#6d3c0c');
  byTone(c,all,([dx,dz])=>.6+.4*mirror(.35*dx,.93,.35*dz,k,v),top,level=>stroke(2.3,tone(GOLD,level)));
}

function texture(width,paint) {
  const layer=document.createElement('canvas');
  layer.width=layer.height=width;
  const c=layer.getContext('2d');
  c.setTransform(width/1000,0,0,width/1000,width/2,width/2);
  paint(c);
  return layer;
}

// Todas as inscrições seguem o raio, da borda para o centro.
export function lettering(slot,count) {
  const radial=(slot+.5)*tau/count;
  return {radial,rotation:radial+Math.PI/2};
}

function printNames(c,slots) {
  const step=tau/slots.length;
  slots.forEach((value,j)=>{
    const {radial,rotation}=lettering(j,slots.length);
    c.save();
    c.translate(244*sin(radial),-244*cos(radial));
    c.rotate(rotation);
    let name=value??'Anjo';
    if(name.length>20)name=name.slice(0,19)+'…';
    const size=Math.min(46,Math.max(14,step*193));
    c.font='bold '+size+'px "Trebuchet MS",Arial,sans-serif';
    const natural=c.measureText(name).width;
    const maxWidth=200;
    const inner=246-Math.min(maxWidth,natural)/2;
    const scaled=Math.min(size,Math.max(size*.68,size*maxWidth/natural),Math.max(13,step*(inner-5)*1.1));
    c.font='bold '+scaled+'px "Trebuchet MS",Arial,sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    // Nas casas do Anjo, a tinta escura contrasta com o dourado.
    c.shadowColor=value===null?'#ffeec08c':'#210201b8';c.shadowOffsetY=value===null?1:3;c.shadowBlur=value===null?2:4;
    c.fillStyle=value===null?'#3b1503':'#fff8e3';c.fillText(name,0,0,maxWidth);
    c.restore();
  });
}

const initialView={yaw:0,zoom:1,x:0,y:0,k:.768,moving:false};
export const FOCUS_MS=1750;
// A nitidez total volta só depois da entrada do cartão, para as duas coisas não disputarem o celular.
export const SHARP_MS=2500;
export function viewPose(spin,count,now,charge=0,reduced=false) {
  const p=motion(spin,count,now,charge);
  const pose={...p,r:374+(p.r-337)*48/57,camera:initialView};
  if(!spin||now<spin.end)return pose;

  // Depois da parada, a tangente da casa e o sentido impresso definem
  // de qual lado a câmera precisa olhar. A física da roda já está encerrada.
  const {radial,rotation}=lettering(spin.slot,count);
  const bearing=p.angle+radial;
  const heading=p.angle+rotation;
  const turnToRead=Math.atan2(-sin(heading),cos(heading));
  const t=reduced?1:clamp((now-spin.end)/FOCUS_MS);
  const pan=smooth(t/.84);
  const yaw=turnToRead*smooth((t-.12)/.88);
  const zoom=1+1.34*smooth(t);
  const k=initialView.k+.065*pan+.11*sin(Math.PI*t)*Math.abs(turnToRead)/Math.PI;
  // O nome segue uma linha curta até o foco. A câmera orbita esse ponto,
  // em vez de arrastar o nome em um arco em torno do centro da roda.
  const x=244*sin(bearing)*(1-pan)+pan*36-zoom*244*sin(bearing+yaw);
  const y=-244*cos(bearing)*initialView.k*(1-pan)-pan*92+zoom*k*244*cos(bearing+yaw);
  return {...pose,camera:{x,y,k,yaw,zoom,moving:t<1}};
}

// A tela ocupa a página inteira para que a aproximação nunca seja cortada pela moldura.
// A posição e a escala continuam definidas pelo espaço reservado em `arena`.
export function createWheel(canvas,arena) {
  let previous='',plate=null,still=null,lastArt=0,lastWidth='',layers={},layout='';
  const sprites={};
  // Guarda uma peça parada do tamanho exato da tela. `area` está nas unidades da roda.
  const keep=(name,key,[x1,y1,x2,y2],{scale,ox,oy},paint)=>{
    const saved=layers[name];
    if(saved?.key===key)return saved;
    const x=Math.max(0,Math.floor(ox+x1*scale)),y=Math.max(0,Math.floor(oy+y1*scale));
    const w=Math.max(1,Math.min(canvas.width,Math.ceil(ox+x2*scale))-x),h=Math.max(1,Math.min(canvas.height,Math.ceil(oy+y2*scale))-y);
    const image=saved?.image??document.createElement('canvas');
    if(image.width!==w||image.height!==h){image.width=w;image.height=h}
    const c=image.getContext('2d');
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);
    c.setTransform(scale,0,0,scale,ox-x,oy-y);
    paint(c);
    return layers[name]={key,image,x,y};
  };
  return (slots,spin,now,charge=0,reduced=false)=>{
    const span=arena.clientWidth;
    if(!span)return;
    const page=document.documentElement,box=arena.getBoundingClientRect();
    const originX=box.left+window.scrollX+span/2,originY=box.top+window.scrollY+span*.387;
    const wide=page.clientWidth;
    const tall=Math.ceil(Math.max(page.clientHeight,Math.min(arena.closest('main').offsetHeight,originY+span)));
    // Limita a memória em telas muito grandes.
    const density=Math.min(devicePixelRatio||1,3,Math.sqrt(9e6/(wide*tall)));
    const css=wide+'x'+tall;
    if(css!==lastWidth){canvas.style.width=wide+'px';canvas.style.height=tall+'px';lastWidth=css}
    const detail=Math.round(Math.max(1400,Math.min(3000,span*density*2)));
    const key=JSON.stringify(slots);
    if(detail!==lastArt){still=texture(detail,fixture);previous='';layout=''}
    if(key!==previous){
      plate=texture(detail,g=>{disk(g,slots);printNames(g,slots)});
      previous=key;
    }
    lastArt=detail;
    const pos=viewPose(spin,slots.length,now,charge,reduced);
    // Com a câmera em movimento, menos pontos por quadro.
    const light=spin&&!reduced&&now>=spin.end&&now<spin.end+SHARP_MS;
    const sharp=light?Math.min(density,2):density;
    const width=Math.round(wide*sharp),height=Math.round(tall*sharp);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    const {r,z,compression:press,rail,camera}=pos;
    const {k,yaw,zoom}=camera;
    const angle=pos.angle+yaw,ball=pos.ball+yaw;
    const c=canvas.getContext('2d'),scale=span/1000*sharp;
    const place={scale,ox:Math.round(originX*sharp),oy:Math.round(originY*sharp)};
    // Com a câmera parada, só o disco, as divisórias e a esfera mudam.
    const fixed=camera===initialView;
    const fit=[width,height,scale,place.ox,place.oy].join();
    if(fixed&&fit!==layout){layers={};layout=fit}
    const inView=([x1,y1,x2,y2])=>{
      const size=scale*zoom,x=place.ox+camera.x*scale,y=place.oy+camera.y*scale;
      return x+x2*size>0&&y+y2*size>0&&x+x1*size<width&&y+y1*size<height;
    };
    // No zoom, o lançador é uma imagem que acompanha a câmera e se atualiza a cada poucos quadros.
    const follow=(front,push,area)=>{
      if(!inView(area))return;
      const pose=tubePose(k,v,yaw),name=front?'frente':'fundo',size=Math.min(scale*zoom,3);
      let sprite=sprites[name];
      if(!sprite||sprite.spin!==spin.start||sprite.flip!==pose.flip||++sprite.age>=6){
        const image=sprite?.image??document.createElement('canvas');
        const w=Math.ceil(570*2.4*scale),h=Math.ceil(200*2.4*scale);
        if(image.width!==w||image.height!==h){image.width=w;image.height=h}
        const g=image.getContext('2d');
        g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);
        g.setTransform(size,0,0,size,40*size,100*size);
        launcher(g,k,v,push,front,yaw,true);
        // As duas metades se renovam em quadros alternados.
        sprite=sprites[name]={image,size,L:pose.L,flip:pose.flip,spin:spin.start,age:sprite?.spin===spin.start&&sprite.flip===pose.flip?0:front?3:0};
      }
      c.save();c.translate(...pose.origin);c.rotate(pose.angle);c.scale(pose.L/sprite.L/sprite.size,1/sprite.size);
      c.drawImage(sprite.image,-40*sprite.size,-100*sprite.size);c.restore();
    };
    const piece=(name,key,area,paint)=>{
      if(!inView(area))return;
      if(!fixed)return paint(c);
      const {image,x,y}=keep(name,key,area,place,paint);
      c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(image,x,y);c.restore();
    };
    c.setTransform(1,0,0,1,0,0);
    c.clearRect(0,0,width,height);
    c.setTransform(scale,0,0,scale,place.ox,place.oy);
    const v=Math.sqrt(1-k*k);
    const side=sin(ball),depth=-cos(ball);
    c.save();
    c.translate(camera.x,camera.y);
    c.scale(zoom,zoom);
    piece('base',0,[-620,-420,620,620],g=>cabinet(g,k,v));
    c.save();c.scale(1,k);c.rotate(yaw);
    c.save();c.rotate(pos.angle);c.drawImage(plate,-500,-500,1000,1000);c.restore();
    piece('aro',0,[-500,-390,500,390],g=>{
      g.save();if(fixed)g.scale(1,k);g.drawImage(still,-500,-500,1000,1000);g.restore();
    });
    if(spin&&!reduced&&now<spin.end){
      // As luzes do aro correm enquanto a roda gira.
      const beat=Math.floor(now/90);
      for(let i=0;i<60;i++)if((i-beat)%4===0){
        const a=i*tau/60;
        stamp(c,glowArt(),461.5*sin(a),-461.5*cos(a),25);
      }
    }
    if(spin && now>=spin.end-820){
      const half=Math.PI/slots.length;
      c.rotate(pos.angle+(spin.slot+.5)*2*half-Math.PI/2);
      c.beginPath();c.moveTo(0,0);c.arc(0,0,397,-half,half);c.closePath();
      // Soma luz à casa, sem apagar a cor do nome.
      c.save();c.globalCompositeOperation='lighter';c.fillStyle='#ffc8501c';c.fill();c.restore();
      c.strokeStyle='#fff4b3';c.lineWidth=4;c.stroke();
    }
    c.restore();
    const step=tau/slots.length;
    const edges=slots.map((_,j)=>angle+step*j);
    frets(c,edges,k,v);
    piece('arvore',0,[-125,-200,125,125],g=>{g.save();g.scale(.92,.92);tree(g,k,v);g.restore()});
    // A mola para de ser refeita quando a vibração já não aparece.
    const push=Math.round(press*400)/400;
    const ends=[[40,-60],[40,60],[500,-60],[500,60]].map(([u,l])=>railPoint(k,v,yaw)(u,0,l));
    const tube=fixed?[-80,60,500,560]:[Math.min(...ends.map(p=>p[0]))-45,Math.min(...ends.map(p=>p[1]))-45,Math.max(...ends.map(p=>p[0]))+45,Math.max(...ends.map(p=>p[1]))+45];
    if(camera.moving)follow(false,push,tube);
    else piece('mola',push,tube,g=>launcher(g,k,v,push,false,yaw));
    const project=railPoint(k,v,yaw);
    const radius=Math.min(18,Math.max(12,870/(slots.length||1)));
    const [x,y]=rail>0?project(rail):[r*side,k*r*depth-v*radius];
    if(spin&&rail===0&&r>408&&!reduced){
      for(let j=1;j<5;j++){
        const past=viewPose(spin,slots.length,now-j*3);
        if(past.rail>0)break;
        c.globalAlpha=.18*(1-j/8);
        circle(c,radius,'#fff9dc',null,0,r*sin(past.ball),-k*r*cos(past.ball)-v*radius);
      }
      c.globalAlpha=1;
    }
    pearl(c,x,y,radius,z);
    // A divisória que está na frente da esfera cobre a base dela.
    if(rail===0&&r<400&&z<6){
      const front=edges.filter(a=>cos(a-ball)>cos(step*1.1)&&-cos(a)>depth+.01);
      if(front.length)frets(c,front,k,v);
    }
    if(camera.moving)follow(true,push,tube);
    else piece('vidro',push,tube,g=>launcher(g,k,v,push,true,yaw));
    c.restore();
    return pos;
  };
}
