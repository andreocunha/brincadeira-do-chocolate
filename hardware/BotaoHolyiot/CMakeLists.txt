# Holyiot-21014 (nRF52810) | Zephyr 4.5.1. Veja README.md nesta pasta.
cmake_minimum_required(VERSION 3.20.0)
find_package(Zephyr REQUIRED HINTS $ENV{ZEPHYR_BASE})
project(botao_chocolate LANGUAGES C CXX)
target_sources(app PRIVATE src/main.cpp src/teclado.c)
# Botao.h é o mesmo filtro de contato usado e testado no ESP32-C3.
target_include_directories(app PRIVATE ../BotaoChocolate)
