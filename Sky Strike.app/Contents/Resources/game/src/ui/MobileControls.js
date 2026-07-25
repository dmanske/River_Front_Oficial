// ============================================================
// MobileControls — joystick virtual à esquerda e botões de
// tiro, bomba e pausa à direita. Só é construído em dispositivos
// touch ou telas pequenas. Escreve no inputState da GameScene,
// que trata teclado e touch da mesma forma.
// ============================================================

import { GAME_CONFIG } from '../config.js';
import viewport from '../systems/Viewport.js';

const DEPTH = 110;

export default class MobileControls {
  constructor(scene, inputState) {
    this.scene = scene;
    this.input = inputState;
    this.objects = [];

    if (this.shouldShow()) this.build();
  }

  /** Touch real (celular/tablet) ou tela pequena com suporte a toque. */
  shouldShow() {
    const device = this.scene.sys.game.device;
    const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 1024;
    return device.input.touch && (device.os.android || device.os.iOS || smallScreen);
  }

  /** Os controles foram construídos? (útil para a cena decidir dicas) */
  get visible() {
    return this.objects.length > 0;
  }

  /**
   * Reconstrói os controles após um redimensionamento. Recriar é
   * preferível a reposicionar: além das posições, a zona de toque do
   * joystick e os raios dependem das dimensões da tela, e mover cada
   * peça na mão deixaria fácil esquecer uma.
   */
  rebuild() {
    this.destroy();
    if (this.shouldShow()) this.build();
  }

  destroy() {
    this.objects.forEach((o) => o.destroy());
    this.objects = [];
  }

  build() {
    const scene = this.scene;
    // Bordas REAIS da tela: o polegar procura o canto físico do
    // aparelho, não a borda da coluna de jogo.
    const W = viewport.W;
    const H = viewport.H;

    // ---------- Joystick (inferior esquerdo) ----------
    this.joyHome = { x: 92, y: H - 112 };
    this.joyRadius = 62;

    this.joyBase = scene.add.circle(this.joyHome.x, this.joyHome.y, this.joyRadius, 0x0a1628, 0.3)
      .setStrokeStyle(2, GAME_CONFIG.colors.cyan, 0.55)
      .setDepth(DEPTH).setScrollFactor(0);
    this.joyThumb = scene.add.circle(this.joyHome.x, this.joyHome.y, 26, 0x00e5ff, 0.4)
      .setDepth(DEPTH + 1).setScrollFactor(0);
    this.objects.push(this.joyBase, this.joyThumb);

    // Zona de toque do joystick: metade inferior esquerda
    const zone = scene.add.zone(0, H * 0.45, W * 0.55, H * 0.55)
      .setOrigin(0).setScrollFactor(0).setInteractive();
    this.objects.push(zone);

    this.joyPointerId = null;
    zone.on('pointerdown', (pointer) => {
      this.joyPointerId = pointer.id;
      this.moveJoystick(pointer);
    });
    zone.on('pointermove', (pointer) => {
      if (this.joyPointerId === pointer.id) this.moveJoystick(pointer);
    });
    const releaseJoy = (pointer) => {
      if (this.joyPointerId !== pointer.id) return;
      this.joyPointerId = null;
      this.input.joyX = 0;
      this.input.joyY = 0;
      this.joyThumb.setPosition(this.joyHome.x, this.joyHome.y);
    };
    zone.on('pointerup', releaseJoy);
    zone.on('pointerupoutside', releaseJoy);

    // ---------- Botão de tiro (inferior direito, segurar) ----------
    const fireBtn = this.makeButton(W - 78, H - 118, 42, 'TIRO', 0xff8c42);
    fireBtn.on('pointerdown', () => { this.input.touchFiring = true; });
    const stopFire = () => { this.input.touchFiring = false; };
    fireBtn.on('pointerup', stopFire);
    fireBtn.on('pointerupoutside', stopFire);

    // ---------- Botão de bomba (acima do tiro, toque único) ----------
    const bombBtn = this.makeButton(W - 172, H - 84, 30, 'BOMBA', 0xffd54f, 13);
    bombBtn.on('pointerdown', () => { this.input.bombPressed = true; });

    // ---------- Botão de pausa (superior direito) ----------
    const pauseBtn = this.makeButton(W - 32, 128, 19, '❚❚', 0x9fb3c8, 13);
    pauseBtn.on('pointerdown', () => this.scene.pauseGame());
  }

  moveJoystick(pointer) {
    const dx = pointer.x - this.joyHome.x;
    const dy = pointer.y - this.joyHome.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.joyRadius);
    const angle = Math.atan2(dy, dx);

    const tx = this.joyHome.x + Math.cos(angle) * clamped;
    const ty = this.joyHome.y + Math.sin(angle) * clamped;
    this.joyThumb.setPosition(tx, ty);

    // -1..1 com magnitude proporcional ao deslocamento
    this.input.joyX = (Math.cos(angle) * clamped) / this.joyRadius;
    this.input.joyY = (Math.sin(angle) * clamped) / this.joyRadius;
  }

  /** Círculo com rótulo, feedback de toque e registro para limpeza. */
  makeButton(x, y, r, label, color, fontSize = 15) {
    const bg = this.scene.add.circle(x, y, r, 0x0a1628, 0.45)
      .setStrokeStyle(2, color, 0.8)
      .setDepth(DEPTH).setScrollFactor(0)
      .setInteractive();
    const text = this.scene.add.text(x, y, label, {
      fontFamily: '"Segoe UI", Arial, sans-serif',
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0.5).setDepth(DEPTH + 1).setScrollFactor(0);

    bg.on('pointerdown', () => bg.setFillStyle(color, 0.5));
    const reset = () => bg.setFillStyle(0x0a1628, 0.45);
    bg.on('pointerup', reset);
    bg.on('pointerupoutside', reset);

    this.objects.push(bg, text);
    return bg;
  }
}
