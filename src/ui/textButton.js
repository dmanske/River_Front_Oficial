// ============================================================
// textButton — botão de texto reutilizável (pausa, game over).
// Retorna um Container interativo com hover/press e setLabel.
// ============================================================

export default function textButton(scene, x, y, label, callback, opts = {}) {
  const width = opts.width || 280;
  const height = opts.height || 52;
  const fontSize = opts.fontSize || 20;
  const color = opts.color !== undefined ? opts.color : 0x00e5ff;

  const container = scene.add.container(x, y);
  const bg = scene.add.rectangle(0, 0, width, height, 0x0a1628, 0.92)
    .setStrokeStyle(2, color, 0.85);
  const text = scene.add.text(0, 0, label, {
    fontFamily: '"Segoe UI", Arial, sans-serif',
    fontSize: `${fontSize}px`,
    fontStyle: 'bold',
    color: '#ffffff',
  }).setOrigin(0.5);

  container.add([bg, text]);
  container.setSize(width, height);
  container.setInteractive({ useHandCursor: true })
    .on('pointerover', () => {
      bg.setFillStyle(0x14304a, 1);
      text.setColor('#00e5ff');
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
