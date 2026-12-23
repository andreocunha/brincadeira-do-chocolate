#!/bin/zsh
# Grava apenas a placa escolhida pelo usuário. Funciona de qualquer diretório.
set -eu
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "${0:A:h}"
if ! command -v arduino-cli >/dev/null; then
  print 'Arduino CLI ausente. Consulte hardware/README.md para usar a IDE.'
  exit 1
fi
portas=(/dev/cu.usbmodem*(N) /dev/cu.usbserial*(N) /dev/cu.wchusbserial*(N) /dev/cu.SLAB_USBtoUART*(N))
if (( $# > 1 )); then
  print 'Uso: zsh gravar.command [porta USB]'
  exit 1
elif (( $# == 1 )); then
  porta="$1"
elif (( ${#portas} == 1 )); then
  porta="$portas[1]"
elif (( ${#portas} == 0 )); then
  print 'Nenhuma placa USB encontrada. Conecte o ESP32-C3 com um cabo de dados e tente de novo.'
  exit 1
else
  print 'Há mais de uma porta USB. Desconecte as outras placas ou passe a porta do C3 como argumento.'
  print -l -- "${portas[@]}"
  exit 1
fi
if [[ "$porta" != /dev/cu.* || ! -c "$porta" ]]; then
  print 'Porta serial inválida.'
  exit 1
fi
print "Confira se a porta $porta é a do ESP32-C3 Super Mini."
print 'A gravação substituirá o programa atual dessa placa.'
read -r 'resposta?Digite GRAVAR para continuar ou pressione Enter para cancelar. '
if [[ "$resposta" != GRAVAR ]]; then
  print 'Cancelado.'
  exit 0
fi
arduino-cli compile --fqbn 'esp32:esp32:esp32c3:CDCOnBoot=cdc,FlashMode=dio' \
  --port "$porta" --upload --verify BotaoChocolate
print 'Gravação concluída. Solte o botão e tecle RESET na placa. Procure Botao Chocolate no Bluetooth.'
