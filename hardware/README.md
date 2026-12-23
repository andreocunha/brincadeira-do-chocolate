# Botão Bluetooth da Brincadeira do Chocolate

> O botão atual usa a placa Holyiot-21014 com pilha. Veja o [guia da Holyiot](BotaoHolyiot/README.md). As instruções abaixo são da versão com ESP32-C3.

O ESP32-C3 aparece como um teclado chamado **Botao Chocolate**. Ele envia uma única tecla, a barra de espaço, enquanto alguém segura o botão. A página do organizador mede o tempo e usa a mesma força do controle de toque. A placa só precisa de energia e Bluetooth. O navegador continua conectado ao servidor da partida.

## 1. Monte com dois fios

Separe um ESP32-C3 Super Mini, um botão de fliperama **momentâneo, normalmente aberto, sem trava**, dois fios curtos e um cabo USB-C de dados. Um botão grande de 60 ou 100 mm é uma boa opção para a família.

Com o USB desconectado, localize as inscrições na placa e na chave debaixo do botão. O número 4 identifica o GPIO, independentemente da posição física do pino.

```text
ESP32-C3 Super Mini               Chave do botão

  GND  ●──────────────────────────● COM  (comum)
4/IO4  ●──────────────────────────● NO   (normalmente aberto)
                                   NC   (deixe livre)
```

Se o botão tiver só dois terminais de contato, use um para cada fio, em qualquer ordem. Se for iluminado, deixe os terminais de iluminação separados e desconectados. **Não ligue 5V ou 3V3 ao botão.** Para fios curtos, o firmware usa o resistor interno do GPIO4. Confira a [pinagem da Super Mini](https://www.auscomtech.com.au/support/guides/esp32-c3-supermini-development-board-arduino-setup-pinout-wifi-troubleshooting/) e a [documentação de INPUT_PULLUP da Espressif](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/gpio.html).

## 2. Grave usando o Mac

Conecte a placa por USB-C. Feche o monitor serial, se estiver aberto. O comando abaixo usa o Arduino CLI com o pacote **esp32 da Espressif 3.3.12**. Esse pacote já contém a biblioteca BLE usada no projeto.

```sh
# na raiz do projeto
zsh hardware/gravar.command
```

Confira a porta indicada antes de digitar **GRAVAR**. Isso substitui o programa anterior do ESP32-C3. A primeira compilação pode demorar. Ao terminar, deixe o botão de jogo solto e aperte **RESET** na placa. Alimente pela USB-C durante a brincadeira. Pode usar um carregador USB ou um power bank que se mantenha ligado com baixo consumo.

- **Mais de uma porta USB** — Desconecte as outras placas ou indique a porta que apareceu ao conectar o C3, por exemplo `zsh hardware/gravar.command /dev/cu.usbmodem101`.
- **A placa não aparece ou a gravação falha ao conectar** — Confira o cabo de dados. Segure BOOT, pressione e solte RESET, depois solte BOOT. Rode o comando novamente. [Modo de gravação do C3](https://docs.espressif.com/projects/esptool/en/latest/esp32c3/advanced-topics/boot-mode-selection.html).
- **Alternativa pela Arduino IDE** — Instale o pacote de placas esp32 da Espressif 3.3.12. Abra [BotaoChocolate.ino](BotaoChocolate/BotaoChocolate.ino), mantendo [Botao.h](BotaoChocolate/Botao.h) na mesma pasta. Selecione **ESP32C3 Dev Module**, **USB CDC On Boot → Enabled**, **Flash Mode → DIO** e a porta USB da placa. Clique em **Upload**.

## 3. Confira a solda antes de parear

Depois de gravar, com a placa ligada e o Bluetooth ainda desconectado, observe o LED azul da Super Mini (GPIO8). Solto, ele deve piscar devagar. Segure o botão por um segundo e o LED deve ficar aceso direto. Solte e ele volta a piscar. Isso testa a ligação sem enviar nenhuma tecla. Se acontecer o inverso, confira com o USB desligado se você usou NC em vez de NO. Se o LED piscar do mesmo jeito ao apertar, confira as soldas em GPIO4 e GND e os terminais COM e NO. Algumas variantes da placa usam outro LED.

## 4. Pareie e faça um ensaio

1. No Mac ou celular que vai abrir o controle, procure **Botao Chocolate** nos ajustes Bluetooth do sistema e aceite o pareamento como teclado. Use um aparelho por vez. Para trocar, desconecte o anterior ou desligue o Bluetooth dele e reinicie a placa.
2. Gere a prévia com `npm run preview` e abra **Previa.html** no Mac para ensaiar sem servidor ou entre em **/admin** na versão atualizada. Clique em **Testar botão Bluetooth**. Deixe essa janela em primeiro plano. Segure o botão e solte para conferir a força e o tempo. Nesse teste o aplicativo não envia um giro. A barra de espaço do teclado também serve para ensaiar.
3. A força começa em **20%**, chega a **60% em 1 segundo** e atinge **100% em 2 segundos**. Segurar mais mantém o máximo. Acima de 30 segundos a página cancela o aperto. A força depende da duração. Medir o quanto o dedo comprime a superfície exigiria um sensor de força.
4. Para valer, feche o teste e toque em **Jogar com a roleta na tela** ou **Jogar só com o botão**. Mantenha a tela desbloqueada e a aba ativa. Segure para carregar a mola e solte para girar. Quando o botão reaparecer, passe o controle físico para quem saiu. O público continua acompanhando pelo link normal.

O aparelho precisa entregar os eventos de pressionar e soltar de um teclado Bluetooth ao navegador. O teste confirma que esses eventos chegaram, sem distinguir o ESP32 de um teclado comum. Fora do controle, o botão funciona como Espaço no aplicativo em foco. Desligue a placa ao terminar ou ao editar nomes. Se o teclado virtual do celular sumir, desconecte o controle para digitar.

## O que observar

| LED azul da placa, se ligado ao GPIO8 e ativo em nível baixo | Significado |
| --- | --- |
| Um pulso a cada 1,2 s | Aguardando conexão ou configuração do teclado, com botão solto |
| Apagado após o pareamento | Pronto para jogar |
| Pisca rápido | Botão pressionado, carregando |
| Aceso direto durante o aperto | Antes do pareamento, o contato fechou. Durante o jogo, a força chegou ao máximo |

O indicador da placa é uma referência local. O navegador mede a duração recebida por Bluetooth. Se houver uma desconexão durante um aperto, confira a tela antes de tentar novamente. O sistema pode interpretar a desconexão como uma soltura. Após reconectar, solte o botão antes de iniciar outro giro.

Se o LED continuar piscando, confira se a chave usa **NO** e **COM**, se o outro aparelho está desconectado e se o pareamento terminou. Se necessário, esqueça o dispositivo nos ajustes Bluetooth, reinicie a placa e refaça o pareamento. Pelo monitor serial a 115200 baud, procure as mensagens **Teclado pronto**, **Apertou** e **Soltou**. O nível de bateria indicado pelo sistema é fixo em 100% porque a placa é alimentada por USB.

## Verificação do código

Na raiz do projeto, estes comandos validam a lógica do botão e compilam o firmware sem gravar a placa.

```sh
clang++ -std=c++17 hardware/teste.cpp -o /tmp/teste-botao-chocolate && /tmp/teste-botao-chocolate
arduino-cli compile --fqbn 'esp32:esp32:esp32c3:CDCOnBoot=cdc,FlashMode=dio' hardware/BotaoChocolate
```
