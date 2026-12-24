import {compression, forceAt, MIN_FORCE, CHARGE_TIMEOUT} from './physics.js';
import {phrase,announcements} from './phrases.js';
import {background} from './decor.js';
import {SHARP_MS,createWheel} from './wheel.js';

const $ = id=>document.getElementById(id);
const panel=document.querySelector('aside');
const demo=window.preview;
const admin=!!demo || location.pathname.startsWith('/admin');
const arena=$('arena');
const draw=createWheel($('wheel'),arena);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let state, offset=0, frame, busy=false, dirty=false, connected=false, logged=false;
let finger=null,holding=0,holdFrame,pressId,remoteError='',releasePower=MIN_FORCE;
let lastScreen=null;
let releasing=false;
let charging=null,family=[],lastChargeTime=-1;
let audio, muted=false, lastTick=-1, lastHit=-1, lastResult=0, lastCard=0;
const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const reais=cents=>money.format(cents/100);
let editorBase=null,playerRows=[];
function stakeCents(){
  const match=/^(\d+)(?:[,.](\d{1,2}))?$/.exec($('stake').value.trim());
  if(!match)return NaN;
  return Number(match[1])*100+Number((match[2]||'').padEnd(2,'0'));
}
function additions(){
  const names=$('names').value.split(/[,;\n]/).map(n=>n.trim()).filter(Boolean);
  const people=names.filter(n=>!/^anjo$/i.test(n));
  return {people,angels:Number($('quantity').value)+names.length-people.length};
}
function estimate(){
  const count=playerRows.filter(row=>!row.removed).length+additions().people.length;
  const cents=stakeCents();
  $('estimate').textContent=Number.isSafeInteger(cents)?
    count+' '+(count===1?'pessoa':'pessoas')+' · Pote de '+reais(cents*count):'Informe um valor como 10,00.';
}
function searchRoster(){
  const fold=v=>v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const filter=fold($('findPlayer').value.trim());
  for(const row of playerRows)row.el.hidden=!fold(row.input.value).includes(filter);
}
function loadEditor(){
  editorBase=state;
  const activeGame=!!(state.round||state.spin);
  $('roster').hidden=!activeGame;
  $('family').hidden=$('clear').hidden=activeGame;
  $('namesLabel').textContent=activeGame?'Adicionar participantes':'Participantes';
  $('names').value=activeGame?'':state.players.join('\n');
  $('names').rows=activeGame?2:6;
  $('quantity').value=state.availableAngels;
  $('stake').value=(state.cents/100).toFixed(2).replace('.',',');
  $('findPlayer').value='';
  playerRows=activeGame?state.players.map((name,index)=>{
    const el=document.createElement('div'),input=document.createElement('input');
    const status=document.createElement('span'),remove=document.createElement('button');
    const row={el,input,index,removed:false};
    input.value=name;input.maxLength=32;input.required=true;
    input.setAttribute('aria-label','Nome de '+name);
    status.textContent=state.out.includes(name)?'Saiu':'Em jogo';
    remove.type='button';
    function show(){
      input.readOnly=row.removed;
      el.classList.toggle('removed',row.removed);
      remove.textContent=row.removed?'Manter':'Remover';
      remove.setAttribute('aria-label',remove.textContent+' '+input.value);
    }
    remove.onclick=()=>{row.removed=!row.removed;show();markDirty()};
    show();el.append(input,status,remove);
    return row;
  }):[];
  $('rows').replaceChildren(...playerRows.map(row=>row.el));
  dirty=false;
  estimate();
}
function markDirty(){
  dirty=true;
  $('message').textContent='';
  estimate();
  refresh();
}
function conflict(){
  return dirty&&editorBase&&(
    JSON.stringify(editorBase.players)!==JSON.stringify(state.players)
    ||editorBase.cents!==state.cents||editorBase.initialAngels!==state.initialAngels
    ||(!editorBase.round&&!editorBase.spin&&(state.round||state.spin))
  );
}
function saveRoster(e){
  e.preventDefault();
  if(conflict())return;
  const {people,angels}=additions(),cents=stakeCents();
  if(!Number.isSafeInteger(cents)){
    $('message').textContent='Informe um valor em reais, como 10,00.';
    $('stake').focus();return;
  }
  if(!editorBase.round&&!editorBase.spin){
    if(!people.length&&!confirm('Remover todos os participantes?'))return;
    command({type:'setup',names:people,angels,cents});
    return;
  }
  const removed=playerRows.filter(row=>row.removed).map(row=>editorBase.players[row.index]);
  if(removed.length&&!confirm('Retirar do jogo e descontar do pote?\n'+removed.join(', ')))return;
  const entries=playerRows.filter(row=>!row.removed).map(row=>({index:row.index,name:row.input.value}));
  entries.push(...people.map(name=>({index:null,name})));
  // Um retorno que ocorreu enquanto o organizador escrevia já consumiu uma ficha.
  const remaining=Math.max(0,angels+state.availableAngels-editorBase.availableAngels);
  command({type:'edit',entries,angels:remaining,cents});
}

function sound(frequency, length, volume, start=0, end=frequency) {
  // Com o áudio bloqueado, os sons se acumulariam e tocariam todos juntos depois.
  if(audio?.state!=='running'||muted)return;
  const t=audio.currentTime+start;
  const osc=audio.createOscillator(),gain=audio.createGain();
  osc.frequency.setValueAtTime(frequency,t);
  osc.frequency.exponentialRampToValueAtTime(end,t+length);
  gain.gain.setValueAtTime(.001,t);
  gain.gain.linearRampToValueAtTime(volume,t+.004);
  gain.gain.exponentialRampToValueAtTime(.0001,t+length);
  osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+length);
}
// Festa para quem ganha o pote e para quem volta com um Anjo.
const fanfare=()=>[523,784,1046,1318,1568].forEach((f,i)=>sound(f,.9,.09,i*.16));
const audible=()=>!muted&&audio?.state==='running';
function paintSound(){
  const on=audible();
  $('mute').querySelector('use').setAttribute('href',on?'#sound':'#silent');
  $('mute').ariaLabel=$('mute').title=on?'Desativar som':'Ativar som';
}
// O som já vem ligado, mas o navegador só o libera depois de um toque, clique ou tecla.
async function unlockSound(){
  if(muted||audio?.state==='running'||!window.AudioContext)return;
  if(!audio){
    audio=new AudioContext();
    audio.onstatechange=paintSound;
  }
  await audio.resume().catch(()=>{});
}
for(const gesture of ['pointerdown','pointerup','click','keydown'])
  document.addEventListener(gesture,e=>{if(!$('mute').contains(e.target))unlockSound()},true);
$('mute').onclick=async()=>{
  muted=audible();
  await unlockSound();
  paintSound();
  sound(660,.22,.09);
};
unlockSound();
// Dois jeitos de sortear: 'roleta' mostra a roda e usa a barra de espaço ou o botão Bluetooth.
// 'controle' mostra só o botão, para o celular de quem organiza.
function remoteMode(){
  if(!admin||!logged)return '';
  return {'#controle':'controle','#roleta':'roleta'}[location.hash]??'';
}
let shownMode='';
function showMode(){
  const enabled=remoteMode();
  if(enabled!==shownMode && finger!==null)cancelPress();
  shownMode=enabled;
  remoteError='';
  document.body.classList.toggle('controlling',!!enabled);
  if(!enabled)document.body.classList.remove('watching');
  $('remote').hidden=enabled!=='controle';
  paintRemote();
  animate();
}
function paintForce(power){
  $('power').textContent=power+'%';
  $('gauge').setAttribute('stroke-dashoffset',100-power);
  $('launch').classList.toggle('max',power===100);
}
function paintRemote(){
  if(!state||!remoteMode())return;
  const {spin,winner,last}=state;
  const viewing=!!(spin||winner)||remoteMode()==='roleta';
  document.body.classList.toggle('watching',viewing);
  if(viewing&&state!==lastScreen)window.scrollTo(0,0);
  lastScreen=state;
  const blocked=busy||!connected||!!spin||!!winner||dirty||state.players.length-state.out.length<2;
  $('launch').disabled=blocked;
  if(finger!==null)return;
  const finished=spin&&Date.now()+offset>=spin.end;
  const value=finished?state.slots[spin.slot]??'Anjo':null;
  $('pressLabel').textContent=winner?'Fim':spin?finished?'Saiu!':'Girando':busy?'Enviando…':connected?'Segure':'Aguarde';
  $('remoteStatus').textContent=!connected?'Reconectando…':winner?winner+' ganhou o pote!':
    finished?value:spin?'Olhe para a roleta!':remoteError||'Segure para carregar a mola';
  $('instruction').textContent=winner?'Volte ao painel para recomeçar':spin?'Aguarde o fim do giro':
    last?.returned?last.returned+' voltou! Solte para lançar.':
    last?.lost?'Vez de '+last.lost+' · Solte para lançar':'Solte para lançar';
  paintForce(spin?.power??(busy?releasePower:MIN_FORCE));
}
function signal(active,id){
  if(demo)return;
  // O carregamento é efêmero e não altera a revisão persistida da partida.
  request('/charge',{active,id,revision:state.revision}).catch(()=>{});
}
function holdTick(){
  if(finger===null)return;
  const elapsed=performance.now()-holding;
  if(elapsed>CHARGE_TIMEOUT){cancelPress();return}
  const power=forceAt(elapsed);
  paintForce(power);
  if(power===100)$('remoteStatus').textContent='Força máxima!';

  holdFrame=requestAnimationFrame(holdTick);
}
function startPress(id){
  if(finger!==null||!remoteMode()||$('launch').disabled||!state)return;
  closeCard();
  remoteError='';
  holding=performance.now();finger=id;pressId=String(Date.now());
  $('launch').classList.add('charging');
  $('pressLabel').textContent='Solte!';
  $('remoteStatus').textContent='Carregando a mola…';
  $('instruction').textContent='Solte para lançar';
  signal(true,pressId);
  if(remoteMode()==='roleta')animate();
  holdTick();
}
function finishPress(id,launch){
  if(finger===null||finger!==id)return;
  const ms=performance.now()-holding;
  finger=null;cancelAnimationFrame(holdFrame);
  $('launch').classList.remove('charging');
  if(launch&&ms<=CHARGE_TIMEOUT&&connected&&!state.spin&&!busy&&remoteMode()){
    releasePower=forceAt(ms);releasing=true;
    command({type:'spin',power:releasePower});
  }else{
    signal(false,pressId);
    paintRemote();
    animate();
  }
}
function cancelPress(){finishPress(finger,false)}
const trigger=$('launch');
trigger.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary||finger!==null)return;
  e.preventDefault();
  trigger.setPointerCapture(e.pointerId);
  startPress(e.pointerId);
};
trigger.onpointerup=e=>finishPress(e.pointerId,true);
trigger.onpointercancel=trigger.onlostpointercapture=e=>finishPress(e.pointerId,false);
trigger.oncontextmenu=e=>e.preventDefault();
// O teste usa a mesma curva do sorteio, sem enviar carga nem comandos ao servidor.
const buttonTest=$('buttonTest');
let testStart=null,testFrame;
function resetTest(message='Aguardando o primeiro aperto'){
  cancelAnimationFrame(testFrame);
  testStart=null;
  $('testGauge').value=0;
  $('testPower').textContent='—';
  $('testStatus').textContent=message;
}
function measureButton(released=false){
  if(testStart===null)return;
  const ms=performance.now()-testStart;
  if(ms>CHARGE_TIMEOUT){resetTest('Tempo esgotado. Solte e tente de novo.');return}
  const power=forceAt(ms);
  $('testGauge').value=power;
  $('testPower').textContent=power+'%';
  if(released){
    cancelAnimationFrame(testFrame);
    testStart=null;
    $('testStatus').textContent='Soltou em '+(ms/1000).toFixed(2).replace('.',',')+' s';
  }else{
    const status=power===100?'Força máxima! Pode soltar.':'Carregando a mola…';
    if($('testStatus').textContent!==status)$('testStatus').textContent=status;
    testFrame=requestAnimationFrame(()=>measureButton());
  }
}
function cancelInput(){
  if(testStart!==null)resetTest('Teste interrompido. Aperte de novo.');
  cancelPress();
}
function controlKey(e){
  if(e.code==='Space'||e.key===' '||e.key==='Spacebar')return 'Space';
  if(e.code==='Enter')return 'Enter';
}
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey||e.isComposing)return;
  const key=controlKey(e);
  if(buttonTest.open){
    if(key!=='Space')return;
    e.preventDefault();
    if(!e.repeat&&testStart===null){
      testStart=performance.now();
      measureButton();
    }
    return;
  }
  if(!remoteMode())return;
  if(e.key==='Escape'){cancelPress();history.back();return}
  if(key){
    e.preventDefault();if(!e.repeat)startPress(key);
  }
});
window.addEventListener('keyup',e=>{
  const key=controlKey(e);
  if(buttonTest.open){
    if(key==='Space'){e.preventDefault();measureButton(true)}
    return;
  }
  if(!key)return;
  if(remoteMode())e.preventDefault();
  finishPress(key,true);
});
window.addEventListener('blur',cancelInput);
window.addEventListener('pagehide',cancelInput);
window.addEventListener('hashchange',showMode);
// O cartão é de cada aparelho: fecha no X, com um toque, no próximo aperto da mola ou sozinho.
// Quem organiza precisa do botão de volta logo. A tela da roleta segue o tempo do público.
const CARD_DELAY=1800,CARD_MS=22000,ADMIN_CARD_MS=8000;
const cardTime=()=>logged&&remoteMode()!=='roleta'?ADMIN_CARD_MS:CARD_MS;
let cardTimer,cardKey='';
function closeCard(){
  clearTimeout(cardTimer);
  $('result').hidden=true;
}
const sceneUrl=scene=>(demo?'public/img/':'/img/')+scene+'.webp';
const loaded=new Map();
function sceneArt(scene,style='',caption=''){
  const figure=document.createElement('figure'),image=loaded.get(scene)??document.createElement('img');
  figure.className=style;
  image.alt='';if(!loaded.has(scene))image.src=sceneUrl(scene);
  figure.append(image);
  if(caption){
    const text=document.createElement('figcaption');
    text.textContent=caption;figure.append(text);
  }
  return figure;
}
// Na final, dois personagens diferentes: um feliz da vida e outro inconsolável.
function finalScenes(winner){
  const pick=[...winner].reduce((sum,letter)=>sum+letter.codePointAt(0),0)%3;
  return ['feliz-'+(pick+1),'triste-'+((pick+1)%3+1)];
}
function reveal([pre,name,detail],figures,style=''){
  clearTimeout(cardTimer);
  $('intro').textContent=pre;$('chosen').textContent=name;$('detail').textContent=detail;
  $('scenes').replaceChildren(...figures);
  $('result').className=style;
  $('result').hidden=false;
  // A última mensagem fica na tela até alguém fechar.
  $('timer').hidden=style==='win';
  const time=cardTime();
  $('timer').style.animationDuration=time+'ms';
  if(style!=='win')cardTimer=setTimeout(closeCard,time);
}
function revealWinner(winner,loser){
  cardKey='fim:'+winner;
  const [happy,sad]=finalScenes(winner);
  const figures=[sceneArt(happy,'feliz',winner+' levou o pote!')];
  if(loser)figures.push(sceneArt(sad,'triste',loser+' ficou com o chocolate'));
  reveal(['É pra aplaudir de pé!',winner,'Levou o pote de '+reais(state.potCents)+'!'],figures,'win');
}
// Na última rodada, quem sobra na roda é quem ganha.
function outcome({slots,spin,players,out}){
  const name=slots[spin.slot];
  const final=name!==null&&players.length-out.length===2;
  return {name,winner:final?slots.find(other=>other!==null&&other!==name):null};
}
const farewell=(from,name)=>phrase(from.eliminations,name,{angels:from.angels,previous:from.last?.lost});
function showOutcome(from){
  const {name,winner}=outcome(from);
  if(name===null)reveal(['Olha o Anjo aí!',from.out.at(-1),'De volta à disputa pelo pote!'],[sceneArt('anjo')],'rescue');
  else if(winner)revealWinner(winner,name);
  else{
    const message=farewell(from,name);
    reveal(message,[sceneArt(message[3])]);
  }
}
// O destino já é conhecido quando o giro começa, então a cena carrega antes de aparecer.
function preload(from){
  if(typeof Image==='undefined')return;
  const {name,winner}=outcome(from);
  loaded.clear();
  for(const scene of name===null?['anjo']:winner?finalScenes(winner):[farewell(from,name)[3]]){
    const image=new Image();
    image.src=sceneUrl(scene);loaded.set(scene,image);
    // Já deixa a imagem pronta para a tela, para o cartão abrir sem engasgo.
    image.decode?.().catch(()=>{});
  }
}
$('closeResult').onclick=closeCard;
$('card').onclick=closeCard;
// Mostra a força durante o aperto. Fora disso, só aparece se o giro falhar.
function springText(pressure,mode){
  const label=$('springLabel');
  const problem=mode==='roleta'&&!state.spin&&!state.winner?remoteError:'';
  label.hidden=pressure===null&&!problem;
  if(label.hidden)return;
  label.classList.toggle('max',pressure===100);
  label.textContent=pressure===null?problem:pressure===100?'Força máxima! Pode soltar':'Força da mola · '+pressure+'%';
}
let sharpen;
function animate() {
  cancelAnimationFrame(frame);clearTimeout(sharpen);
  if(!state)return;
  const {slots,spin}=state;
  const now=Date.now()+offset;
  // Quem segura o botão vê a própria força na hora. As outras telas seguem o servidor.
  const elapsed=finger!==null?performance.now()-holding:charging?now-charging.start:null;
  const waiting=!spin&&(releasing||elapsed!==null&&elapsed<CHARGE_TIMEOUT);
  const pressure=!waiting?MIN_FORCE:releasing?releasePower:forceAt(elapsed);
  const mode=remoteMode();
  document.body.classList.toggle('focused',!!spin&&now>=spin.end);
  const frozen=reduced.matches&&now<spin?.end;
  const pos=draw(slots,frozen?null:spin,now,compression(pressure),reduced.matches);
  springText(waiting?pressure:null,mode);
  if(!spin){
    if(!muted&&waiting&&Math.floor(pressure/5)!==lastTick) {
      lastTick=Math.floor(pressure/5);
      sound(110+pressure*2.3,.05,.045,0,155);
    }
    if(waiting&&!releasing&&mode!=='controle'&&pressure<100)frame=requestAnimationFrame(animate);
    return;
  }
  if(now>=spin.end){
    const waitCard=reduced.matches?0:CARD_DELAY;
    if(pos?.camera.moving||now<spin.end+waitCard)frame=requestAnimationFrame(animate);
    else if(!reduced.matches&&now<spin.end+SHARP_MS)sharpen=setTimeout(animate,spin.end+SHARP_MS-now);
    if(now>=spin.end+waitCard&&lastCard!==spin.start){lastCard=spin.start;showOutcome(state)}
    if(lastResult!==spin.start){
      lastResult=spin.start;
      paintRemote();
      if(slots[spin.slot]===null)fanfare();
      else [523,659,784,1046].forEach((f,i)=>sound(f,.62,.1,.12*i));
    }
    return;
  }
  if(now>=spin.start&&pos){
    if(pos.rail>0&&lastHit===-1){sound(310,.22,.18,0,60);lastHit=0}
    const tick=Math.floor((pos.angle-pos.ball)*4);
    if(tick!==lastTick&&pos.hitTime<0){sound(580,.032,.035,0,170);lastTick=tick}
    const hit=pos.impacts;
    if(hit && hit!==lastHit){sound(1250,.09,.2/hit,0,360);lastHit=hit}
  }
  frame=requestAnimationFrame(animate);
}

function update(next) {
  if(state && next.revision<state.revision)return;
  if(next.family)family=next.family;
  if(next.now>=lastChargeTime){
    charging=next.charge??null;
    lastChargeTime=next.now;
  }
  if(next.charge&&!(next.spin||next.winner))closeCard();
  if(state && next.revision===state.revision){animate();return}
  if(finger!==null)cancelPress();
  const before=state;
  state=next;
  if(before?.spin&&before.spin.start===next.spin?.start){
    refresh();animate();return;
  }
  const {slots,out,exits,angels,players,round,winner,last,spin}=state;
  $('wheel').ariaLabel='Na roleta, '+slots.map(n=>n??'Anjo').join(', ');
  $('pot').textContent='Pote '+reais(state.potCents);
  $('active').textContent=(players.length-out.length)+' em jogo';
  $('angels').textContent=angels+(angels===1?' anjo':' anjos');
  $('stats').hidden=false;
  $('count').textContent=exits.length;
  $('out').replaceChildren(...exits.map(({name,angel,returned},i)=>{
    const li=document.createElement('li'),num=document.createElement('span');
    num.textContent=String(i+1).padStart(2,'0');
    li.append(num,angel?'Anjo':name);
    if(angel){
      li.className='angel';
      if(returned){const note=document.createElement('small');note.textContent='trouxe '+returned+' de volta';li.append(note)}
    }
    return li;
  }));
  $('empty').hidden=exits.length>0;
  $('empty').textContent=round?'Ninguém fora do jogo':'Aguardando o primeiro sorteio';
  // O cartão continua depois do giro. Desfazer, recomeçar ou girar de novo o retiram.
  if(spin){
    closeCard();
    preload(state);
  }else if(before?.spin){
    if(lastCard!==before.spin.start){lastCard=before.spin.start;showOutcome(before)}
  }else if(before&&before.round!==round)closeCard();
  if(!winner&&!spin)cardKey='';
  $('notice').textContent='';
  if(before?.spin&&!spin&&!reduced.matches)$('wheel').animate?.([{opacity:0},{opacity:1}],{duration:450,easing:'ease-out'});
  lastHit=-1;
  if(winner) {
    if(cardKey!=='fim:'+winner)revealWinner(winner,last?.lost);
    fanfare();
  } else if(!spin && players.length<2) $('notice').textContent='Aguardando participantes';
  else if(!spin && last?.returned) $('notice').textContent='✦ O Anjo trouxe '+last.returned+' de volta!';
  if(admin){
    if(!dirty)loadEditor();
    if(before?.changesPending)$('message').textContent='Alterações aplicadas.';
    refresh();
  }
  animate();
}

function refresh(){
  if(!admin)return;
  $('login').hidden=logged;
  $('controls').hidden=!logged;$('logout').hidden=!logged||!!demo;
  if(!logged&&buttonTest.open)buttonTest.close();
  if(shownMode!==remoteMode())showMode();
  if(!state)return;
  paintRemote();
  const {players,round,spin,winner}=state;
  const lock=busy || !connected || !!spin;
  const remaining=players.length-state.out.length;
  $('spin').disabled=$('spinWheel').disabled=lock||dirty||remaining<2;
  $('spinWheel').textContent=spin?'Girando…':winner?'Jogo encerrado':'Jogar com a roleta na tela';
  $('restart').disabled=$('undo').disabled=lock||dirty||!round;
  for(const el of $('setup').elements)el.disabled=busy||state.changesPending;
  $('save').disabled=busy||!connected||!dirty||state.changesPending||conflict();
  $('discard').hidden=!dirty;
  $('hint').textContent=state.changesPending?'Alterações salvas. Entram em vigor ao fim do giro.':
    conflict()?'A lista mudou em outra tela. Descarte as alterações para recarregar.':
    spin?'Você pode editar agora. As mudanças valem depois deste giro.':
    dirty?'Salve ou descarte as alterações antes de girar.':
    remaining<2?'Inclua mais alguém para continuar ou recomece a partida.':
    players.length===2?'No duelo entre dois inscritos, os Anjos ficam de fora.':
    'O pote inclui quem já saiu. Os Anjos não pagam.';

}
function connection(ok) {
  connected=ok;
  $('connection').hidden=ok;
  if(!ok)cancelPress();
  refresh();
}
async function request(path,data) {
  if(demo)return demo.command(path,data);
  const response=await fetch(path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
  const value=await response.json();
  if(!response.ok){
    if(response.status===401)logged=false;
    throw Error(value.error);
  }
  return value;
}
async function sync() {
  const before=Date.now();
  try {
    const next=await request('/state');
    logged=next.admin;
    if(!state||Date.now()-before<1600)offset=next.now-(before+Date.now())/2;
    update(next);connection(true);
  } catch {connection(false)}
}
async function command(data,path='/command') {
  if(busy)return;
  busy=true;refresh();$('message').textContent='';
  try{
    const next=await request(path,{...data,revision:state?.revision});
    if(path==='/logout'){logged=false;return}
    if(path==='/login'){logged=true;$('password').value=''}
    update(next);
    if(data.type==='setup'||data.type==='edit'){
      loadEditor();
      $('message').textContent=state.changesPending?'Alterações salvas para o fim do giro.':'Alterações salvas.';
    }
  }catch(error){
    $('message').textContent=remoteError=error.message;
    if(data.type==='spin')signal(false,pressId);
    await sync();
  }finally{busy=releasing=false;refresh();if(data.type==='spin')animate()}
}
if(admin){
  panel.hidden=false;
  $('login').onsubmit=e=>{e.preventDefault();command({password:$('password').value},'/login')};
  $('logout').onclick=()=>command({},'/logout');
  $('spin').onclick=()=>{location.hash='controle'};
  $('spinWheel').onclick=()=>{location.hash='roleta'};
  $('tryButton').onclick=()=>{resetTest();buttonTest.showModal()};
  $('closeTest').onclick=()=>buttonTest.close();
  buttonTest.onclose=()=>resetTest();
  $('family').onclick=()=>{
    if(!family.length)return;
    $('names').value=family.join('\n');
    markDirty();
  };
  let sampleIndex=0;
  function sample(){
    const name=state.players[0]||'Maria';
    const previous=state.players[1];
    const options=announcements(name,{previous,angels:state.angels});
    sampleIndex%=options.length;
    const [a,b,c,scene]=options[sampleIndex];
    $('sampleScene').src=sceneUrl(scene);
    $('sampleContext').textContent=previous?'Exemplo de giro com '+previous+' no botão.':'Exemplo de saída';
    $('sampleCount').textContent='Frase '+(sampleIndex+1)+' de '+options.length;
    $('sampleIntro').textContent=a;$('sampleName').textContent=b;$('sampleDetail').textContent=c;
    sampleIndex=(sampleIndex+1)%options.length;
  }
  $('sample').hidden=false;
  $('sample').onclick=()=>{sample();$('samples').showModal()};
  $('nextPhrase').onclick=sample;
  $('dismiss').onclick=()=>$('samples').close();
  $('undo').onclick=()=>{if(confirm('Desfazer o último giro?'))command({type:'undo'})};
  $('restart').onclick=()=>{if(confirm('Apagar os resultados e recomeçar com a mesma lista?'))command({type:'restart'})};
  $('setup').oninput=e=>{if(e?.target===$('findPlayer'))searchRoster();else markDirty()};
  $('minus').onclick=()=>{$('quantity').stepDown();markDirty()};
  $('plus').onclick=()=>{$('quantity').stepUp();markDirty()};
  $('clear').onclick=()=>{$('names').value='';$('names').focus();markDirty()};
  $('discard').onclick=()=>{loadEditor();refresh();$('message').textContent=''};
  $('setup').onsubmit=saveRoster;
  $('copy').onclick=async()=>{
    const link=location.origin+'/';
    try{await navigator.clipboard.writeText(link);$('message').textContent='Link público copiado.'}
    catch{$('message').textContent=link}
  };
  if(demo){
    $('copy').hidden=true;
    $('view').hidden=false;
    $('view').onclick=()=>{
      panel.hidden=!panel.hidden;
      $('view').textContent=panel.hidden?'Painel':'Ver público';
      animate();
    };
  }
}
function resize(){
  background($('back'),innerWidth,innerHeight,devicePixelRatio);
  animate();
}
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelInput();else sync()});
resize();
sync();
if(!demo){
  const stream=new EventSource('/events');
  stream.onmessage=e=>{
    const data=JSON.parse(e.data);
    if(!state||!connected||Math.abs(data.now-Date.now()-offset)>1500)offset=data.now-Date.now();
    update(data);connection(true);
  };
  stream.onerror=()=>connection(false);
  let lastSync=0;
  setInterval(()=>{
    const interval=stream.readyState===EventSource.OPEN ? 20000 : 2000;
    if(!document.hidden && Date.now()-lastSync>=interval){
      lastSync=Date.now();
      sync();
    }
  },2000);
}
