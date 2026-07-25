#!/bin/bash
# ============================================================
# Monta o "Sky Strike.app" — um app nativo de verdade.
#
# O executável é um binário Cocoa + WKWebView (tools/launcher.m),
# não um script. Isso importa por dois motivos concretos:
#
#   • O jogo abre numa JANELA DO APP: sem abas, sem barra de
#     endereço, ícone no Dock, tela cheia nativa. Antes o app só
#     disparava o navegador, e a sensação era de site.
#
#   • Um .app cujo executável é script é atribuído pelo macOS ao
#     interpretador. O TCC registrava os pedidos como vindos de
#     "com.apple.bash" e barrava o app sem chance de autorização.
#     Um Mach-O assinado tem identidade própria.
#
# O app é AUTOCONTIDO: o jogo é copiado para dentro do bundle, então
# ele não lê nada de ~/Documents (pasta protegida) e pode ser movido
# para /Applications ou outro Mac.
#
# TROCA: o app é um retrato do código no momento da montagem. Depois
# de mexer no jogo, rode este script de novo. Para desenvolver com
# recarga ao vivo, use ./Jogar.command.
#
# Requisitos: Command Line Tools (clang + python3). Xcode não é
# necessário.
# ============================================================

set -e
cd "$(dirname "$0")/.."
RAIZ="$(pwd)"
APP="$RAIZ/Sky Strike.app"

echo ""
echo "  Montando Sky Strike.app"
echo "  ───────────────────────────────"

command -v clang >/dev/null 2>&1 || {
  echo "  ❌ clang não encontrado. Instale com: xcode-select --install"
  exit 1
}

# ---------- Ícone ----------
ICONSET="$(mktemp -d)/AppIcon.iconset"
python3 tools/make_icon.py "$ICONSET" >/dev/null
echo "  ✅ ícone gerado a partir do sprite original do Atari"

# ---------- Estrutura ----------
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"

iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/AppIcon.icns"
rm -rf "$(dirname "$ICONSET")"
echo "  ✅ AppIcon.icns"

# ---------- Info.plist ----------
# NSAllowsLocalNetworking: sem isto o App Transport Security recusaria o
# http://localhost do WKWebView (e a janela abriria em branco).
# NSHumanReadableCopyright fecha o painel "Sobre" com algo sensato.
cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>               <string>Sky Strike</string>
  <key>CFBundleDisplayName</key>        <string>Sky Strike: River Front</string>
  <key>CFBundleIdentifier</key>         <string>com.danielmanske.skystrike</string>
  <key>CFBundleVersion</key>            <string>1.0</string>
  <key>CFBundleShortVersionString</key> <string>1.0</string>
  <key>CFBundlePackageType</key>        <string>APPL</string>
  <key>CFBundleExecutable</key>         <string>skystrike</string>
  <key>CFBundleIconFile</key>           <string>AppIcon</string>
  <key>LSMinimumSystemVersion</key>     <string>11.0</string>
  <key>NSHighResolutionCapable</key>    <true/>
  <key>NSHumanReadableCopyright</key>   <string>Homenagem a Carol Shaw e ao River Raid (1982)</string>
  <key>NSAppTransportSecurity</key>
  <dict>
    <key>NSAllowsLocalNetworking</key>  <true/>
  </dict>
</dict>
</plist>
PLIST
echo "  ✅ Info.plist"

# ---------- Jogo e servidor dentro do bundle ----------
JOGO="$APP/Contents/Resources/game"
mkdir -p "$JOGO"
cp index.html styles.css "$JOGO/"
cp -R src assets vendor "$JOGO/"
cp tools/server.py "$APP/Contents/Resources/server.py"
echo "  ✅ jogo embutido ($(du -sh "$JOGO" | cut -f1)) — autocontido"

# ---------- Executável nativo (universal) ----------
# UNIVERSAL de propósito: compilado sem -arch, o clang gera apenas a
# arquitetura da máquina que montou. Um app feito num Mac com Apple
# Silicon simplesmente não abria num Mac Intel — e o erro não explica
# nada. Com as duas fatias, o mesmo .app roda nos dois.
BIN="$APP/Contents/MacOS/skystrike"
if clang -fobjc-arc -O2 \
     -arch arm64 -arch x86_64 \
     -framework Cocoa -framework WebKit \
     -mmacosx-version-min=11.0 \
     tools/launcher.m -o "$BIN" 2>/dev/null; then
  echo "  ✅ executável universal ($(lipo -archs "$BIN" | tr ' ' '+'), $(du -h "$BIN" | cut -f1))"
else
  # SDK sem a fatia do outro processador: melhor um app que roda aqui do
  # que nenhum, mas o aviso precisa aparecer para não virar surpresa.
  clang -fobjc-arc -O2 \
    -framework Cocoa -framework WebKit \
    -mmacosx-version-min=11.0 \
    tools/launcher.m -o "$BIN"
  echo "  ⚠️  executável só para $(lipo -archs "$BIN") — não abrirá em Macs de outra arquitetura"
fi

# ---------- Assinatura ad-hoc ----------
# Sem conta de desenvolvedor. Dá ao app identidade estável, o que evita o
# aviso de "app danificado" e mantém as permissões do sistema coerentes.
if codesign --force --sign - \
     --identifier com.danielmanske.skystrike \
     "$APP" >/dev/null 2>&1; then
  echo "  ✅ assinado (ad-hoc)"
else
  echo "  ⚠️  não foi possível assinar (o app ainda deve funcionar)"
fi

# O Finder guarda ícone em cache; tocar no bundle força a releitura
touch "$APP"

echo ""
echo "  Pronto: $APP"
echo ""
echo "  Clique duas vezes para jogar. Arraste para o Dock ou para"
echo "  /Applications se quiser — o app é autocontido."
echo ""
echo "  Na janela: ⌃⌘F ou o botão verde para tela cheia, ⌘Q para sair."
echo "  Depois de mexer no código, rode este script de novo."
echo ""
