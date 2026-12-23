# Botão Bluetooth na Holyiot-21014

A placa Holyiot-21014 (nRF52810) aparece como um teclado chamado **Botao Chocolate** e envia a barra de espaço enquanto o botão está apertado. O site funciona do mesmo jeito que com o ESP32-C3. A alimentação é uma CR2032.

## Usar

1. Solte os quatro fios do gravador e coloque a CR2032 com o **+** para cima. Nunca use a pilha junto com os 3,3 V do ESP32-S3.
2. Pareie **Botao Chocolate** nos ajustes Bluetooth do aparelho do organizador. Se não aparecer, aperte o botão uma vez.
3. Em **/admin**, use **Testar botão Bluetooth** e depois **Jogar com a roleta na tela** ou **Jogar só com o botão**.

O pareamento fica salvo mesmo sem pilha. Se a conexão cair, a placa volta a procurar o aparelho sozinha. Use um aparelho por vez. Para trocar, desligue o Bluetooth do anterior.

| LED | Significado |
| --- | --- |
| Branco rápido | Ligou |
| Pulso azul a cada 1,2 s | Procurando o aparelho, durante 1 minuto |
| Azul enquanto aperta | Botão funcionando, ainda sem conexão |
| Verde por meio segundo | Conectou |
| Piscando verde, amarelo e vermelho | Carregando a força |
| Vermelho direto | Força máxima, a partir de 2 segundos |
| Apagado | Conectado e pronto, ou em espera para poupar a pilha |

Com a pilha fraca, o azul pode ficar difícil de ver. O nível da pilha aparece nos ajustes Bluetooth e é uma estimativa pela tensão.

## Botão maior

Um botão de fliperama momentâneo, normalmente aberto, pode ser soldado em paralelo com o botão da placa. Use os terminais **COM** e **NO** nos dois lados do contato original. Confira os lados com um multímetro: eles só têm continuidade quando o botão da placa é apertado.

## Gravar de novo

| Holyiot | ESP32-S3 |
| --- | --- |
| VDD | 3V3, nunca 5V |
| GND | GND |
| CLK | GPIO5 |
| DIO | GPIO4 |

O ESP32-S3 usa o firmware [XRDAP-ESP](https://github.com/Jiu-xiao/XRDAP-ESP) 0.7.0. Retire a CR2032, conecte o S3 pela USB nativa e execute:

```sh
zsh hardware/gravar-holyiot.command
```

## Compilar

Requer o Zephyr 4.5.1 e o Zephyr SDK 1.0.1, instalados em `~/zephyr-botao`.

```sh
PROJETO=~/Downloads/brincadeira-chocolate   # ajuste para a pasta do projeto
cd ~/zephyr-botao
export PATH="$PWD/.venv/bin:$PATH" ZEPHYR_BASE="$PWD/zephyr" ZEPHYR_SDK_INSTALL_DIR="$PWD/zephyr-sdk-1.0.1"
west build -p always -b holyiot_21014 -d build "$PROJETO/hardware/BotaoHolyiot"
cp build/zephyr/zephyr.hex "$PROJETO/hardware/BotaoHolyiot/botao-holyiot.hex"
```

O firmware usa cerca de 23 KB dos 24 KB de RAM. Para medir as pilhas de execução pela SWD, acrescente `-- -DEXTRA_CONF_FILE=medir.conf`. O filtro de contato é o `Botao.h` do ESP32-C3, com o mesmo teste em `hardware/teste.cpp`.
