#!/bin/bash
# ============================================================
# SKY STRIKE: RIVER FRONT — atalho de terminal.
#
# Delega para o Jogar.command para não haver duas implementações
# de servidor divergindo (a versão antiga daqui fixava a porta
# 8000 e falhava sem explicação se ela estivesse ocupada).
# ============================================================

cd "$(dirname "$0")" || exit 1
exec ./Jogar.command
