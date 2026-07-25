# PRD — Sky Strike: River Front

**Versão:** 1.0  
**Data:** Julho 2026  
**Autor:** Daniel Manske  
**Status:** Em desenvolvimento ativo

---

## 1. Visão do Produto

Sky Strike: River Front é um jogo arcade de combate aéreo com rolagem vertical jogável diretamente no navegador, sem instalação. Inspirado no clássico River Raid (Atari 2600, 1982), o jogo combina a simplicidade viciante do original com mecânicas modernas de progressão roguelite, chefes multi-fase e arte procedural.

### 1.1 Proposta de Valor

- **Para jogadores casuais:** experiência arcade imediata (zero instalação, roda em qualquer navegador)
- **Para entusiastas retro:** homenagem fiel ao River Raid com mecânicas preservadas (combustível, ponte, rolagem)
- **Para desenvolvedores:** referência de arquitetura de jogo web sem bundler, com arte 100% procedural

### 1.2 Público-Alvo

| Segmento | Perfil | Motivação |
|----------|--------|-----------|
| Primário | Jogadores casuais web (18-45 anos) | Partidas rápidas, sem compromisso |
| Secundário | Fãs de jogos retro | Nostalgia + desafio moderno |
| Terciário | Desenvolvedores de jogos | Referência técnica Phaser 3 |

---

## 2. Objetivos e Métricas de Sucesso

### 2.1 Objetivos

| # | Objetivo | Prazo |
|---|----------|-------|
| O1 | Entregar experiência completa de arcade com loop de jogo satisfatório | ✅ Atingido |
| O2 | Suportar desktop e mobile com controles nativos de cada plataforma | ✅ Atingido |
| O3 | Oferecer rejogabilidade via progressão roguelite e dificuldade escalável | ✅ Atingido |
| O4 | Manter zero dependências de build (servir como arquivos estáticos) | ✅ Atingido |
| O5 | Implementar leaderboard online e modo campanha narrativo | Futuro |

### 2.2 KPIs

| Métrica | Alvo | Como medir |
|---------|------|-----------|
| Tempo médio de sessão | > 5 min | Analytics (futuro) |
| Taxa de retorno (dia seguinte) | > 30% | Analytics (futuro) |
| Setor médio alcançado (dificuldade Piloto) | 3-5 | Telemetria local |
| Tempo até primeira morte | 45-90s | Balanceamento interno |
| Performance (FPS estável) | 60 FPS em dispositivos mid-range | Teste manual |

---

## 3. Escopo Funcional

### 3.1 Core Loop

```
[Decolar] → [Voar + Atirar + Desviar] → [Gerenciar Combustível] → [Destruir Ponte]
     ↓                                                                      ↓
[Game Over]                                                     [Escolher Melhoria]
     ↑                                                                      ↓
     └─────────────────── [Repetir setor seguinte] ←────────────────────────┘
```

### 3.2 Funcionalidades Implementadas

#### F1 — Aeronave do Jogador
- Movimento lateral com inércia (aceleração + drag)
- Inclinação visual proporcional ao movimento
- Sistema de vida (HP 100, configurável)
- Sistema de combustível com dreno variável por velocidade
- Invulnerabilidade temporária pós-dano
- Bomba de área (recurso limitado)
- Disparo duplo temporário (power-up)
- Sistema de vidas (3 aviões + extra a cada 10.000 pts)
- Checkpoint na última ponte destruída

#### F2 — Geração Procedural do Rio
- Segmentos gerados em esteira com variação de largura e centro
- Ilhas que bifurcam o rio em dois canais navegáveis
- Rochas destrutíveis como obstáculos
- Decorações de margem específicas por bioma
- Período de graça no início da partida e de cada setor
- 6 biomas com paletas e decorações distintas

#### F3 — Inimigos
| Tipo | Comportamento | Quando aparece |
|------|--------------|----------------|
| Barco | Flutua no rio, tiro mirado | Desde o início |
| Helicóptero | Patrulha senoidal, rajada de 3 tiros | Após 30s |
| Torre | Estática na margem, tiro forte e lento | Setor 2+ |
| Lançador de Mísseis | Míssil teleguiado com telegraph | Setor 2+ |
| Caça (Jet) | Mergulha rápido, colisão letal | Setor 3+ |
| Navio Blindado | Alta vida, 2 torres, drops generosos | Setor 2+ (max 1 ativo) |
| Chefe | 3 fases, 3 variantes rotativas | A cada 3 setores |

#### F4 — Sistema de Combustível
- Dreno interpolado pela velocidade (lento = econômico, rápido = gasta)
- Depósitos de combustível no rio (reabastece por sobrevoo)
- Velocidade de sobrevoo afeta quanto se reabastece
- Depósitos destrutíveis (risco de perder o posto a tiros)
- Alerta visual e sonoro em combustível baixo
- Sem combustível: 3s até crash

#### F5 — Progressão por Setores
- Ponte destrutível (4 módulos) marca fim do setor
- Tela de upgrade com 3 opções aleatórias do pool de 8
- Upgrades empilháveis com limite por tipo
- Dificuldade progressiva: spawn mais frequente, inimigos mais rápidos, formações maiores
- Teto de HP inimigo para evitar "esponja de balas"

#### F6 — Sistema de Chefes
- Aparece a cada 3 setores no lugar da ponte
- 3 fases: Escoltas → Enxame de Mísseis → Núcleo Exposto
- 3 variantes rotativas com perfis de ataque distintos:
  - **Titan Dreadnought** — base equilibrada
  - **Hydra Battery** — torres rápidas, mais ágil
  - **Leviathan Carrier** — salvas de mísseis enormes, mais HP

#### F7 — Combos e Pontuação
- Abates dentro de 4s mantêm a cadeia (multiplicador até 10×)
- Pontos por sobrevivência (5/s)
- Bônus de setor (1.000 pts)
- Missão do setor com recompensa (750 pts + cura)
- Vida extra a cada 10.000 pontos

#### F8 — Temas Visuais
- **Retrô 8-bit:** pixel art fiel ao Atari, sprites originais recoloridos, fonte mono, UI chapada
- **Neon Moderno:** vetorial com contornos luminosos, cantos arredondados, sombras suaves
- Troca em tempo de jogo (regenera texturas + reinicia cena)
- Filtro de textura por tema (NEAREST para retro, LINEAR para neon)

#### F9 — Áudio
- Efeitos sonoros via Web Audio API (sintetizador procedural)
- Arquivos WAV como fallback para efeitos principais
- Controle de volume e mute
- SFX: motor, tiro, explosão, power-up, tanque cheio, alerta de combustível

#### F10 — Mobile e Responsividade
- Joystick virtual para movimento (8 direções)
- Botões dedicados (tiro, bomba, pausa)
- Detecção de orientação com overlay "gire o dispositivo"
- Scale Manager FIT com centralização automática
- Viewport configurado para impedir zoom

#### F11 — Persistência
- Save automático em LocalStorage
- Dados salvos: high score, configurações, tema, dificuldade, aeronave
- Partida em andamento pode ser retomada
- Versionamento do save para migração futura

#### F12 — Dificuldades
| Dificuldade | Spawn | Velocidade | Dano | Mira | Combustível |
|-------------|-------|-----------|------|------|-------------|
| Recruta | ×1.35 intervalo | ×0.9 | ×0.7 | ±0.22 rad | ×0.85 dreno |
| Piloto | base | base | base | ±0.12 rad | base |
| Ás | ×0.75 intervalo | ×1.15 | ×1.3 | ±0.05 rad | ×1.1 dreno |

---

## 4. Requisitos Não-Funcionais

### 4.1 Performance
- **60 FPS estável** em dispositivos mid-range (GPU integrada, 4GB RAM)
- Pool de objetos para projéteis, partículas e inimigos
- Limite de emissores de partículas simultâneos (24)
- Opção "reduzir partículas" para hardware fraco

### 4.2 Compatibilidade
- Chrome 90+, Firefox 88+, Safari 15+, Edge 90+
- iOS Safari 15+, Chrome Android 90+
- Resolução mínima: 320×480
- Resolução lógica interna: 540×960

### 4.3 Acessibilidade
- Controles responsivos a touch e teclado
- Cores de alta contraste na HUD
- Alertas visuais + sonoros (não dependem só de cor)
- Tutorial integrado na primeira partida

### 4.4 Segurança
- Sem coleta de dados pessoais
- Sem requisições de rede (jogo 100% offline após carregamento)
- Sem cookies — apenas LocalStorage para save

### 4.5 Manutenibilidade
- Configuração centralizada em `config.js` — mudança de balanceamento sem tocar em lógica
- Código em português (comentários e variáveis auxiliares)
- Arquitetura modular por cenas (Phaser Scene lifecycle)
- Zero dependências externas além do Phaser

---

## 5. Arquitetura Técnica

### 5.1 Stack

| Camada | Tecnologia |
|--------|-----------|
| Engine | Phaser 3.80 (WebGL + Canvas fallback) |
| Linguagem | JavaScript ES Modules (sem transpilação) |
| Física | Arcade Physics (Phaser built-in) |
| Áudio | Web Audio API + WAV fallback |
| Persistência | LocalStorage |
| Servidor dev | Python 3 http.server |
| Deploy | Arquivos estáticos (qualquer CDN/hosting) |

### 5.2 Fluxo de Cenas

```
Boot → Preload → Menu → Game ←→ Pause
                   ↑       ↓         
                   │    Upgrade      
                   │       ↓         
                   └── GameOver      
```

### 5.3 Padrões Utilizados

- **Object Pool** — projéteis, inimigos, partículas
- **State Machine** — estados do chefe, fases da partida
- **Observer** — eventos Phaser para desacoplamento entre sistemas
- **Factory** — TextureFactory gera todas as texturas sob demanda
- **Singleton** — AudioManager, SaveManager, ThemeManager (instância única exportada)
- **Strategy** — dois módulos de arte (retroArt/neonArt) com interface idêntica

---

## 6. Riscos e Mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|-------|---------|---------------|-----------|
| Performance em mobile antigo | Jogabilidade degradada | Média | Opção de reduzir partículas; pool de objetos limitado |
| Phaser descontinuado | Manutenção difícil | Baixa | Phaser é estável e maduro; vendor local garante versão fixa |
| Balanceamento desigual | Frustração do jogador | Média | Config centralizada permite ajuste rápido; 3 dificuldades |
| Save corrompido | Perda de progresso | Baixa | Versionamento do save; fallback para estado inicial |
| Sem teste automatizado | Regressões | Média | Validação por sintaxe + teste manual; PRD documenta comportamento esperado |

---

## 7. Roadmap

### v1.0 — MVP (atual)
- [x] Core loop completo (voar, atirar, combustível, ponte)
- [x] 7 tipos de inimigos + chefe multi-fase
- [x] 6 biomas procedurais
- [x] Sistema de upgrades roguelite
- [x] 2 temas visuais completos
- [x] Suporte mobile
- [x] Persistência local
- [x] 3 dificuldades

### v1.1 — Polish
- [ ] Efeitos de tela (CRT filter para tema retro)
- [ ] Mais variantes de chefe (4ª e 5ª)
- [ ] Animações de transição entre biomas
- [ ] Trilha sonora procedural (ambient por bioma)
- [ ] Tutorial interativo com setas visuais

### v1.2 — Expansão
- [ ] Novos power-ups (escudo, disparo triplo, bomba napalm, slow-motion)
- [ ] Modo campanha com briefings narrativos
- [ ] Sistema de conquistas / achievements
- [ ] Desafios diários (seed fixa)
- [ ] Mais aeronaves com stats únicos (cosmético → gameplay)

### v2.0 — Online
- [ ] Leaderboard global (API REST simples)
- [ ] Replay / ghost run
- [ ] PWA (instalável, offline-first)
- [ ] Modo cooperativo local (split-screen)
- [ ] Compartilhamento de score em redes sociais

---

## 8. Glossário

| Termo | Definição |
|-------|-----------|
| Setor | Trecho de jogo entre duas pontes consecutivas |
| Bioma | Paleta visual + decorações de um setor |
| Graça | Período inicial sem rochas e com canal largo |
| Combo | Sequência de abates dentro da janela de tempo |
| Upgrade | Melhoria permanente (para a partida) escolhida entre setores |
| Depósito | Posto de combustível no rio (sobrevoo = reabastecimento) |
| Checkpoint | Última ponte destruída; ponto de respawn ao perder avião |
| Variante | Versão do chefe com nome, cor e perfil de ataque próprios |

---

## 9. Referências

- [River Raid — Wikipedia](https://en.wikipedia.org/wiki/River_Raid)
- [Phaser 3 Documentation](https://photonstorm.github.io/phaser3-docs/)
- [Web Audio API — MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [Game Design Patterns — gameprogrammingpatterns.com](https://gameprogrammingpatterns.com/)
