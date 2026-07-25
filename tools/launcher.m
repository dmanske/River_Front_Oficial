// ============================================================
// Sky Strike — lançador nativo (Cocoa + WKWebView)
//
// Por que existe um binário de verdade aqui, em vez de um script:
//
//   1. NAVEGADOR. Antes o app só abria uma aba no navegador, com
//      abas, barra de endereço e a sensação de "site", não de jogo.
//      Aqui a janela é do próprio app: sem abas, sem URL, ícone no
//      Dock, tela cheia nativa pelo botão verde ou ⌃⌘F.
//
//   2. IDENTIDADE NO SISTEMA. Um .app cujo executável é script
//      shell é atribuído pelo macOS ao INTERPRETADOR: o TCC
//      registrava os pedidos como vindos de "com.apple.bash" e o
//      app era barrado sem chance de autorização. Um Mach-O
//      assinado tem identidade própria.
//
// Ainda há um servidor HTTP local (tools/server.py) por um motivo
// só: o jogo usa ES Modules, que são recusados via file:// mesmo
// dentro do WKWebView. O servidor escuta apenas em 127.0.0.1 e é
// filho deste processo — quando a janela fecha, ele morre.
//
// Compilado por tools/make_app.sh. Não é preciso Xcode, só as
// Command Line Tools.
// ============================================================

#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

// Porta preferida. É a mesma do Jogar.command de propósito: o progresso
// vive no localStorage, que o navegador separa por origem, então manter a
// porta faz o save do app e o do modo desenvolvimento serem o mesmo.
static const int kPortaPreferida = 8000;

@interface AppDelegate : NSObject <NSApplicationDelegate, WKNavigationDelegate>
@property(strong) NSWindow *janela;
@property(strong) WKWebView *web;
@property(strong) NSTask *servidor;
@property(strong) NSTextField *aviso;
@end

@implementation AppDelegate

// ----------------------------------------------------------
// Servidor
// ----------------------------------------------------------

/// Sobe o server.py e devolve a porta que ele anunciou, ou 0 em falha.
- (int)iniciarServidor {
  NSString *recursos = [[NSBundle mainBundle] resourcePath];
  NSString *script = [recursos stringByAppendingPathComponent:@"server.py"];
  NSString *jogo = [recursos stringByAppendingPathComponent:@"game"];

  self.servidor = [[NSTask alloc] init];
  // /usr/bin/env resolve o python3 do PATH; um app lançado pelo Finder
  // recebe PATH mínimo, mas /usr/bin/python3 (Command Line Tools) está lá.
  self.servidor.launchPath = @"/usr/bin/env";
  self.servidor.arguments = @[ @"python3", @"-u", script, jogo,
                               [NSString stringWithFormat:@"%d", kPortaPreferida] ];

  NSPipe *saida = [NSPipe pipe];
  self.servidor.standardOutput = saida;
  self.servidor.standardError = [NSPipe pipe];

  NSError *erro = nil;
  if (![self.servidor launchAndReturnError:&erro]) {
    [self falhar:[NSString stringWithFormat:@"Não consegui iniciar o servidor local.\n\n%@",
                  erro.localizedDescription ?: @"python3 não encontrado."]];
    return 0;
  }

  // Espera a linha "PORT <n>". Ler o anúncio é mais confiável que
  // adivinhar a porta dos dois lados e torcer para coincidir.
  NSFileHandle *fh = saida.fileHandleForReading;
  NSMutableData *acumulado = [NSMutableData data];
  NSDate *limite = [NSDate dateWithTimeIntervalSinceNow:10.0];

  while ([limite timeIntervalSinceNow] > 0) {
    NSData *pedaco = [fh availableData];
    if (pedaco.length == 0) break;  // servidor fechou o stream: morreu
    [acumulado appendData:pedaco];

    NSString *texto = [[NSString alloc] initWithData:acumulado encoding:NSUTF8StringEncoding];
    NSRange r = [texto rangeOfString:@"PORT "];
    if (r.location != NSNotFound) {
      NSString *resto = [texto substringFromIndex:NSMaxRange(r)];
      int porta = [resto intValue];
      if (porta > 0) return porta;
    }
  }

  [self falhar:@"O servidor local não respondeu.\n\nVerifique se o python3 está instalado (xcode-select --install)."];
  return 0;
}

- (void)falhar:(NSString *)mensagem {
  NSAlert *a = [[NSAlert alloc] init];
  a.alertStyle = NSAlertStyleCritical;
  a.messageText = @"Sky Strike";
  a.informativeText = mensagem;
  [a runModal];
  [NSApp terminate:nil];
}

// ----------------------------------------------------------
// Ciclo de vida
// ----------------------------------------------------------
- (void)applicationDidFinishLaunching:(NSNotification *)nota {
  [self montarMenu];

  int porta = [self iniciarServidor];
  if (porta == 0) return;  // falhar: já encerrou

  [self montarJanela];

  NSURL *url = [NSURL URLWithString:[NSString stringWithFormat:@"http://localhost:%d/", porta]];
  [self.web loadRequest:[NSURLRequest requestWithURL:url]];
}

- (void)montarJanela {
  // Janela deitada: o jogo ajusta o mundo à proporção da janela, então
  // uma janela larga mostra mais cenário em vez de barras nas laterais.
  NSRect quadro = NSMakeRect(0, 0, 1180, 740);
  NSWindowStyleMask estilo = NSWindowStyleMaskTitled | NSWindowStyleMaskClosable
                           | NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable;

  self.janela = [[NSWindow alloc] initWithContentRect:quadro
                                           styleMask:estilo
                                             backing:NSBackingStoreBuffered
                                               defer:NO];
  self.janela.title = @"Sky Strike: River Front";
  self.janela.minSize = NSMakeSize(480, 360);
  self.janela.backgroundColor = [NSColor blackColor];
  // Permite a tela cheia nativa (botão verde e ⌃⌘F)
  self.janela.collectionBehavior |= NSWindowCollectionBehaviorFullScreenPrimary;
  [self.janela center];

  WKWebViewConfiguration *cfg = [[WKWebViewConfiguration alloc] init];
  // Sem exigir gesto para tocar áudio: o jogo tem som próprio e o
  // usuário já "gesticulou" ao abrir o app.
  cfg.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeNone;

  // Chaves internas do WebKit, por isso protegidas: fullScreenEnabled faz
  // a tecla F do jogo (Fullscreen API) funcionar dentro do WKWebView, e
  // developerExtrasEnabled libera o inspetor pelo menu de contexto.
  @try { [cfg.preferences setValue:@YES forKey:@"fullScreenEnabled"]; } @catch (id e) {}
  @try { [cfg.preferences setValue:@YES forKey:@"developerExtrasEnabled"]; } @catch (id e) {}

  self.web = [[WKWebView alloc] initWithFrame:quadro configuration:cfg];
  self.web.navigationDelegate = self;
  self.web.allowsMagnification = NO;
  self.web.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
  // O canvas do jogo já pinta o fundo; deixar o webview opaco em preto
  // evita um flash branco no primeiro quadro.
  @try { [self.web setValue:@NO forKey:@"drawsBackground"]; } @catch (id e) {}

  self.janela.contentView = self.web;
  [self.janela makeKeyAndOrderFront:nil];
  [self.janela makeFirstResponder:self.web];  // teclas vão para o jogo
}

/// Menu mínimo, mas necessário: sem barra de menu, ⌘Q não funciona e o
/// app só poderia ser encerrado à força.
- (void)montarMenu {
  NSMenu *barra = [[NSMenu alloc] init];

  NSMenuItem *itemApp = [[NSMenuItem alloc] init];
  NSMenu *menuApp = [[NSMenu alloc] init];
  [menuApp addItemWithTitle:@"Sobre o Sky Strike"
                     action:@selector(orderFrontStandardAboutPanel:)
              keyEquivalent:@""];
  [menuApp addItem:[NSMenuItem separatorItem]];
  [menuApp addItemWithTitle:@"Ocultar" action:@selector(hide:) keyEquivalent:@"h"];
  [menuApp addItem:[NSMenuItem separatorItem]];
  [menuApp addItemWithTitle:@"Encerrar Sky Strike" action:@selector(terminate:) keyEquivalent:@"q"];
  itemApp.submenu = menuApp;
  [barra addItem:itemApp];

  NSMenuItem *itemJanela = [[NSMenuItem alloc] init];
  NSMenu *menuJanela = [[NSMenu alloc] initWithTitle:@"Janela"];
  NSMenuItem *cheia = [[NSMenuItem alloc] initWithTitle:@"Tela Cheia"
                                                 action:@selector(toggleFullScreen:)
                                          keyEquivalent:@"f"];
  cheia.keyEquivalentModifierMask = NSEventModifierFlagControl | NSEventModifierFlagCommand;
  [menuJanela addItem:cheia];
  [menuJanela addItemWithTitle:@"Recarregar" action:@selector(recarregar:) keyEquivalent:@"r"];
  itemJanela.submenu = menuJanela;
  [barra addItem:itemJanela];

  NSApp.mainMenu = barra;
}

- (void)recarregar:(id)remetente {
  [self.web reload];
}

- (void)webView:(WKWebView *)web
    didFailProvisionalNavigation:(WKNavigation *)nav
                       withError:(NSError *)erro {
  // Erro de carregamento é sintoma de servidor fora do ar. Sem aviso, a
  // janela ficaria preta e indistinguível de um jogo que não desenhou.
  [self falhar:[NSString stringWithFormat:@"Não consegui carregar o jogo.\n\n%@",
                erro.localizedDescription]];
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)app {
  return YES;
}

- (void)applicationWillTerminate:(NSNotification *)nota {
  // O servidor é filho deste processo: encerrar aqui evita deixar um
  // python órfão segurando a porta 8000 depois de fechar o jogo.
  if (self.servidor.isRunning) [self.servidor terminate];
}

@end

int main(int argc, const char *argv[]) {
  (void)argc; (void)argv;
  @autoreleasepool {
    NSApplication *app = [NSApplication sharedApplication];
    app.activationPolicy = NSApplicationActivationPolicyRegular;  // ícone no Dock
    AppDelegate *delegado = [[AppDelegate alloc] init];
    app.delegate = delegado;
    [app run];
  }
  return 0;
}
