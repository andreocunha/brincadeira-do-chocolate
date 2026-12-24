import { networkInterfaces } from 'node:os';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { application } from './app.js';
import { openStore } from './store.js';
const { PORT = 2512, DATABASE_URL, ADMIN_PASSWORD, RENDER, NODE_ENV } = process.env;
const production = !!RENDER || NODE_ENV === 'production';
if (production && !DATABASE_URL?.match(/^postgres(ql)?:\/\//))
  throw new Error('Configure DATABASE_URL com a URL do banco PostgreSQL.');
if (production && !(ADMIN_PASSWORD?.trim().length >= 8))
  throw new Error('Configure ADMIN_PASSWORD com pelo menos 8 caracteres.');
const lan = !production && process.argv.includes('--rede');
const password = ADMIN_PASSWORD || randomBytes(12).toString('base64url');
const store = await openStore(DATABASE_URL);
const handle = await application(store, password, production);
createServer(handle).listen(Number(PORT), (production || lan) ? '0.0.0.0' : '127.0.0.1', () => {
  if (production) return console.log('Roleta online.');
  console.log('Público http://127.0.0.1:'+PORT+'\nPainel  http://127.0.0.1:'+PORT+'/admin');
  if (lan) {
    console.log('Modo de rede local. Use apenas em Wi-Fi de confiança.');
    for(const address of Object.values(networkInterfaces()).flat()){
      if(address?.family!=='IPv4'||address.internal)continue;
      const url='http://'+address.address+':'+PORT;
      console.log('Público no Wi-Fi '+url+'/');
      console.log('Controle no celular '+url+'/admin');
    }
  }
  if (!ADMIN_PASSWORD) console.log('Senha temporária local', password);
});
