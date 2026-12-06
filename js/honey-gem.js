// Bake the convex crystal once. Pixel-centre sampling keeps edges crisp at sprite scale.
const HoneyGemArt = (() => {
  const SIZE = 32, COUNT = 36, PERIOD = 1.2;
  const palette = [0x784000, 0xb85c00, 0xe68a00, 0xffab00, 0xffc107, 0xffe033, 0xfff176, 0xfff9c4];
  function bake() {
    const started = performance.now();
    const canvas = document.createElement('canvas');
    canvas.width = COUNT * SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(canvas.width, SIZE);
    const vertices = [], faces = [];
    const halfDepth = Math.sqrt(3) * .30 / 2;
    for (const [radius, z] of [[.65, halfDepth], [1, 0], [.65, -halfDepth]]) {
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        vertices.push([radius * Math.sin(a), -radius * Math.cos(a), z]);
      }
    }
    faces.push([0,1,2,3,4,5], [17,16,15,14,13,12]);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      faces.push([i, i+6, j+6, j], [i+6, i+12, j+12, j+6]);
    }
    for (let frame = 0; frame < COUNT; frame++) {
      const a = frame * 2 * Math.PI / COUNT;
      const c = Math.cos(a), s = Math.sin(a);
      const points = vertices.map(([x,y,z]) => [x*c + z*s, y, z*c - x*s]);
      const pixels = new Uint8Array(SIZE * SIZE);
      for (const indices of faces) {
        const poly = indices.map(i => points[i]);
        const [p,q,r] = poly;
        const u = q.map((v,i) => v-p[i]), v = r.map((n,i) => n-p[i]);
        const nx = u[1]*v[2]-u[2]*v[1], ny = u[2]*v[0]-u[0]*v[2], nz = u[0]*v[1]-u[1]*v[0];
        if (nz <= 1e-9) continue;
        const length = Math.hypot(nx,ny,nz);
        const light = (-.48*nx - .60*ny + .64*nz) / length;
        const gloss = (-.265*nx - .331*ny + .906*nz) / length;
        const color = gloss > .96 ? 7 : Math.min(6, Math.max(1, Math.round(3 + 3*light)));
        const edges = poly.map(([x0,y0], i) => {
          const [x1,y1] = poly[(i+1) % poly.length];
          return [y0-y1, x1-x0, x0*y1-x1*y0];
        });
        for (let y = 0; y < SIZE; y++) {
          for (let x = 0; x < SIZE; x++) {
            const px = (x + .5 - SIZE/2) / 15, py = (y + .5 - SIZE/2) / 15;
            let inside = true;
            for (const edge of edges) {
              if (edge[0]*px + edge[1]*py + edge[2] < -1e-9) { inside = false; break; }
            }
            if (inside) pixels[y*SIZE+x] = color;
          }
        }
      }
      for (let i = 0; i < pixels.length; i++) {
        if (!pixels[i]) continue;
        const edge = !pixels[i-1] || !pixels[i+1] || !pixels[i-SIZE] || !pixels[i+SIZE];
        const rgb = palette[edge ? 0 : pixels[i]];
        const dst = (Math.floor(i / SIZE)*canvas.width + frame*SIZE + i%SIZE)*4;
        image.data.set([rgb >> 16, (rgb >> 8)&255, rgb&255, 255], dst);
      }
    }
    ctx.putImageData(image,0,0);
    return { canvas, buildMs:performance.now()-started };
  }
  return { SIZE, COUNT, PERIOD, bake };
})();
