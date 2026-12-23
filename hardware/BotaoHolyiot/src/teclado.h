#pragma once
#include <stdbool.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

// `acordar` é chamado quando a conexão muda. Pode vir de outra thread.
int teclado_iniciar(void (*acordar)(void));
bool teclado_conectado(void);
// Conectado, com criptografia e com o computador ouvindo as teclas.
bool teclado_pronto(void);
// Verdadeiro se o pacote entrou na fila. Se falso, tente de novo.
bool teclado_enviar_espaco(bool pressionado);
// Volta a anunciar rápido por um minuto, se não houver conexão.
void teclado_procurar(void);
bool teclado_anuncio_rapido(void);

#ifdef __cplusplus
}
#endif
