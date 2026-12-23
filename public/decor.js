import {sphere, halo, flake, circle, brass} from './wheel.js';

export function background(canvas,w,h,dpr) {
  const scale=Math.min(2,dpr);
  canvas.width=w*scale;canvas.height=h*scale;
  const c=canvas.getContext('2d');
  c.scale(scale,scale);
  let seed=1011;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const size=Math.min(1.2,w/1320);
  const glow=c.createRadialGradient(w/2,h*.46,0,w/2,h*.46,Math.max(w*.64,h*.74));
  glow.addColorStop(0,'#185349');glow.addColorStop(.39,'#0b392f');glow.addColorStop(1,'#021510');
  c.fillStyle=glow;c.fillRect(0,0,w,h);
  const grain=document.createElement('canvas');grain.width=grain.height=225;
  const g=grain.getContext('2d');
  for(let i=0;i<17500;i++){
    g.fillStyle=rand()>.52?'#fff1':'#0003';g.fillRect(rand()*225,rand()*225,1,1);
  }
  c.globalAlpha=.24;c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,w,h);c.globalAlpha=1;
  for(let i=0;i<w*h/2900;i++){
    const x=w*rand(),y=h*rand(),r=rand()**4;
    c.globalAlpha=.24+.6*rand();
    if(i%9===0)halo(c,x,y,7+23*r,['#ffc45d33','#fcc65d14','#ffc55700']);
    else if(i%12===0){
      c.save();c.translate(x,y);const a=3+6*r;
      c.beginPath();c.moveTo(0,-a);c.quadraticCurveTo(0,0,a*.72,0);c.quadraticCurveTo(0,0,0,a);
      c.quadraticCurveTo(0,0,-a*.72,0);c.quadraticCurveTo(0,0,0,-a);
      c.fillStyle='#ffdc8d';c.fill();c.restore();
    }else circle(c,.48+r*1.45,rand()>.6?'#f5cf76':'#e0fff6a6',null,0,x,y);
  }
  c.globalAlpha=1;
  function pine(x,y,length,angle,depth) {
    c.save();c.translate(x,y);c.rotate(angle);
    c.strokeStyle='#35210f';c.lineWidth=depth?5:2;
    c.beginPath();c.moveTo(0,0);c.lineTo(length,0);c.stroke();
    if(depth){
      for(let i=0;i<12;i++){
        pine(length*i/13,0,(.49-i*.019)*length,(i%2?1:-1)*(.45+rand()*.4),false);
      }
    }
    const colors=['#021b16','#123c2b','#28523b','#154632','#042f22','#45714a','#79935b'];
    for(let i=0;i<length*2;i++){
      const pos=i/2;
      const reach=(18+rand()*35)*(1-.45*pos/length);
      const dy=(rand()>.5?-1:1)*reach*(.15+rand()*.74);
      c.strokeStyle=colors[Math.floor(rand()**1.55*colors.length)];
      c.globalAlpha=.3+rand()*.67;c.lineWidth=.65+rand()*1.3;
      c.beginPath();c.moveTo(pos,rand()*5);
      c.quadraticCurveTo(pos+reach*.43,dy*.66,pos+reach,dy);c.stroke();
    }
    c.restore();
  }
  function ornament(x,y,r,red) {
    c.save();c.translate(x,y);
    const gold=brass(c,r);
    c.fillStyle=gold;c.fillRect(-.8,-y,1.6,y-r);
    c.strokeStyle='#e3b058';c.lineWidth=2;
    circle(c,r*.115,null,gold,2,0,-r*1.22);
    c.fillRect(-.19*r,-r*1.17,.38*r,r*.23);
    for(let j=-2;j<=2;j++){c.fillStyle='#6b370e';c.fillRect(j*r*.072,-r*1.12,1,r*.13)}
    sphere(c,0,0,r,red?['#ffa099','#e23632','#b90e21','#6d0615','#340506','#81101a']:
      ['#fffad5','#ffd573','#d99d34','#9e6215','#71360d','#c08e42']);
    for(let j=0;j<r*r*.75;j++){
      const a=rand()*6.283,d=Math.sqrt(rand())*r;
      circle(c,rand()*.8,rand()>.4?'#ffecaf54':'#50000d4f',null,0,d*Math.cos(a),d*Math.sin(a));
    }
    if(red){
      c.save();c.rotate(-.24);c.translate(r*.1,r*.08);
      flake(c,r*.60,'#ffda84');c.restore();
    }
    c.restore();
  }
  for(let side=0;side<2;side++) {
    c.save();
    if(side){c.translate(w,0);c.scale(-1,1)}
    c.scale(size,size);
    ornament(87,side?235:211,41,true);
    ornament(183,side?125:142,25,false);
    pine(-18,-22,253,1.44,true);
    pine(-30,-26,296,.067,true);
    pine(-28,-38,200,.61,true);
    for(let i=0;i<18;i++){
      let x=rand()*300,y=rand()*67;
      if(i%2){x=rand()*50;y=rand()*240}
      halo(c,x,y,32,['#fff9b5','#ffba2f50','#ff980000']);
      circle(c,2+rand()*2.8,'#fff9cf',null,0,x,y);
    }
    c.restore();
  }
}
