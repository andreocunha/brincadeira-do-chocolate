import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { createGame } from './game.js';
import pg from 'pg';
import {FAMILY} from './family.js';

const initial = () => ({revision: 0, game: createGame(FAMILY, 2)});

export async function openStore(url, directory = '.data') {
  if (!url) {
    await mkdir(directory, {recursive: true});
    // A lista antiga de demonstração continua arquivada se já existir.
    let file = directory + '/game.json';
    try {
      const prior=JSON.parse(await readFile(file,'utf8'));
      const example=['Ana','Bruno','Carla','Diego','Elisa','André','Bia','Felipe','Gabi','Heitor'];
      if(JSON.stringify(prior.game.players)===JSON.stringify(example))file=directory+'/natal.json';
    }catch(e){if(e.code!=='ENOENT')throw e}
    return {
      async load() {
        try { return JSON.parse(await readFile(file, 'utf8')) }
        catch (e) { if (e.code === 'ENOENT') return initial(); throw e }
      },
      async save(record) {
        await writeFile(file + '.tmp', JSON.stringify(record), {flush: true, mode: 0o600});
        await rename(file + '.tmp', file);
        return true;
      }
    };
  }
  const pool = new pg.Pool({connectionString: url, max: 3, connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000, query_timeout: 12000});
  pool.on('error', e => console.error('Conexão com o banco interrompida', e.code));
  await pool.query('CREATE SCHEMA IF NOT EXISTS roleta_natal');
  await pool.query('CREATE TABLE IF NOT EXISTS roleta_natal.partida (id int PRIMARY KEY, revision int NOT NULL, game jsonb NOT NULL)');
  await pool.query('INSERT INTO roleta_natal.partida VALUES (1,0,$1) ON CONFLICT DO NOTHING', [initial().game]);
  return {
    async load() {
      return (await pool.query('SELECT revision, game FROM roleta_natal.partida WHERE id=1')).rows[0];
    },
    async save({revision, game}) {
      const result = await pool.query('UPDATE roleta_natal.partida SET revision=$1, game=$2 WHERE id=1 AND revision=$3',
        [revision, game, revision - 1]);
      return result.rowCount === 1;
    },
    close: () => pool.end()
  };
}
