// Materiais calculados pela reflexão de um estúdio imaginário: luz grande em cima à esquerda,
// faixa clara à direita, horizonte escuro e piso quente. Eixos: x direita, h altura, z frente.
export const VIEW_K=.768, VIEW_V=Math.sqrt(1-VIEW_K*VIEW_K);
const limit=t=>Math.max(0,Math.min(1,t));
const soft=t=>limit(t)**2*(3-2*limit(t));
const bump=t=>Math.exp(-t*t);
export function studio(x,h,z){
  return limit(.13+.42*soft((h+.1)/1.05)-.16*bump((h-.02)/.17)+.27*soft((-h-.12)/.8)
    +.95*bump((x+.46)/.27)*bump((h-.7)/.3)
    +.5*bump((x-.74)/.15)*soft((h+.15)/.5)
    +.16*bump((z+.75)/.25)*soft(h*2));
}
// Reflete a direção da câmera em uma normal do mundo.
export function mirror(x,h,z,k=VIEW_K,v=VIEW_V){
  const d=2*(h*k+z*v);
  return studio(d*x,d*h-k,d*z-v);
}
// Normal medida na tela (y para baixo, d na direção da câmera).
export function screenMirror(x,y,d,k=VIEW_K,v=VIEW_V){
  return mirror(x,-y*v+k*d,y*k+v*d,k,v);
}
const hex=list=>list.map(s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)));
export const GOLD=hex(['#1c0a02','#5f310a','#b87a24','#eebb55','#ffe9a6','#fffdf0']);
export const STEEL=hex(['#07090c','#2b3239','#76828d','#bcc7d0','#eef4f8','#ffffff']);
export const WOOD=hex(['#0d0402','#2a0e06','#51200d','#74351a','#9a5229','#d99a68']);
export const LACQUER=hex(['#0c0102','#2b0407','#5a0a11','#8a141d','#b5303a','#e98f86']);
export function mix(ramp,t){
  const p=limit(t)*(ramp.length-1),i=Math.min(ramp.length-2,Math.floor(p)),f=p-i;
  return ramp[i].map((a,j)=>Math.round(a+(ramp[i+1][j]-a)*f));
}
export const tone=(ramp,t)=>'rgb('+mix(ramp,t).join(',')+')';

// Peça torneada: cada anel recebe o brilho correspondente à sua inclinação.
export function lathe(c,r1,r2,slope,ramp,gain=1){
  const step=.8,stops=56;
  for(let r=r1;r<r2;r+=step){
    const s=slope((r-r1)/(r2-r1)),up=Math.cos(s),out=Math.sin(s);
    let paint;
    if(c.createConicGradient){
      paint=c.createConicGradient(0,0,0);
      for(let i=0;i<=stops;i++){
        const a=i/stops*2*Math.PI;
        paint.addColorStop(i/stops,tone(ramp,gain*mirror(out*Math.cos(a),up,out*Math.sin(a))));
      }
    }else{
      paint=c.createLinearGradient(-r2,-r2,r2,r2);
      for(let i=0;i<=8;i++)paint.addColorStop(i/8,tone(ramp,gain*mirror(out*(i/4-1)*.7,up,out*(i/4-1)*.7)));
    }
    c.beginPath();c.arc(0,0,Math.min(r2,r+step/2),0,2*Math.PI);
    c.lineWidth=step+.5;c.strokeStyle=paint;c.stroke();
  }
}
export const bead=u=>Math.asin(Math.max(-1,Math.min(1,2*u-1)))*.92;

// Esfera calculada ponto a ponto e guardada como imagem.
export function orb(shade,size=192){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d'),image=c.createImageData(size,size),data=image.data;
  const r=size/2;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=(i+.5-r)/(r-1),y=(j+.5-r)/(r-1),q=x*x+y*y;
    if(q>1.03)continue;
    const d=Math.sqrt(Math.max(0,1-q)),p=4*(j*size+i);
    const rgb=shade(x,y,d);
    data[p]=rgb[0];data[p+1]=rgb[1];data[p+2]=rgb[2];
    data[p+3]=255*limit((1-Math.sqrt(q))*(r-1)+.5);
  }
  c.putImageData(image,0,0);
  return canvas;
}
const LIGHT=[-.48,-.66,.58];
const lamp=(x,y,d)=>Math.max(0,x*LIGHT[0]+y*LIGHT[1]+d*LIGHT[2]);
// Reflexo de janela com quatro vidros, típico de peças muito polidas.
function pane(x,y,d){
  const u=2*d*x+.72,w=2*d*y+.8;
  const edge=(t,m)=>soft((m-Math.abs(t))/.09);
  return edge(u,.27)*edge(w,.23)*(1-.4*bump(u/.03))*(1-.4*bump(w/.03));
}
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const times=(a,t)=>a.map(v=>v*t);
export const pearlShade=(x,y,d)=>{
  const lit=lamp(x,y,d),rim=(1-d)**3;
  const glow=.33+.78*lit**.8;
  let color=times([255,247,231],glow);
  // Luz quente que volta do latão e da madeira.
  color=add(color,times([150,88,34],Math.max(0,y*.85+x*.2)**1.6*.8));
  color=add(color,times([196,160,112],rim*(.25+screenMirror(x,y,d)*.7)));
  return add(color,times([255,255,255],pane(x,y,d)*.9+.12*screenMirror(x,y,d)**3));
};
export const gemShade=(deep,body)=>(x,y,d)=>{
  const lit=lamp(x,y,d),through=Math.max(0,-(x*LIGHT[0]+y*LIGHT[1]))*d;
  let color=times(deep,.35+.5*d);
  color=add(color,times(body,.75*lit**1.4+.5*through**1.3));
  color=add(color,times([255,214,190],.36*(1-d)**2.6*(.3+screenMirror(x,y,d))));
  return add(color,times([255,250,244],pane(x,y,d)+.15*screenMirror(x,y,d)**4));
};
export const metalShade=ramp=>(x,y,d)=>
  add(times(mix(ramp,.08+1.02*screenMirror(x,y,d)),.72+.35*d),times([255,255,250],pane(x,y,d)*.5));
export const bulbShade=(x,y,d)=>{
  const core=bump(Math.hypot(x,y+.05)/.62);
  return add(add([226,120,24],times([40,120,150],core)),times([255,250,230],.35*core+pane(x,y,d)*.5));
};
