// Unidades do modelo: segundos, radianos e raio da pista de 394 unidades.
export const MIN_FORCE=20, CHARGE_MS=2000, CHARGE_TIMEOUT=30000;
export const forceAt=ms=>Math.round(MIN_FORCE+(100-MIN_FORCE)*Math.max(0,Math.min(1,ms/CHARGE_MS)));
export const compression=force=>(force-MIN_FORCE)/(100-MIN_FORCE);
const turn=2*Math.PI;
const startAngle=Math.PI+.24;
const ease=x=>x*x*(3-2*x);
const unit=x=>Math.min(1,Math.max(0,x));
const wrap=x=>((x%turn)+turn)%turn;

// Sequência pseudoaleatória da semente. Todas as telas reproduzem o mesmo giro.
function dice(seed){
  let a=seed|0;
  return (min=0,max=1)=>{
    a=a+0x6D2B79F5|0;
    let t=Math.imul(a^a>>>15,1|a);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return min+(max-min)*((t^t>>>14)>>>0)/4294967296;
  };
}

// Como a esfera termina. Cada salto tem duração, deslocamento em relação à roda
// (negativo volta) e desvio radial. A altura vem da duração, pela mesma gravidade.
//   manso    perde velocidade na borda e entra devagar, sem pular
//   curto    bate, quica e para perto
//   passeio  salta por várias pessoas antes de parar
//   volta    bate em uma divisória e é levada para trás pela roda
//   quase    para na casa vizinha, sobe na divisória e tomba para a casa final
function ending(strength,roll){
  const odds={manso:.32-.16*strength,curto:.22,passeio:.14+.12*strength,volta:.12+.1*strength,quase:.18};
  let pick=roll(0,Object.values(odds).reduce((x,y)=>x+y)),kind;
  for(const k in odds){kind=k;if((pick-=odds[k])<0)break}
  const hops=[],hop=(len,move,out=0)=>hops.push({len,move,out,lean:roll(-1,1)});
  let threshold=roll(1.5,1.9),fall=roll(.5,.8),entry=threshold*roll(.7,1),tip=0;
  if(kind==='manso'){
    // Na borda, a esfera quase acompanha a roda antes de entrar.
    threshold=roll(1.05,1.35);fall=roll(1.6,2.3);entry=roll(-.12,.2);
    hop(roll(.13,.19),roll(.02,.12));
  }else if(kind==='curto'){
    hop(roll(.28,.44),roll(.15,.6),roll(-14,16));
    hop(roll(.18,.27),roll(-.1,.14),roll(-6,6));
    if(roll()<.6)hop(roll(.11,.16),0);
  }else if(kind==='passeio'){
    let len=roll(.4,.52),speed=roll(1.7,2.5);
    for(let i=Math.floor(roll(4,7));i>0;i--){
      hop(len,speed*len,roll(-22,32)*len/.45);
      len=Math.max(.12,len*roll(.68,.98));speed*=roll(.6,.92);
    }
    hop(.12,0);
  }else if(kind==='volta'){
    // Às vezes avança antes de voltar. Com mais força, o recuo é maior.
    if(roll()<.6)hop(roll(.32,.48),roll(.3,.85),roll(-10,28));
    hop(roll(.36,.5)+.08*strength,-roll(.35,.75)-.35*strength*roll(),roll(-16,24));
    if(roll()<.6)hop(roll(.22,.32),-roll(.08,.3),roll(-8,8));
    hop(roll(.13,.19),0);
  }else{
    if(roll()<.5)hop(roll(.34,.48),roll(.3,.9),roll(-12,26));
    hop(roll(.24,.36),roll(-.15,.4),roll(-6,10));
    hop(roll(.13,.18),0);
    tip=roll()<.5?-1:1;
    hop(roll(.85,1.3),0);
    hop(roll(.12,.17),0);
  }
  return {kind,threshold,fall,entry,hops,tip};
}

// A mola transfere energia à esfera. Com arrasto proporcional à velocidade,
// a esfera abandona a parede quando a velocidade angular cai até o limiar.
let known=null;
export function flight(power,seed){
  if(known?.power!==power||known.seed!==seed)known={power,seed,path:trace(power,seed)};
  return known.path;
}
function trace(power,seed){
  const strength=compression(power),roll=dice(seed);
  const extension=205+strength*68;
  const velocity=(5.6+7.6*strength)*roll(.975,1.025);
  const drag=roll(.34,.38);
  const end=ending(strength,roll),{threshold,fall,entry,hops}=end;
  const launch=extension*2/(velocity*394);
  const leave=launch+Math.log(velocity/threshold)/drag;
  const hit=leave+fall;
  const run=(velocity-threshold)/drag+fall*(threshold+entry)/2;
  const slip=hops.reduce((sum,h)=>sum+h.move,0);
  const settle=hit+hops.reduce((sum,h)=>sum+h.len,0);
  const duration=settle+1.45;
  // Divide pela fração percorrida até o toque para que a semente cubra a roda por igual.
  const covered=1-(1-hit/duration)**2;
  const rotor=turn*(.95+.35*strength+seed/2**31)/covered;
  const alignment=startAngle+run+slip+rotor*covered;
  return {...end,extension,velocity,drag,launch,leave,hit,run,slip,settle,rotor,duration,alignment};
}

export function landingSlot(power,seed,n) {
  return Math.floor(wrap(flight(power,seed).alignment)*n/turn)%n;
}

// Percurso relativo à roda, da primeira batida até a casa sorteada (zero).
function tumble({hops,slip,tip},step,time){
  const crossing=tip&&step<.45;
  let start=0,from=-slip,sum=-slip,crossed=!crossing,out=0,z=0,impacts=1;
  for(let i=0;i<hops.length;i++){
    const {len,move,out:wide,lean}=hops[i];
    const climbing=tip&&i===hops.length-2;
    sum+=move;
    if(climbing)crossed=true;
    // As quedas acontecem dentro de uma casa, nunca sobre a divisória.
    let to=Math.round(sum/step)*step+(crossed?0:-tip*step);
    if(i<hops.length-1&&!climbing)to+=lean*Math.min(.24*step,.06);
    if(time<start+len){
      const u=unit((time-start)/len);
      if(climbing&&crossing){
        // Sobe, hesita no alto da divisória e tomba.
        const w=2*u-1,x=.5+.5*w*(.25+.75*w*w);
        z=11*(1-(2*x-1)**2);
        return {at:from+(to-from)*x,out,z,impacts};
      }
      if(!climbing)z=410*len*len*u*(1-u);
      return {at:from+(to-from)*(climbing?ease(u):u),out:wide*Math.sin(Math.PI*u),z,impacts};
    }
    start+=len;from=to;
    if(!climbing||crossing)impacts++;
  }
  return {at:0,out,z,impacts};
}

export function motion(spin,n,now,charge=0) {
  if(!spin)return {angle:0,ball:startAngle,r:394,z:0,rail:205+68*charge,compression:charge};
  const power=spin.power??60;
  const path=flight(power,spin.seed);
  const {kind,extension,velocity,drag,threshold,entry,launch,leave,fall,hit,run,slip,settle,rotor,duration,alignment}=path;
  const t=duration*unit((now-spin.start)/(spin.end-spin.start));
  const step=turn/Math.max(1,n),landing=(spin.slot+.5)*step;
  // A fase da roda absorve as restrições do jogo antes da entrada nas casas.
  const correction=wrap(landing-alignment+Math.PI)-Math.PI;
  const angleAt=s=>-rotor*(1-(1-unit(s/duration))**2)-correction*ease(unit(s/hit));
  const angle=angleAt(t);
  const f=unit(t/launch);
  const rail=extension*(1-f*f);
  // Livre da esfera, a mola passa do ponto de repouso e vibra até parar.
  const free=t-launch*Math.sqrt(Math.max(0,1-205/extension));
  const press=free<0?(rail-205)/68:-.2*(.35+.65*compression(power))*Math.exp(-7*free)*Math.sin(42*free);
  const dt=t-hit;
  let ball,r,z=0,impacts=0;
  if(dt<0){
    const down=Math.max(0,t-leave),u=unit(down/fall);
    ball=startAngle+velocity*(1-Math.exp(-drag*Math.max(0,Math.min(t,leave)-launch)))/drag
      +threshold*down+(entry-threshold)*down*down/(2*fall);
    // No final manso, a esfera corre pela borda das casas antes de entrar.
    r=kind==='manso'?394-27*ease(unit(u/.84))-30*ease(unit((u-.84)/.16)):394-57*ease(u);
  }else{
    const local=tumble(path,step,dt),rest=Math.max(0,t-settle);
    // Dentro da casa, ainda balança um pouco entre as duas divisórias.
    const sway=Math.min(step*.24,.05)*Math.exp(-3.4*rest)*Math.sin(13*rest);
    ball=startAngle+run+slip+(angle-angleAt(hit))+local.at+sway;
    r=337+local.out-9*Math.exp(-4*rest)*Math.sin(12*rest);
    z=local.z;impacts=local.impacts;
  }
  return {angle,ball,r,z,rail,compression:press,hitTime:dt,impacts,phase:t/duration};
}
