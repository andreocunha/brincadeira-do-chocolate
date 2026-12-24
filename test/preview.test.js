import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {setImmediate as tick} from 'node:timers/promises';
import {FAMILY} from '../family.js';

const people=FAMILY.length,slots=people+2;
const reais=value=>value.toFixed(2).replace('.',',');

async function preview(){
  const html=await readFile(new URL('../Previa.html',import.meta.url),'utf8');
  const script=html.split('<script type="module">')[1].split('</script>')[0];
  // Simula os eventos e o relógio da prévia sem exigir um navegador ou uma porta HTTP.
  let printCount=0;
  const paint=new Proxy({
    fillText(){printCount++},
    measureText:name=>({width:name.length*20})
  },{get:(target,prop)=>target[prop]??(()=>paint)});
  const element=()=>({
    elements:[],classList:{toggle(k,v){this[k]=v},remove(k){this[k]=false},add(k){this[k]=true}},
    append(...nodes){this.children=nodes},replaceChildren(...nodes){this.children=nodes},
    showModal(){this.open=true},close(){this.open=false;this.onclose?.()},
    style:{},getBoundingClientRect:()=>({left:0,top:120}),closest:()=>({offsetHeight:900}),
    setPointerCapture(){},setAttribute(){},getContext:()=>paint
  });
  const dom=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,element()]));
  dom.arena.clientWidth=390;
  const body=element(),events={},location={hash:''};
  let now=0,frame,settle,fade,fadeMs;
  const window={scrollX:0,scrollY:0,scrollTo(){},addEventListener(k,fn){events[k]=fn}};
  runInNewContext(script,{
    location,document:{body,documentElement:{clientWidth:390,clientHeight:844},getElementById:id=>dom[id],querySelector:element,createElement:element,addEventListener(){}},
    window,
    matchMedia:()=>({matches:false}),devicePixelRatio:1,innerWidth:390,innerHeight:844,
    Date:{now:()=>now},performance:{now:()=>now},setTimeout:(fn,ms)=>{if(ms===22000||ms===8000){fade=fn;fadeMs=ms}else settle=fn},clearTimeout(){},
    requestAnimationFrame:fn=>frame=fn,cancelAnimationFrame(){}
  });
  await tick();
  return {dom,body,events,location,window,frame:()=>frame(),settle:()=>settle(),fade:()=>fade(),get fadeMs(){return fadeMs},
    get printCount(){return printCount},get now(){return now},set now(time){now=time}};
}

test('no mesmo aparelho, o botão dá lugar à roda e volta para a próxima pessoa',async()=>{
  const app=await preview();
  const {dom,body,events,location,frame,settle}=app;
  assert.ok(dom.pot.textContent.includes(reais(people*10)));
  location.hash='#controle';events.hashchange();
  const pointer={button:0,pointerId:1,isPrimary:true,preventDefault(){}};
  dom.launch.onpointerdown(pointer);
  app.now+=1000;frame();
  assert.equal(dom.power.textContent,'60%');
  dom.launch.onpointerup(pointer);await tick();
  assert.equal(body.classList.watching,true);
  assert.equal(dom.launch.disabled,true);
  assert.equal(app.printCount,slots);
  for(const time of [1500,3200,5700,7800,8450,9050,9800,14500]){
    app.now=time;frame();
    assert.equal(app.printCount,slots,'a textura mantém a escrita durante todo o giro e o zoom');
  }
  assert.equal(dom.result.hidden,false);
  app.now+=5200;settle();await tick();
  assert.equal(dom.result.hidden,false,'a mensagem continua depois do giro');
  assert.equal(app.fadeMs,8000,'no controle, o botão volta mais cedo');
  dom.closeResult.onclick();
  assert.equal(dom.result.hidden,true);
  assert.equal(body.classList.watching,false);
  assert.equal(dom.launch.disabled,false);
  assert.equal(dom.out.children.length,1);
  location.hash='';events.hashchange();
  dom.rows.children[0].children[0].value='Nome Corrigido';
  dom.stake.value='12,35';
  dom.names.value='Mais uma pessoa';
  dom.setup.oninput();dom.setup.onsubmit({preventDefault(){}});await tick();
  assert.ok(dom.pot.textContent.includes(reais((people+1)*12.35)));
  assert.equal(dom.rows.children[0].children[0].value,'Nome Corrigido');
  assert.equal(dom.out.children.length,1);
});

test('botão Bluetooth mede sem girar no teste e dispara uma vez ao soltar no controle',async()=>{
  const app=await preview();
  const {dom,events,location,window}=app;
  const commands=[];
  const original=window.preview.command;
  window.preview.command=(path,data)=>{commands.push(data);return original(path,data)};
  const space={code:'Space',preventDefault(){}};
  dom.tryButton.onclick();
  events.keydown(space);
  assert.equal(dom.testPower.textContent,'20%');
  app.now+=1000;app.frame();
  assert.equal(dom.testPower.textContent,'60%');
  events.keydown({...space,repeat:true});
  app.now+=1300;events.keyup(space);
  assert.equal(dom.testPower.textContent,'100%');
  assert.equal(dom.testStatus.textContent,'Soltou em 2,30 s');
  dom.closeTest.onclick();
  events.keydown(space);events.keyup(space);
  location.hash='#controle';events.hashchange();
  events.keydown(space);events.blur();events.keyup(space);
  events.keydown(space);app.now+=30001;events.keyup(space);
  events.keydown({...space,metaKey:true});events.keyup(space);
  assert.equal(commands.length,0);
  const mobile={key:' ',preventDefault(){}};
  events.keydown(mobile);
  app.now+=500;events.keydown({...mobile,repeat:true});
  app.now+=500;app.frame();
  assert.equal(dom.power.textContent,'60%');
  assert.equal(commands.length,0);
  events.keyup(mobile);events.keyup(mobile);await tick();
  events.keydown(space);events.keyup(space);
  assert.equal(commands.length,1);
  assert.equal(commands[0].type,'spin');
  assert.equal(commands[0].power,60);
});

test('no modo com a roleta, a barra de espaço carrega a mola e lança sem trocar de tela',async()=>{
  const app=await preview();
  const {dom,body,events,location,frame,settle}=app;
  const space={code:'Space',preventDefault(){}};
  dom.spinWheel.onclick();
  assert.equal(location.hash,'roleta');
  location.hash='#roleta';events.hashchange();
  assert.ok(body.classList.controlling&&body.classList.watching);
  assert.equal(dom.remote.hidden,true,'o botão grande fica só no outro modo');
  assert.equal(dom.springLabel.hidden,true,'a tela fica limpa enquanto ninguém aperta');
  events.keydown(space);
  assert.equal(dom.springLabel.textContent,'Força da mola · 20%');
  app.now+=1000;events.keydown({...space,repeat:true});frame();
  events.keyup(space);await tick();
  assert.equal(dom.springLabel.hidden,true);
  assert.equal(body.classList.watching,true);
  assert.ok(!body.classList.focused,'os textos continuam visíveis durante o giro');
  app.now=14500;frame();
  assert.equal(body.classList.focused,true);
  assert.equal(dom.result.hidden,false);
  app.now+=6000;settle();await tick();
  assert.equal(dom.result.hidden,false);
  events.keydown(space);
  assert.equal(dom.result.hidden,true,'apertar a mola fecha a mensagem');
  events.blur();
  assert.equal(body.classList.focused,false);
  assert.equal(body.classList.watching,true,'a roleta continua na tela para a próxima pessoa');
  assert.equal(dom.springLabel.hidden,true);
  assert.equal(dom.out.children.length,1);
  location.hash='';events.hashchange();
  assert.equal(body.classList.watching,false);
  assert.equal(dom.springLabel.hidden,true);
});

test('a mensagem fecha sozinha depois de um tempo confortável de leitura',async()=>{
  const app=await preview();
  const {dom,events,location,frame}=app;
  const space={code:'Space',preventDefault(){}};
  location.hash='#roleta';events.hashchange();
  events.keydown(space);app.now+=200;events.keyup(space);await tick();
  app.now=20000;frame();
  assert.equal(dom.result.hidden,false);
  assert.equal(dom.scenes.children.length,1);
  assert.equal(app.fadeMs,22000,'a tela da roleta segue o tempo do público');
  app.fade();
  assert.equal(dom.result.hidden,true);
});
