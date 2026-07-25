// ============================================================
// textButton — botão de texto reutilizável (pausa, game over).
// Retorna um Container interativo com hover/press e setLabel.
// A fonte e a cor de destaque acompanham o tema visual ativo.
// ============================================================

import themeManager from '../systems/ThemeManager.js';

export default function textButton(scene, x, y, label, callback, opts = {}) {
  const width = opts.width || 280;
  const height = opts.height || 52;
  const fontSize = opts.fontSize || 20;
  const color = opts.color !== undefined ? opts.color : themeManager.ui.accent;

  const container = scene.add.container(x, y);
  const bg = scene.add.rectangle(0, 0, width, height, 0x0a1628, 0.92)
    .setStrokeStyle(2, color, 0.85);
  const text = scene.add.text(0, 0, label, {
    fontFamily: themeManager.font,
    fontSize: `${fontSize}px`,
    fontStyle: 'bold',
    color: '#ffffff',
  }).setOrigin(0.5);

  container.add([bg, text]);
  container.setSize(width, height);
  container.setInteractive({ useHandCursor: true })
    .on('pointerover', () => {
      bg.setFillStyle(0x14304a, 1);
      text.setColor(themeManager.ui.accentText);
    })
    .on('pointerout', () => {
      bg.setFillStyle(0x0a1628, 0.92);
      text.setColor('#ffffff');
    })
    .on('pointerdown', () => container.setScale(0.96))
    .on('pointerup', () => {
      container.setScale(1);
      callback();
    });

  container.setLabel = (newLabel) => text.setText(newLabel);
  return container;
}
