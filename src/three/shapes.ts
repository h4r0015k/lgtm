import * as THREE from 'three';

function createRoundedRectShape(w: number, h: number, radius: number): THREE.Shape {
  const r = Math.min(radius, w / 2 - 0.001, h / 2 - 0.001);
  const hw = w / 2;
  const hh = h / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

export function createRoundedSlab(
  w: number,
  h: number,
  d: number,
  radius: number,
  bevel = 0.008,
): THREE.ExtrudeGeometry {
  const shape = createRoundedRectShape(Math.max(0.01, w - bevel * 2), Math.max(0.01, d - bevel * 2), radius);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, h - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.center();
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function createRoundedPanel(
  w: number,
  h: number,
  d: number,
  radius: number,
  bevel = 0.012,
): THREE.ExtrudeGeometry {
  const shape = createRoundedRectShape(Math.max(0.01, w - bevel * 2), Math.max(0.01, h - bevel * 2), radius);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, d - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

export function createBezelFrame(
  outerW: number,
  outerH: number,
  innerW: number,
  innerH: number,
  innerOffsetY: number,
  depth: number,
  radius: number,
): THREE.ExtrudeGeometry {
  const shape = createRoundedRectShape(outerW, outerH, radius);
  const ihw = innerW / 2;
  const ihh = innerH / 2;
  const hole = new THREE.Path();
  hole.moveTo(-ihw, innerOffsetY - ihh);
  hole.lineTo(-ihw, innerOffsetY + ihh);
  hole.lineTo(ihw, innerOffsetY + ihh);
  hole.lineTo(ihw, innerOffsetY - ihh);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 12,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

export function createSculptedKeycap(w: number, h: number, d: number): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0) {
      pos.setX(i, pos.getX(i) * 0.77);
      pos.setZ(i, pos.getZ(i) * 0.75);
    }
  }
  geo.computeVertexNormals();
  return geo;
}
