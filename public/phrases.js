// A cena de cada mensagem é public/img/frase-NN.webp, na mesma ordem desta lista.
// Cada mensagem declara se depende de um Anjo ou da pessoa que acabou de sair.
const lines=[
  ['Ihhh, fora! Ihhh, fora!', ' está fora!', 'Pode pegar o chocolate!'],
  ['Pegue seu banquinho…', '', '…e saia de fininho com seu chocolate!'],
  ['{quem} caprichou na força!', ' rodou!', 'O abraço de desculpas vem depois do chocolate.','player'],
  ['A bolinha bateu o martelo!', ' saiu!', 'Cabe recurso? Só se o Anjo quiser.','angel'],
  ['Ho, ho, ho… rodou!', '', 'O pote ficou. O chocolate vai com você!'],
  ['{quem} pediu companhia…', '', 'Puxa uma cadeira e traz o chocolate!','player'],
  ['Alô, produção! Corta a câmera!', '', 'Tem gente saindo de fininho com chocolate.'],
  ['Vai ter que esperar o Pix…', '', 'Por enquanto, o pagamento é em chocolate!'],
  ['Um toque de {quem} e pronto!', ' dançou!', 'Agora é sua vez de apertar o botão.','player'],
  ['Que fase, hein?', '', 'Perdeu o pote e ganhou uma vaga na torcida!'],
  ['Foi por um triz!', '', 'Agora é torcer pro Anjo fazer hora extra.','angel'],
  ['{quem} jura que foi sem querer…', ' saiu!', 'A família acredita?','player'],
  ['Chamando para o embarque…', '', 'Destino final, sofá. Serviço de bordo, chocolate!'],
  ['O sonho do pote derreteu…', '', 'Corre pra pegar o chocolate antes que ele derreta também!'],
  ['{quem} trouxe uma lembrancinha!', '', 'Um chocolate e um lugar na torcida!','player'],
  ['Atenção, família!', ' dançou!', 'Pode sair no passinho e levar o chocolate.'],
  ['Papai Noel mandou avisar…', '', 'O presente vem embrulhado em papel de bombom!'],
  ['A mão de {quem} não tremeu!', ' tá fora!', 'Vai ter revanche no amigo secreto?','player'],
  ['É tetra? É penta?', ' tá fora!', 'Pode pedir música e pegar o chocolate.'],
  ['A roleta foi direta!', '', 'Passe no caixa e retire um chocolate.'],
  ['{quem} apertou o botão…', ' rodou!', 'E o grupo da família ganhou assunto até o Réveillon.','player'],
  ['Cadê o VAR desse Natal?', '', 'Lance confirmado. Pode pegar o chocolate!'],
  ['A estrela brilhou… pra outra pessoa!', '', 'Mas o chocolate tem seu nome.'],
  ['Alô, Anjo, tá me ouvindo?', ' saiu!', 'Ainda dá tempo de pedir um milagre de Natal!','angel'],
  ['Avisa no grupo da família!', ' rodou!', 'E já pode buscar o chocolate.'],
  ['{quem} fez a entrega expressa!', '', 'Um chocolate direto da roleta pra sua mão!','player'],
  ['Tem cadeira sobrando na torcida!', '', 'Senta aqui e traz o chocolate.'],
  ['O trenó já tá na porta!', '', 'Última chamada pra pegar o chocolate!'],
  ['{quem} já pode abrir uma escola…', ' saiu!', 'Especialidade da casa, pontaria de Natal!','player'],
  ['Acabou a moleza!', '', 'Guarda o chocolate antes que alguém peça um pedaço.'],
  ['Já ensaiou o discurso?', '', 'Agradeça à família e receba seu chocolate!'],
  ['Foi a mola ou foi {quem}?', ' rodou!', 'Essa a gente vai discutir na ceia.','player'],
  ['Tá liberado atacar a sobremesa!', '', 'Comece pelo seu chocolate.'],
  ['Que pontaria, {quem}!', ' saiu!', 'O chocolate é seu. O botão também!','player'],
  ['A ceia tá servida!', '', 'Hoje o prato principal é chocolate.'],
  ['A bolinha fez a curva…', ' ficou pelo caminho!', 'Mas pelo menos o caminho passa pelo chocolate!']
];
export function announcements(name,{angels=0,previous=null,final=false}={}){
  const person=previous&&previous!==name&&previous.trim().toLowerCase()!=='anjo';
  return lines.map((line,i)=>[...line.slice(0,3),line[3],'frase-'+String(i+1).padStart(2,'0')]).filter(([, , ,kind])=>{
    if(kind==='angel')return angels>0&&!final;
    if(kind==='player')return person&&!final;
    return true;
  }).map(([intro,suffix,detail, ,scene])=>[intro.replace('{quem}',()=>previous),name+suffix,detail,scene]);
}
export function phrase(index,name,context){
  const choices=announcements(name,context);
  return choices[index%choices.length];
}
