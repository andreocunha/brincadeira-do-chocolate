// ESP32-C3 Super Mini | Arduino-ESP32 3.3.12, placa ESP32C3 Dev Module.
// Contato normalmente aberto entre GPIO4 e GND. Alimentação via USB-C.
// Uma única tecla: Espaço (uso HID 0x2C). O navegador calcula a força.
#include <Arduino.h>
#include <atomic>
#include <BLEDevice.h>
#include <BLEHIDDevice.h>
#include <BLESecurity.h>
#include "Botao.h"

#if !defined(CONFIG_IDF_TARGET_ESP32C3) || !defined(CONFIG_NIMBLE_ENABLED)
#error "Use ESP32C3 Dev Module com o pacote esp32 da Espressif 3.3.12."
#endif

constexpr int PINO_BOTAO = 4;
constexpr int PINO_LED = 8;  // LED azul ativo em LOW. Use -1 se não existir na sua placa.
constexpr uint8_t ESPACO = 0x2C;
constexpr uint8_t RELATORIO = 1;

// Teclado HID padrão: modificadores, reservado, 6 posições de teclas e saída de LEDs.
static uint8_t mapa[] = {
  0x05,0x01, 0x09,0x06, 0xA1,0x01, 0x85,RELATORIO,
  0x05,0x07, 0x19,0xE0, 0x29,0xE7, 0x15,0x00, 0x25,0x01,
  0x75,0x01, 0x95,0x08, 0x81,0x02,
  0x95,0x01, 0x75,0x08, 0x81,0x01,
  0x05,0x08, 0x19,0x01, 0x29,0x05, 0x95,0x05, 0x75,0x01, 0x91,0x02,
  0x95,0x01, 0x75,0x03, 0x91,0x01,
  0x05,0x07, 0x19,0x00, 0x29,0x65, 0x15,0x00, 0x25,0x65,
  0x95,0x06, 0x75,0x08, 0x81,0x00, 0xC0
};

static BLECharacteristic *entrada;
static std::atomic<bool> inscrito(false), pareado(false);
static Botao botao;
static uint32_t apertouEm;

class Conexao : public BLEServerCallbacks {
  void onDisconnect(BLEServer *) override {
    inscrito = false;
    pareado = false;
  }
};

class Seguranca : public BLESecurityCallbacks {
  void onAuthenticationComplete(ble_gap_conn_desc *desc, int status) override {
    pareado = status == 0 && desc && desc->sec_state.encrypted;
  }
};

class Assinatura : public BLECharacteristicCallbacks {
  void onSubscribe(BLECharacteristic *, ble_gap_conn_desc *, uint16_t valor) override {
    inscrito = (valor & 1) != 0;
  }
};

void enviarEspaco(bool pressionado) {
  // BLE transporta o ID no descritor de referência, fora dos 8 bytes.
  uint8_t teclas[8] = {};
  if (pressionado) teclas[2] = ESPACO;
  entrada->setValue(teclas, sizeof(teclas));
  entrada->notify();
}

void setup() {
  pinMode(PINO_BOTAO, INPUT_PULLUP);
  if (PINO_LED >= 0) {
    pinMode(PINO_LED, OUTPUT);
    digitalWrite(PINO_LED, HIGH);
  }
  Serial.begin(115200);
  BLEDevice::init("Botao Chocolate");
  static BLESecurity seguranca;
  seguranca.setCapability(ESP_IO_CAP_NONE);
  seguranca.setAuthenticationMode(true, false, true);
  BLEDevice::setSecurityCallbacks(new Seguranca());

  BLEServer *servidor = BLEDevice::createServer();
  servidor->setCallbacks(new Conexao());
  servidor->advertiseOnDisconnect(true);
  static BLEHIDDevice teclado(servidor);
  // manufacturer() cria a característica opcional antes da escrita.
  teclado.manufacturer()->setValue("Brincadeira do Chocolate");
  // O helper da versão 3.3.12 transmite o byte alto primeiro.
  // O campo PnP usa little-endian para o ID da Espressif (0x02E5) e versão 1.0.
  teclado.pnp(0x01, 0xE502, 0x0000, 0x0001);
  teclado.hidInfo(0, 0x02);
  teclado.reportMap(mapa, sizeof(mapa));
  entrada = teclado.inputReport(RELATORIO);
  entrada->setCallbacks(new Assinatura());
  uint8_t vazio[8] = {};
  entrada->setValue(vazio, sizeof(vazio));
  teclado.outputReport(RELATORIO)->setValue(vazio, 1);
  teclado.setBatteryLevel(100); // Alimentação USB, sem medição de bateria.
  teclado.startServices();

  BLEAdvertising *anuncio = BLEDevice::getAdvertising();
  anuncio->setAppearance(HID_KEYBOARD);
  anuncio->addServiceUUID(teclado.hidService()->getUUID());
  anuncio->setScanResponse(true);
  BLEDevice::startAdvertising();
  Serial.println("Botao Chocolate: aguardando pareamento.");
}

void loop() {
  const uint32_t agora = millis();
  const bool fechado = digitalRead(PINO_BOTAO) == LOW;
  const bool prontoAntes = botao.pronto();
  const auto evento = botao.atualizar(agora, fechado, inscrito && pareado);
  if (botao.pronto() && !prontoAntes) {
    enviarEspaco(false);
    Serial.println("Teclado pronto.");
  }
  if (evento == Botao::APERTOU) {
    apertouEm = agora;
    enviarEspaco(true);
    Serial.println("Apertou");
  } else if (evento == Botao::SOLTOU) {
    enviarEspaco(false);
    Serial.printf("Soltou em %lu ms\n", (unsigned long)(agora - apertouEm));
  }

  if (PINO_LED >= 0) {
    // Antes de parear, o LED permite conferir a ligação entre GPIO4 e GND.
    bool aceso = !botao.pronto() && (fechado || agora % 1200 < 120);
    if (botao.segurando()) {
      const uint32_t tempo = agora - apertouEm;
      aceso = tempo >= 2000 || (tempo % 240 < 120);
    }
    digitalWrite(PINO_LED, aceso ? LOW : HIGH);
  }
  delay(4);
}
