// Botão da Brincadeira do Chocolate | Holyiot-21014 (nRF52810), pilha CR2032.
// Envia a barra de espaço enquanto o botão está apertado. O navegador calcula a força.
#include <zephyr/kernel.h>
#include <zephyr/drivers/adc.h>
#include <zephyr/drivers/gpio.h>
#include <zephyr/sys/reboot.h>
#include <zephyr/bluetooth/services/bas.h>
#include "Botao.h"
#include "teclado.h"

static const gpio_dt_spec chave = GPIO_DT_SPEC_GET(DT_ALIAS(sw0), gpios);
static const gpio_dt_spec vermelho = GPIO_DT_SPEC_GET(DT_ALIAS(led0_red), gpios);
static const gpio_dt_spec verde = GPIO_DT_SPEC_GET(DT_ALIAS(led0_green), gpios);
static const gpio_dt_spec azul = GPIO_DT_SPEC_GET(DT_ALIAS(led0_blue), gpios);
static const adc_dt_spec tensao = ADC_DT_SPEC_GET(DT_PATH(zephyr_user));

K_SEM_DEFINE(acordou, 0, 1);
static void acordar() { k_sem_give(&acordou); }
static void ao_mexer(const device *, gpio_callback *, uint32_t) { acordar(); }

static void luz(bool r, bool g, bool b) {
  gpio_pin_set_dt(&vermelho, r);
  gpio_pin_set_dt(&verde, g);
  gpio_pin_set_dt(&azul, b);
}

// Estimativa simples para CR2032: 3,0 V é cheia e 2,2 V é vazia.
static void medir_pilha() {
  int16_t bruto = 0;
  adc_sequence leitura{};
  leitura.buffer = &bruto;
  leitura.buffer_size = sizeof(bruto);
  if (adc_sequence_init_dt(&tensao, &leitura) || adc_read_dt(&tensao, &leitura)) return;
  int32_t mv = bruto;
  if (adc_raw_to_millivolts_dt(&tensao, &mv)) return;
  bt_bas_set_battery_level(uint8_t(CLAMP((mv - 2200) / 8, 1, 100)));
}

int main() {
  gpio_pin_configure_dt(&chave, GPIO_INPUT);
  gpio_pin_configure_dt(&vermelho, GPIO_OUTPUT_INACTIVE);
  gpio_pin_configure_dt(&verde, GPIO_OUTPUT_INACTIVE);
  gpio_pin_configure_dt(&azul, GPIO_OUTPUT_INACTIVE);
  static gpio_callback aviso;
  gpio_init_callback(&aviso, ao_mexer, BIT(chave.pin));
  gpio_add_callback(chave.port, &aviso);
  gpio_pin_interrupt_configure_dt(&chave, GPIO_INT_EDGE_BOTH);

  // Mostra que ligou, mesmo antes do Bluetooth.
  luz(true, true, true);
  k_msleep(200);
  luz(false, false, false);

  if (teclado_iniciar(acordar)) sys_reboot(SYS_REBOOT_COLD);
  if (!adc_channel_setup_dt(&tensao)) medir_pilha();

  Botao botao;
  bool enviado = false, estavaPronto = false, sincronizado = true, fechadoAntes = false;
  uint32_t apertouEm = 0, prontoEm = 0;

  while (true) {
    const uint32_t agora = k_uptime_get_32();
    const bool fechado = gpio_pin_get_dt(&chave) > 0;
    const bool pronto = teclado_pronto();
    const auto evento = botao.atualizar(agora, fechado, pronto);

    if (pronto && !estavaPronto) {
      prontoEm = agora;
      sincronizado = false;  // começa informando que a tecla está solta
      medir_pilha();
    }
    if (!pronto) enviado = false;
    estavaPronto = pronto;

    if (evento == Botao::APERTOU) apertouEm = agora;
    // Repete até entrar na fila: perder a soltura deixaria a tecla presa.
    if (pronto && (!sincronizado || enviado != botao.segurando())) {
      const bool alvo = botao.segurando();
      if (teclado_enviar_espaco(alvo)) {
        enviado = alvo;
        sincronizado = true;
      }
    }
    if (evento == Botao::SOLTOU) medir_pilha();
    // Um aperto sem conexão volta a anunciar rápido.
    if (fechado && !fechadoAntes) teclado_procurar();
    fechadoAntes = fechado;

    const bool procurando = teclado_anuncio_rapido();
    const bool festejando = pronto && agora - prontoEm < 600;
    if (botao.segurando()) {
      // Verde, amarelo e vermelho acompanham a força. Aceso direto é o máximo.
      const uint32_t tempo = agora - apertouEm;
      const bool aceso = tempo >= 2000 || tempo % 240 < 120;
      luz(aceso && tempo >= 800, aceso && tempo < 1500, false);
    } else if (!pronto && fechado) {
      luz(false, false, true);   // contato fechado, ainda sem conexão
    } else if (festejando) {
      luz(false, true, false);   // acabou de conectar
    } else {
      luz(false, false, procurando && agora % 1200 < 60);
    }

    const bool pendente = pronto && (!sincronizado || enviado != botao.segurando());
    const bool atento = fechado || pendente || botao.segurando() || (pronto && !botao.pronto()) ||
                        (evento != Botao::NADA);
    if (atento) k_sem_take(&acordou, K_MSEC(5));
    else if (festejando || procurando || (!pronto && teclado_conectado())) k_sem_take(&acordou, K_MSEC(30));
    else k_sem_take(&acordou, K_FOREVER);
  }
}
