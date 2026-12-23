import {readFileSync} from 'node:fs';

// Lista de exemplo. Os nomes de verdade ficam fora do repositório:
// na variável FAMILY_NAMES (Render) ou no arquivo familia.txt (computador).
export const EXAMPLE = [
  'Alberto', 'Beatriz', 'Caio', 'Débora', 'Eduardo', 'Fernanda', 'Gustavo', 'Helena',
  'Igor', 'Joana', 'Kátia', 'Leonardo', 'Maria Clara', 'Nelson', 'Olívia', 'Paulo',
  'Quitéria', 'Rafael', 'Sofia', 'Tiago', 'Úrsula', 'Valter', 'Wanda', 'Xavier',
  'Yasmin', 'Zeca', 'Tia Lurdes', 'Vô Chico', 'Renata', 'Otávio'
];

export const parseNames = text => (text ?? '').split(/[,;\n]/).map(name => name.trim()).filter(Boolean);

function localFile() {
  try { return readFileSync(new URL('./familia.txt', import.meta.url), 'utf8') }
  catch (e) { if (e.code === 'ENOENT') return ''; throw e }
}

const custom = parseNames(process.env.FAMILY_NAMES);
const names = custom.length ? custom : parseNames(localFile());
export const FAMILY = names.length ? names : EXAMPLE;
