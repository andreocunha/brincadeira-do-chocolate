// Teste do contato sem placa. Compilar fora da pasta do sketch.
#include <cassert>
#include "BotaoChocolate/Botao.h"

int main() {
  Botao b;
  auto ler = [&](uint32_t ms, bool apertado, Botao::Evento evento=Botao::NADA) {
    assert(b.atualizar(ms, apertado, true)==evento);
  };
  ler(0, true);
  ler(1000, true);
  assert(!b.pronto());
  ler(1001, false);
  ler(1026, false);
  assert(b.pronto());

  // Oscilação nos dois contatos, seguida de um único aperto e soltura.
  ler(1100, true);
  ler(1104, false);
  ler(1110, true);
  ler(1134, true);
  ler(1135, true, Botao::APERTOU);
  ler(3500, true);
  assert(b.segurando());
  ler(3501, false);
  ler(3508, true);
  ler(3510, false);
  ler(3535, false, Botao::SOLTOU);
  ler(3540, false);
  assert(!b.segurando());

  ler(3600, true);
  ler(3625, true, Botao::APERTOU);
  assert(b.atualizar(3630, true, false)==Botao::NADA);
  ler(3800, true);
  ler(4800, true);
  assert(!b.pronto() && !b.segurando());
  ler(4810, false);
  ler(4835, false);
  assert(b.pronto());

  // O contador de milissegundos de 32 bits volta a zero.
  ler(UINT32_MAX-12, true);
  ler(11, true);
  ler(12, true, Botao::APERTOU);
  ler(13, false);
  ler(38, false, Botao::SOLTOU);
}
