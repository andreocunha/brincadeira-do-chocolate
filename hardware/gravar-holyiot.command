#!/bin/zsh
# Grava o botão na Holyiot-21014 usando um ESP32-S3 com o firmware XRDAP.
set -eu
cd "${0:A:h}"
hex=BotaoHolyiot/botao-holyiot.hex
ocd=(~/Library/Arduino15/packages/esp32/tools/openocd-esp32/*/bin/openocd(Nn))
if (( ! ${#ocd} )); then
  print 'OpenOCD ausente. Instale o pacote de placas esp32 da Espressif no Arduino.'
  exit 1
fi
raiz="${ocd[-1]:h:h}"
print 'Retire a CR2032 e confira: VDD-3V3, GND-GND, CLK-GPIO5, DIO-GPIO4.'
print 'A gravação substituirá o programa atual da Holyiot. O pareamento é mantido.'
read -r 'resposta?Digite GRAVAR para continuar ou pressione Enter para cancelar. '
if [[ "$resposta" != GRAVAR ]]; then
  print 'Cancelado.'
  exit 0
fi
"${ocd[-1]}" -s "$raiz/share/openocd/scripts" -f interface/cmsis-dap.cfg -f target/nordic/nrf52.cfg \
  -c 'gdb port disabled; tcl port disabled; telnet port disabled; adapter speed 1000' \
  -c "program $hex verify reset exit"
print 'Gravação concluída. Procure Botao Chocolate no Bluetooth.'
