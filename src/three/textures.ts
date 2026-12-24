import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get 2D canvas context');
  return [canvas, ctx];
}

export function createWoodTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.045) * 8 + Math.sin(y * 0.18) * 3;
    const tone = 228 + Math.floor((Math.sin(y * 0.12 + wave * 0.1) + 1) * 12);
    ctx.fillStyle = `rgb(${tone}, ${tone - 3}, ${tone - 7})`;
    ctx.fillRect(0, y, 512, 2);
  }

  for (let i = 0; i < 65; i++) {
    const y = (i * 47) % 512;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.045)';
    ctx.fillRect(0, y, 512, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  return tex;
}

export function createMatTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.03)';
    ctx.fillRect(x, 0, 2, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 7);
  return tex;
}

export function createFolderLabelTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 340);
  ctx.fillStyle = '#ccb389';
  ctx.fillRect(0, 0, 512, 340);

  ctx.strokeStyle = '#9a7e53';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 476, 304);

  ctx.fillStyle = '#33291f';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('RELEASE QUEUE // PRs', 40, 74);

  ctx.fillStyle = '#5c4d3b';
  ctx.font = '18px monospace';
  ctx.fillText('ORIGIN: AI-CODING-AGENTS', 40, 114);
  ctx.fillText('STATUS: UNVERIFIED DIFFS', 40, 146);

  ctx.save();
  ctx.translate(320, 232);
  ctx.rotate(-0.14);
  ctx.strokeStyle = '#a83428';
  ctx.lineWidth = 5;
  ctx.strokeRect(-110, -34, 220, 68);
  ctx.fillStyle = '#a83428';
  ctx.font = 'bold 30px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('REVIEW REQ', 0, 11);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPagerTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#1b261d';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#7cd188';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('ON-CALL // P04', 18, 48);
  ctx.font = '18px monospace';
  ctx.fillText('QUEUE: 06 PRs', 18, 86);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
