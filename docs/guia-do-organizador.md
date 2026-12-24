# Guia do organizador

Detalhes de uso da [Brincadeira do Chocolate](../README.md).

## Controle no celular

Para testar antes de publicar, conecte o Mac e o celular ao mesmo Wi-Fi de confiança. No terminal, pare a versão anterior com Ctrl+C e execute na pasta do projeto, com as dependências instaladas.

```sh
export PATH="/usr/local/bin:$PATH"
npm run rede
```

Use o endereço **Público no Wi-Fi** na TV ou no Mac. No celular, entre no endereço **Controle no celular** com a senha do terminal e toque em **Jogar só com o botão**. O modo de rede local usa HTTP. Para uso pela internet, publique no Render com HTTPS.

O painel tem dois modos. **Jogar com a roleta na tela** mostra a roda o tempo todo, com a mola se comprimindo, e funciona com a barra de espaço, Enter ou o botão Bluetooth. É o indicado para o computador ligado à TV. **Jogar só com o botão** é o indicado para o celular.

No modo só com o botão, o celular exibe um único botão. Segure para comprimir a mola e solte para disparar. A força começa em 20% e chega a 100% em 2 segundos. Ao soltar, a tela passa para a roleta com o giro e a frase de saída. O botão volta para a próxima pessoa depois do resultado. Na final, a tela mostra quem ganhou e o total do pote. Se o toque for cancelado ou passar de 30 segundos, o giro é cancelado. Use Voltar ou Esc para voltar ao painel. A barra de espaço também funciona nesse modo.

## Botão físico por Bluetooth

O botão atual usa a placa Holyiot-21014 com pilha CR2032. O [guia da Holyiot](../hardware/BotaoHolyiot/README.md) explica o uso, as cores do LED e a gravação. Como alternativa, o [guia do botão com ESP32-C3 Super Mini](../hardware/README.md) inclui o esquema de ligação, o firmware e o comando de gravação para Mac. Pareie **Botao Chocolate** nos ajustes Bluetooth do computador ou celular do organizador. Em **Testar botão Bluetooth**, segure e solte para conferir a força sem alterar a partida. Também dá para testar com a barra de espaço antes de montar o botão.

Para jogar, use **Jogar com a roleta na tela** ou **Jogar só com o botão** e mantenha a aba ativa. O botão físico funciona como a barra de espaço. A força depende do tempo de aperto e aparece na tela enquanto você segura. A placa não precisa de Wi-Fi nem da senha do painel.

## Como jogar

- **/** mostra a roleta, os contadores e quem já saiu, em ordem. O som vem ligado, mas o navegador só o libera depois do primeiro toque, clique ou tecla em cada aparelho. Na TV, clique uma vez na página antes de começar. Para silenciar, toque no alto-falante. A animação respeita a preferência de redução de movimento do dispositivo.
- **/admin** permite um único login ativo. Entrar em outro navegador invalida a sessão anterior. Após 12 horas ou reinício do servidor, basta entrar de novo. O progresso continua salvo.
- A primeira abertura traz a lista da família (`FAMILY_NAMES` ou `familia.txt`, ou os nomes de exemplo) e 2 Anjos. Para restaurar essa lista antes de começar, toque em **Usar lista da família** e **Salvar alterações**. Use nomes únicos, com até 32 caracteres. Se houver homônimos, diferencie pelo sobrenome. Os nomes extensos podem ser abreviados na roda. Para boa leitura em grupos grandes, use apelidos curtos.
- É possível digitar várias linhas com a palavra **Anjo**. Elas são somadas ao contador ao salvar. Use o contador ou as linhas para evitar contar em dobro. Muitos Anjos são agrupados visualmente e mantêm o peso total no sorteio.
- Quando sai uma pessoa, ela entra em **Já saíram** e ganha um chocolate. Quando sai um Anjo, o último eliminado volta à roleta e um Anjo é consumido. O Anjo também entra em **Já saíram**, com o nome de quem ele trouxe de volta. Se ninguém estiver fora, o Anjo não pode sair. Caso restem duas pessoas e ainda existam Anjos, o próximo giro traz alguém de volta. Com só dois inscritos desde o início, os Anjos ficam desativados. A última pessoa leva o pote.
- Quem saiu aperta o botão no giro seguinte. Algumas frases citam essa pessoa. No primeiro giro, depois de um Anjo ou se a pessoa tiver sido excluída, a frase é genérica. A mensagem de saída só sugere a volta por um Anjo quando ainda há um na roda.

## Mensagens

Depois de cada giro, um cartão mostra a frase com uma cena que combina com ela. Ele fecha sozinho após 22 segundos (8 no painel e no modo só com o botão), quando alguém começa a apertar a mola ou com um toque no **X**. O X vale só para aquele aparelho. O cartão de quem ganhou fica na tela até ser fechado e mostra também quem saiu por último.

As cenas ficam em `public/img/`. O arquivo `frase-01.webp` é da primeira frase de `public/phrases.js`, e assim por diante.

## Editar durante o jogo

1. Volte ao painel usando Voltar ou Esc. Altere **Por pessoa (R$)** para ajustar o pote. O padrão é R$ 10,00. O total considera todas as pessoas inscritas, inclusive quem já saiu. Cada participante contribui uma única vez. Anjos não entram na conta.
2. Depois que a partida começar, use **Corrigir ou remover**. Procure o nome e edite o próprio campo para manter o histórico. Para excluir, toque em **Remover**. **Manter** cancela a remoção antes de salvar.
3. Use **Adicionar participantes** para novos nomes e ajuste **Anjos restantes**. O contador mostra os Anjos ainda não usados. Confira a estimativa do pote e toque em **Salvar alterações**. Durante um giro, o servidor guarda a edição e a aplica depois de exibir o resultado. Se nesse giro sair um Anjo, ele é descontado do saldo.
4. **Desfazer** reverte o último giro sem desfazer edições da lista. **Recomeçar** apaga os resultados, mantém a lista atual e o valor por pessoa e repõe os Anjos consumidos.

## Dados e sincronização

O servidor combina a força com uma variação aleatória da velocidade e do atrito, calcula a casa de chegada e aplica as regras do jogo. O fim de cada giro varia: a esfera pode entrar devagar sem pular, quicar por perto, passar por várias pessoas, voltar algumas casas ou hesitar em uma divisória antes de cair. Com mais força, passar por várias pessoas e voltar ficam mais prováveis. A força influencia a trajetória e o resultado, sem garantir que alguém consiga mirar em uma pessoa. A carga é transmitida em tempo real. Ao soltar, a força, a semente, a casa e os horários são gravados antes do envio do giro por Server-Sent Events. Todos os nomes são impressos da borda para o centro e giram junto com as fatias. Depois da parada, a câmera se aproxima pelo lado que deixa o nome sorteado na horizontal, da esquerda para a direita. Com a preferência de movimento reduzido, o enquadramento final aparece sem transição. Quem inspecionar os dados enviados ao navegador poderá conhecer o destino antes da animação terminar. A aplicação é para brincadeiras em família.

Uma única instância do serviço mantém as sessões e transmite os eventos. O PostgreSQL guarda a partida em `roleta_natal.partida`. Se ocorrer uma reinicialização durante o giro, o servidor retoma ou conclui o mesmo sorteio. Comandos concorrentes usam a revisão da partida para evitar duas gravações para o mesmo giro.
