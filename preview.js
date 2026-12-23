// Gera uma cópia independente para experimentar por duplo clique, sem banco nem servidor.
import {readFile,writeFile} from 'node:fs/promises';
import {FAMILY} from './family.js';
const source=file=>readFile(new URL(file,import.meta.url),'utf8');
const script=async file=>(await source(file)).replace(/^import .+$/gm,'').replace(/^export /gm,'');
const adapter=`
const randomInt = limit => Math.floor(Math.random()*limit);
let localGame = createGame(FAMILY,2);
let version=0;
const snapshot=()=>({...visible(localGame,version),admin:true,family:FAMILY});
window.preview={
  command(path,data){
    if(path==='/command'){
      localGame=change(localGame,data);
      version++;
      if(localGame.spin && data.type==='spin') {
        const finish=()=>{
          const next=settle(localGame,Date.now());
          if(next===localGame){setTimeout(finish,100);return}
          localGame=next;version++;update(snapshot());
        };
        setTimeout(finish,localGame.spin.end+HOLD_MS-Date.now());
      }
    }
    return snapshot();
  }
};
`;
const js=['const FAMILY='+JSON.stringify(FAMILY).replaceAll('<','\\u003c')+';',await script('public/physics.js'),await script('game.js'),adapter,await script('public/materials.js'),await script('public/wheel.js'),await script('public/decor.js'),await script('public/phrases.js'),await script('public/client.js')].join('\n');
const html=(await source('public/index.html'))
  .replace('<link rel="stylesheet" href="/style.css">','<style>'+await source('public/style.css')+'</style>')
  .replace('<script type="module" src="/client.js"></script>',()=>'<script type="module">'+js+'</script>');
await writeFile('Previa.html',html);
