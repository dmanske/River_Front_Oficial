#!/bin/bash
# ============================================================
# Instala os hooks de git do projeto (opcional, mas recomendado).
#
# Hoje há um só: o pre-commit que impede commitar mudanças no jogo
# sem remontar o Sky Strike.app (ver tools/hooks/pre-commit).
#
# Copia em vez de mexer em `git config core.hooksPath`: configuração
# de git é do usuário, e alterá-la por conta afetaria outros
# comportamentos do repositório dele sem aviso.
#
# Hooks não são versionados pelo git, então cada clone precisa rodar
# este script uma vez.
# ============================================================

set -e
cd "$(dirname "$0")/.."

DESTINO="$(git rev-parse --git-path hooks)"

if [ ! -d "$DESTINO" ]; then
  echo "  ❌ Não encontrei a pasta de hooks. Você está dentro de um repositório git?"
  exit 1
fi

echo ""
for hook in tools/hooks/*; do
  nome="$(basename "$hook")"
  alvo="$DESTINO/$nome"

  if [ -e "$alvo" ] && ! cmp -s "$hook" "$alvo"; then
    # Não sobrescrever trabalho de outra pessoa em silêncio
    cp "$alvo" "$alvo.backup"
    echo "  ℹ️  $nome já existia e era diferente — guardei em $nome.backup"
  fi

  cp "$hook" "$alvo"
  chmod +x "$alvo"
  echo "  ✅ $nome instalado"
done

echo ""
echo "  Pronto. O commit agora é barrado se o Sky Strike.app estiver"
echo "  desatualizado em relação ao código."
echo ""
echo "  Para desinstalar: rm $DESTINO/pre-commit"
echo ""
