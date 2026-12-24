<div align="center">

# 🎄 Brincadeira do Chocolate 🍫

**Uma roleta de Natal para a família inteira, com mola, bolinha, Anjos e até um botão de verdade por Bluetooth.**

![Node.js](https://img.shields.io/badge/Node.js-22_|_24-339933?logo=nodedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-sem_framework-F7DF1E?logo=javascript&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Render](https://img.shields.io/badge/Deploy-Render-000000?logo=render&logoColor=white)

<img src="docs/imagens/giro.gif" alt="A mola lança a bolinha, a roleta gira e a câmera se aproxima do resultado" width="640">

</div>

## Como funciona

Cada pessoa contribui com um valor para o pote. A cada giro, a roleta tira alguém da disputa, e quem sai ganha um chocolate. A última pessoa na roda leva o pote.

- 🎯 **Você controla a mola.** Segure o botão para carregar e solte para lançar. A força muda o giro, mas ninguém consegue mirar.
- 😇 **Anjos.** Quando a bolinha cai num Anjo, a última pessoa eliminada volta para a roda.
- 📺 **Tudo ao vivo.** TV, computador e celulares mostram o mesmo giro ao mesmo tempo.
- 🎉 **Frases com cenas.** São 36 mensagens, cada uma com a própria ilustração, e algumas citam quem apertou o botão.
- 🔴 **Botão físico.** Uma plaquinha Bluetooth vira o botão gigante da festa.
- ✏️ **Edição durante o jogo.** Dá para corrigir nomes, incluir gente, mudar o valor e desfazer um giro.

## Veja por dentro

| A roleta na TV | O resultado em destaque |
| :---: | :---: |
| <img src="docs/imagens/roleta.jpg" alt="Roleta com os nomes, os contadores e o valor do pote"> | <img src="docs/imagens/resultado.jpg" alt="Cartão com a cena e a frase de quem saiu da roleta"> |

<div align="center">
<img src="docs/imagens/celular.jpg" alt="No celular, o painel do organizador e o botão que carrega a mola" width="560">
<br><em>No celular: o painel do organizador e o botão que carrega a mola</em>
</div>

> Os nomes das imagens são fictícios.

## Rode no seu computador

Você precisa do Node.js 22.14 ou mais novo, até a versão 24.

```sh
git clone https://github.com/andreocunha/brincadeira-do-chocolate.git
cd brincadeira-do-chocolate
npm ci
npm start
```

Abra a [roleta](http://127.0.0.1:2512/) e o [painel](http://127.0.0.1:2512/admin). A senha temporária do painel aparece no terminal. Sem banco configurado, a partida fica salva na pasta `.data/`.

| Comando | O que faz |
| --- | --- |
| `npm start` | Inicia só neste computador |
| `npm run rede` | Libera o acesso para celulares e TV no mesmo Wi-Fi |
| `npm run preview` | Gera `Previa.html`, uma demonstração offline que abre com dois cliques |
| `npm test` | Roda os testes |

## Use os nomes da sua família

O projeto vem com uma lista de exemplo. Para trocar, escolha uma opção:

- **No painel:** edite os participantes antes do primeiro giro e salve.
- **No computador:** crie um arquivo `familia.txt` na raiz, com um nome por linha. O git ignora esse arquivo.
- **No Render:** preencha a variável `FAMILY_NAMES` com os nomes separados por vírgula.

O arquivo e a variável definem a lista de uma partida nova. Se já houver uma partida salva, use o painel.

## Publique no Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/andreocunha/brincadeira-do-chocolate)

1. Clique no botão acima ou, no Render, use **New → Blueprint** e escolha este repositório. O [`render.yaml`](render.yaml) cria o site e um banco PostgreSQL gratuito, já conectados.
2. Em `FAMILY_NAMES`, cole até 60 nomes separados por vírgula. Se preferir, edite a lista depois, no painel.
3. Quando o deploy terminar, abra o serviço no Render e entre em **Environment**. Troque `ADMIN_PASSWORD`, que vem com um valor aleatório, por uma senha sua com pelo menos 8 caracteres e salve com um novo deploy.
4. Abra a URL do serviço com `/admin` no fim, faça um giro de teste e toque em **Recomeçar**. Para os convidados, envie só o link público.

> [!TIP]
> O plano gratuito do Render suspende o serviço após 15 minutos sem acesso. Abra o painel alguns minutos antes da festa.

> [!IMPORTANT]
> O banco gratuito do Render [expira 30 dias após a criação](https://render.com/docs/free), e cada workspace pode ter só um. Para guardar a partida por mais tempo, use outro PostgreSQL: troque o bloco `fromDatabase` de `DATABASE_URL` por `sync: false` e informe a URL do seu banco.

> [!NOTE]
> Quem tiver o link público vê os nomes e os resultados da partida.

## Monte o botão

O botão funciona como um teclado Bluetooth que só tem a barra de espaço. O firmware está no repositório, em duas versões:

- [Holyiot-21014](hardware/BotaoHolyiot/README.md): sem fio, com pilha CR2032.
- [ESP32-C3 Super Mini](hardware/README.md): botão de fliperama, com alimentação USB.

## Por dentro do código

| Caminho | Conteúdo |
| --- | --- |
| `server.js`, `app.js` | Servidor HTTP, login e transmissão ao vivo por Server-Sent Events |
| `game.js` | Regras da partida |
| `store.js` | Gravação no PostgreSQL ou em arquivo local |
| `public/` | Interface em Canvas, com a física da bolinha e as frases |
| `hardware/` | Firmware e montagem do botão |
| `test/` | Testes do jogo, do servidor e da interface |

O [guia do organizador](docs/guia-do-organizador.md) explica os modos de jogo, a edição da partida e a sincronização em detalhes.
