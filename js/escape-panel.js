// Shared 540 x 960 playfield coordinates. Each trap supplies its own lever.
function drawEscapeHud(c, n, last, ttl, drawLever) {
  const ink = '#100a21', gold = '#ffd56a', mint = '#57fff4', ice = '#e6faff';
  c.save();
  c.textBaseline = 'alphabetic';
  function box(x, y, w, h, col) {
    c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  for (const [p, color] of [[0, ink], [3, gold], [5, '#382344'], [8, '#100d26']]) {
    box(57 + p, 742 + p, 426 - 2*p, 179 - 2*p, color);
    box(50 + p, 749 + p, 440 - 2*p, 165 - 2*p, color);
    box(53 + p, 745 + p, 434 - 2*p, 173 - 2*p, color);
  }
  const ok = n === 8;
  const title = ok ? 'MAX' : 'BREAK FREE';
  c.font = '24px "THS VRAM"';
  c.textAlign = 'center';
  c.strokeStyle = ink;
  c.lineWidth = 4;
  c.strokeText(title, 270, 778);
  c.fillStyle = ok ? mint : gold;
  c.fillText(title, 270, 778);
  for (const s of [-1, 1]) {
    const on = ok || s === -(last || 1);
    for (let i = 0; i < 2; i++)
      for (let j = -6; j <= 6; j++) box(260 + s * (91 + 34 * i + 21 - Math.abs(j) * 3), 813 + j * 4, 20, 4, on ? mint : '#564669');
  }
  drawLever();
  for (let i = 0; i < 8; i++) {
    box(84 + 47 * i, 863, 43, 19, '#847198');
    box(86 + 47 * i, 865, 39, 15, i < n ? mint : '#2d2346');
    if (i < n) box(87 + 47 * i, 865, 37, 3, ice);
  }
  box(84, 894, 372, 7, '#462641');
  box(84, 894, 372 * ttl, 7, ttl < .35 ? "#ff4558" : gold);
  c.restore();
}
