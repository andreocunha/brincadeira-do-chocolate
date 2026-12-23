// Teclado HID por Bluetooth LE. Uma única tecla: Espaço (uso 0x2C).
#include <zephyr/kernel.h>
#include <zephyr/settings/settings.h>
#include <zephyr/bluetooth/bluetooth.h>
#include <zephyr/bluetooth/conn.h>
#include <zephyr/bluetooth/gatt.h>
#include <zephyr/bluetooth/uuid.h>
#include "teclado.h"

#define ESPACO 0x2C
#define RELATORIO 1
#define TIPO_ENTRADA 1
#define TIPO_SAIDA 2
#define ANUNCIO_RAPIDO_S 60

// O mesmo mapa do ESP32-C3: modificadores, reservado, 6 teclas e LEDs.
static const uint8_t mapa[] = {
	0x05, 0x01, 0x09, 0x06, 0xA1, 0x01, 0x85, RELATORIO,
	0x05, 0x07, 0x19, 0xE0, 0x29, 0xE7, 0x15, 0x00, 0x25, 0x01,
	0x75, 0x01, 0x95, 0x08, 0x81, 0x02,
	0x95, 0x01, 0x75, 0x08, 0x81, 0x01,
	0x05, 0x08, 0x19, 0x01, 0x29, 0x05, 0x95, 0x05, 0x75, 0x01, 0x91, 0x02,
	0x95, 0x01, 0x75, 0x03, 0x91, 0x01,
	0x05, 0x07, 0x19, 0x00, 0x29, 0x65, 0x15, 0x00, 0x25, 0x65,
	0x95, 0x06, 0x75, 0x08, 0x81, 0x00, 0xC0
};
static const uint8_t hid_info[] = {0x11, 0x01, 0x00, 0x02}; // HID 1.11
static const uint8_t ref_entrada[] = {RELATORIO, TIPO_ENTRADA};
static const uint8_t ref_saida[] = {RELATORIO, TIPO_SAIDA};
static uint8_t teclas[8];
static uint8_t leds;
static uint8_t protocolo = 1; // modo Report

static void (*avisar)(void);
static struct bt_conn *conexao;
static K_MUTEX_DEFINE(trava);
static atomic_t rapido;

static ssize_t ler(struct bt_conn *c, const struct bt_gatt_attr *a, void *buf,
		   uint16_t len, uint16_t off, const void *dado, uint16_t tam)
{
	return bt_gatt_attr_read(c, a, buf, len, off, dado, tam);
}
#define LEITURA(nome, dado)                                                     \
	static ssize_t nome(struct bt_conn *c, const struct bt_gatt_attr *a,        \
			    void *buf, uint16_t len, uint16_t off)                          \
	{                                                                           \
		return ler(c, a, buf, len, off, dado, sizeof(dado));                    \
	}
LEITURA(ler_mapa, mapa)
LEITURA(ler_info, hid_info)
LEITURA(ler_teclas, teclas)
LEITURA(ler_ref_entrada, ref_entrada)
LEITURA(ler_ref_saida, ref_saida)

static ssize_t ler_byte(struct bt_conn *c, const struct bt_gatt_attr *a, void *buf,
			uint16_t len, uint16_t off)
{
	return ler(c, a, buf, len, off, a->user_data, 1);
}

static ssize_t gravar_byte(struct bt_conn *c, const struct bt_gatt_attr *a, const void *buf,
			   uint16_t len, uint16_t off, uint8_t flags)
{
	if (off) {
		return BT_GATT_ERR(BT_ATT_ERR_INVALID_OFFSET);
	}
	if (len != 1) {
		return BT_GATT_ERR(BT_ATT_ERR_INVALID_ATTRIBUTE_LEN);
	}
	if (a->user_data) {
		*(uint8_t *)a->user_data = *(const uint8_t *)buf;
	}
	return len;
}

static void assinatura(const struct bt_gatt_attr *a, uint16_t valor)
{
	avisar();
}

#define CIFRADO (BT_GATT_PERM_READ_ENCRYPT | BT_GATT_PERM_WRITE_ENCRYPT)
BT_GATT_SERVICE_DEFINE(hid,
	BT_GATT_PRIMARY_SERVICE(BT_UUID_HIDS),
	BT_GATT_CHARACTERISTIC(BT_UUID_HIDS_PROTOCOL_MODE,
		BT_GATT_CHRC_READ | BT_GATT_CHRC_WRITE_WITHOUT_RESP, CIFRADO,
		ler_byte, gravar_byte, &protocolo),
	BT_GATT_CHARACTERISTIC(BT_UUID_HIDS_REPORT_MAP, BT_GATT_CHRC_READ,
		BT_GATT_PERM_READ_ENCRYPT, ler_mapa, NULL, NULL),
	BT_GATT_CHARACTERISTIC(BT_UUID_HIDS_REPORT, BT_GATT_CHRC_READ | BT_GATT_CHRC_NOTIFY,
		BT_GATT_PERM_READ_ENCRYPT, ler_teclas, NULL, NULL),
	BT_GATT_CCC(assinatura, CIFRADO),
	BT_GATT_DESCRIPTOR(BT_UUID_HIDS_REPORT_REF, BT_GATT_PERM_READ_ENCRYPT,
		ler_ref_entrada, NULL, NULL),
	BT_GATT_CHARACTERISTIC(BT_UUID_HIDS_REPORT,
		BT_GATT_CHRC_READ | BT_GATT_CHRC_WRITE | BT_GATT_CHRC_WRITE_WITHOUT_RESP,
		CIFRADO, ler_byte, gravar_byte, &leds),
	BT_GATT_DESCRIPTOR(BT_UUID_HIDS_REPORT_REF, BT_GATT_PERM_READ_ENCRYPT,
		ler_ref_saida, NULL, NULL),
	BT_GATT_CHARACTERISTIC(BT_UUID_HIDS_INFO, BT_GATT_CHRC_READ,
		BT_GATT_PERM_READ_ENCRYPT, ler_info, NULL, NULL),
	BT_GATT_CHARACTERISTIC(BT_UUID_HIDS_CTRL_POINT, BT_GATT_CHRC_WRITE_WITHOUT_RESP,
		BT_GATT_PERM_WRITE_ENCRYPT, NULL, gravar_byte, NULL),
);
// Valor do relatório de entrada: serviço, 2 x (declaração + valor), declaração, valor.
#define ENTRADA (&hid.attrs[6])

static const struct bt_data anuncio[] = {
	BT_DATA_BYTES(BT_DATA_FLAGS, (BT_LE_AD_GENERAL | BT_LE_AD_NO_BREDR)),
	BT_DATA_BYTES(BT_DATA_GAP_APPEARANCE, 0xC1, 0x03), // teclado
	BT_DATA_BYTES(BT_DATA_UUID16_ALL, BT_UUID_16_ENCODE(BT_UUID_HIDS_VAL),
		      BT_UUID_16_ENCODE(BT_UUID_BAS_VAL)),
};
static const struct bt_data resposta[] = {
	BT_DATA(BT_DATA_NAME_COMPLETE, CONFIG_BT_DEVICE_NAME, sizeof(CONFIG_BT_DEVICE_NAME) - 1),
};

static void anunciar(struct k_work *w);
static void desacelerar(struct k_work *w);
static K_WORK_DELAYABLE_DEFINE(tarefa_anunciar, anunciar);
static K_WORK_DELAYABLE_DEFINE(tarefa_desacelerar, desacelerar);

// Um minuto de anúncios a cada 30 a 50 ms. Depois, um por segundo para poupar a pilha.
static void anunciar(struct k_work *w)
{
	if (teclado_conectado()) {
		return;
	}
	bt_le_adv_stop();
	const bool r = atomic_get(&rapido);
	const struct bt_le_adv_param p = BT_LE_ADV_PARAM_INIT(BT_LE_ADV_OPT_CONN,
		r ? 0x0030 : 0x0640, r ? 0x0050 : 0x0690, NULL);
	const int erro = bt_le_adv_start(&p, anuncio, ARRAY_SIZE(anuncio),
					 resposta, ARRAY_SIZE(resposta));
	if (erro && erro != -EALREADY) {
		// A conexão anterior ainda pode estar sendo liberada.
		k_work_reschedule(&tarefa_anunciar, K_MSEC(200));
	}
}

static void desacelerar(struct k_work *w)
{
	atomic_set(&rapido, 0);
	k_work_reschedule(&tarefa_anunciar, K_NO_WAIT);
	avisar();
}

void teclado_procurar(void)
{
	if (teclado_conectado()) {
		return;
	}
	k_work_reschedule(&tarefa_desacelerar, K_SECONDS(ANUNCIO_RAPIDO_S));
	if (!atomic_set(&rapido, 1)) {
		k_work_reschedule(&tarefa_anunciar, K_NO_WAIT);
	}
}

static void ao_conectar(struct bt_conn *c, uint8_t erro)
{
	if (erro) {
		k_work_reschedule(&tarefa_anunciar, K_NO_WAIT);
		return;
	}
	k_mutex_lock(&trava, K_FOREVER);
	conexao = bt_conn_ref(c);
	k_mutex_unlock(&trava);
	k_work_cancel_delayable(&tarefa_desacelerar);
	atomic_set(&rapido, 0);
	bt_conn_set_security(c, BT_SECURITY_L2);
	avisar();
}

static void ao_desconectar(struct bt_conn *c, uint8_t motivo)
{
	k_mutex_lock(&trava, K_FOREVER);
	if (conexao) {
		bt_conn_unref(conexao);
		conexao = NULL;
	}
	k_mutex_unlock(&trava);
	avisar();
}

static void ao_liberar(void)
{
	teclado_procurar();
}

static void ao_cifrar(struct bt_conn *c, bt_security_t nivel, enum bt_security_err erro)
{
	avisar();
}

BT_CONN_CB_DEFINE(eventos) = {
	.connected = ao_conectar,
	.disconnected = ao_desconectar,
	.recycled = ao_liberar,
	.security_changed = ao_cifrar,
};

bool teclado_conectado(void)
{
	k_mutex_lock(&trava, K_FOREVER);
	const bool sim = conexao != NULL;
	k_mutex_unlock(&trava);
	return sim;
}

bool teclado_pronto(void)
{
	k_mutex_lock(&trava, K_FOREVER);
	const bool sim = conexao && bt_conn_get_security(conexao) >= BT_SECURITY_L2 &&
			 bt_gatt_is_subscribed(conexao, ENTRADA, BT_GATT_CCC_NOTIFY);
	k_mutex_unlock(&trava);
	return sim;
}

bool teclado_anuncio_rapido(void)
{
	return atomic_get(&rapido);
}

bool teclado_enviar_espaco(bool pressionado)
{
	teclas[2] = pressionado ? ESPACO : 0;
	// O ID do relatório fica no descritor de referência, fora dos 8 bytes.
	return bt_gatt_notify(NULL, ENTRADA, teclas, sizeof(teclas)) == 0;
}

int teclado_iniciar(void (*acordar)(void))
{
	avisar = acordar;
	const int erro = bt_enable(NULL);
	if (erro) {
		return erro;
	}
	settings_load();
	teclado_procurar();
	return 0;
}
