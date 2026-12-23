#pragma once
#include <stdint.h>

// As bordas precisam ficar estáveis por 25 ms. Depois de ligar ou reconectar,
// só aceitamos um novo aperto se o contato já foi visto aberto e estável.
class Botao {
 public:
  enum Evento { NADA, APERTOU, SOLTOU };

  Evento atualizar(uint32_t agora, bool contatoFechado, bool conectado) {
    if (!conectado) {
      ligado = armado = pressionado = false;
      return NADA;
    }
    if (!ligado || leitura != contatoFechado) {
      ligado = true;
      leitura = contatoFechado;
      mudouEm = agora;
      return NADA;
    }
    if (agora - mudouEm < 25) return NADA;
    if (!armado) {
      armado = !leitura;
      return NADA;
    }
    if (pressionado == leitura) return NADA;
    pressionado = leitura;
    return pressionado ? APERTOU : SOLTOU;
  }

  bool pronto() const { return armado; }
  bool segurando() const { return pressionado; }

 private:
  uint32_t mudouEm = 0;
  bool ligado = false, armado = false, leitura = false, pressionado = false;
};
