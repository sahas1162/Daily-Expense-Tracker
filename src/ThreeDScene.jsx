import React, { useEffect, useRef } from 'react';

const SHAPES = [
  // Floating 3D isometric cubes, octahedra, and coins in Daylight's palette
  { type: 'cube', x: -340, y: -180, z: 220, size: 46, rx: 0.4, ry: 0.7, rz: 0.1, vx: 0.0032, vy: 0.0048, vz: 0.0018, bobAmp: 14, bobSpeed: 0.0011, phase: 0.2, color: [109, 158, 128], alpha: 0.18 },
  { type: 'octa', x: 360, y: -150, z: 260, size: 44, rx: 0.8, ry: 0.2, rz: 0.5, vx: 0.0041, vy: 0.0034, vz: 0.0022, bobAmp: 16, bobSpeed: 0.0013, phase: 1.4, color: [235, 183, 121], alpha: 0.2 },
  { type: 'coin', x: -280, y: 190, z: 180, size: 38, rx: 1.1, ry: 0.3, rz: 0.2, vx: 0.0026, vy: 0.0062, vz: 0.0014, bobAmp: 12, bobSpeed: 0.001, phase: 2.3, color: [140, 130, 214], alpha: 0.17 },
  { type: 'cube', x: 310, y: 185, z: 190, size: 36, rx: 0.2, ry: 1.1, rz: 0.4, vx: 0.0035, vy: 0.0029, vz: 0.0025, bobAmp: 13, bobSpeed: 0.0012, phase: 3.1, color: [109, 158, 128], alpha: 0.16 },
  { type: 'octa', x: 20, y: -230, z: 320, size: 30, rx: 0.6, ry: 0.9, rz: 0.3, vx: 0.0045, vy: 0.004, vz: 0.002, bobAmp: 10, bobSpeed: 0.0014, phase: 4.0, color: [109, 158, 128], alpha: 0.14 },
  { type: 'coin', x: 430, y: 20, z: 300, size: 32, rx: 0.9, ry: 0.5, rz: 0.7, vx: 0.0028, vy: 0.0055, vz: 0.0016, bobAmp: 11, bobSpeed: 0.0011, phase: 5.1, color: [235, 183, 121], alpha: 0.16 },
  { type: 'octa', x: -430, y: 10, z: 310, size: 34, rx: 0.5, ry: 0.4, rz: 0.8, vx: 0.0038, vy: 0.0031, vz: 0.0024, bobAmp: 12, bobSpeed: 0.0012, phase: 2.7, color: [140, 130, 214], alpha: 0.14 },
];

function createCubeGeometry(s) {
  const h = s / 2;
  const vertices = [
    [-h, -h, -h], [h, -h, -h], [h, h, -h], [-h, h, -h],
    [-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h],
  ];
  const faces = [
    [0, 1, 2, 3],
    [5, 4, 7, 6],
    [4, 0, 3, 7],
    [1, 5, 6, 2],
    [4, 5, 1, 0],
    [3, 2, 6, 7],
  ];
  return { vertices, faces };
}

function createOctaGeometry(s) {
  const h = s * 0.72;
  const vertices = [
    [0, -h, 0], [h, 0, 0], [0, 0, h], [-h, 0, 0], [0, 0, -h], [0, h, 0],
  ];
  const faces = [
    [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1],
    [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4],
  ];
  return { vertices, faces };
}

function createCoinGeometry(s) {
  const r = s * 0.62;
  const t = s * 0.16;
  const segs = 12;
  const vertices = [];
  for (let i = 0; i < segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    vertices.push([Math.cos(a) * r, Math.sin(a) * r, -t]);
  }
  for (let i = 0; i < segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    vertices.push([Math.cos(a) * r, Math.sin(a) * r, t]);
  }
  const faces = [];
  const front = [];
  const back = [];
  for (let i = 0; i < segs; i += 1) {
    front.push(i);
    back.push(segs + (segs - 1 - i));
    const next = (i + 1) % segs;
    faces.push([i, next, segs + next, segs + i]);
  }
  faces.push(front, back);
  return { vertices, faces };
}

function rotatePoint([x, y, z], rx, ry, rz) {
  // Rotate X
  const cy = Math.cos(rx), sy = Math.sin(rx);
  const y1 = y * cy - z * sy;
  const z1 = y * sy + z * cy;
  // Rotate Y
  const cx = Math.cos(ry), sx = Math.sin(ry);
  const x2 = x * cx + z1 * sx;
  const z2 = -x * sx + z1 * cx;
  // Rotate Z
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const x3 = x2 * cz - y1 * sz;
  const y3 = x2 * sz + y1 * cz;
  return [x3, y3, z2];
}

export default function ThreeDScene() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const geometries = {
      cube: createCubeGeometry,
      octa: createOctaGeometry,
      coin: createCoinGeometry,
    };

    const items = SHAPES.map((s) => ({
      ...s,
      geo: geometries[s.type](s.size),
    }));

    let width = 0;
    let height = 0;
    let dpr = 1;
    let pointerX = 0;
    let pointerY = 0;
    let camX = 0;
    let camY = 0;
    let rafId = 0;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onPointerMove = (e) => {
      if (reducedMotion) return;
      pointerX = ((e.clientX / Math.max(width, 1)) - 0.5) * 60;
      pointerY = ((e.clientY / Math.max(height, 1)) - 0.5) * 40;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const fov = 620;
    const project = (x, y, z) => {
      const dist = fov + z;
      if (dist <= 40) return null;
      const scale = fov / dist;
      return [width / 2 + (x - camX) * scale, height / 2 + (y - camY) * scale, scale];
    };

    const drawGrid = () => {
      ctx.save();
      ctx.strokeStyle = 'rgba(130, 165, 142, 0.11)';
      ctx.lineWidth = 1;
      const floorY = 250;
      const zStart = 40;
      const zEnd = 900;
      const cols = 14;
      const spread = 1100;

      for (let i = -cols / 2; i <= cols / 2; i += 1) {
        const x = (i / (cols / 2)) * spread;
        const p1 = project(x, floorY, zStart);
        const p2 = project(x, floorY, zEnd);
        if (p1 && p2) {
          ctx.beginPath();
          ctx.moveTo(p1[0], p1[1]);
          ctx.lineTo(p2[0], p2[1]);
          ctx.stroke();
        }
      }

      for (let z = zStart; z <= zEnd; z += 75) {
        const p1 = project(-spread, floorY, z);
        const p2 = project(spread, floorY, z);
        if (p1 && p2) {
          ctx.beginPath();
          ctx.moveTo(p1[0], p1[1]);
          ctx.lineTo(p2[0], p2[1]);
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    const render = (time) => {
      camX += (pointerX - camX) * 0.05;
      camY += (pointerY - camY) * 0.05;

      ctx.clearRect(0, 0, width, height);
      drawGrid();

      const scaleFactor = width < 700 ? 0.65 : 1;

      for (const item of items) {
        if (!reducedMotion) {
          item.rx += item.vx;
          item.ry += item.vy;
          item.rz += item.vz;
        }
        const bob = reducedMotion ? 0 : Math.sin(time * item.bobSpeed + item.phase) * item.bobAmp;
        const wx = item.x * scaleFactor;
        const wy = item.y * scaleFactor + bob;
        const wz = item.z;

        const transformed = item.geo.vertices.map((v) => {
          const [rx, ry, rz] = rotatePoint(v, item.rx, item.ry, item.rz);
          return [rx + wx, ry + wy, rz + wz];
        });

        const faceList = [];
        for (const face of item.geo.faces) {
          const pts = face.map((idx) => transformed[idx]);
          const avgZ = pts.reduce((sum, p) => sum + p[2], 0) / pts.length;
          // Normal for simple directional lighting
          const v0 = pts[0], v1 = pts[1], v2 = pts[2];
          const ax = v1[0] - v0[0], ay = v1[1] - v0[1], az = v1[2] - v0[2];
          const bx = v2[0] - v0[0], by = v2[1] - v0[1], bz = v2[2] - v0[2];
          const nx = ay * bz - az * by;
          const ny = az * bx - ax * bz;
          const nz = ax * by - ay * bx;
          const len = Math.hypot(nx, ny, nz) || 1;
          // Light from top-left-front
          const light = Math.max(0.25, Math.min(1, (-nx * 0.4 - ny * 0.6 - nz * 0.65) / len * 0.5 + 0.65));
          faceList.push({ pts, avgZ, light });
        }

        faceList.sort((a, b) => b.avgZ - a.avgZ);

        const [r, g, b] = item.color;
        for (const f of faceList) {
          const projected = f.pts.map((p) => project(p[0], p[1], p[2]));
          if (projected.some((p) => !p)) continue;
          ctx.beginPath();
          ctx.moveTo(projected[0][0], projected[0][1]);
          for (let i = 1; i < projected.length; i += 1) {
            ctx.lineTo(projected[i][0], projected[i][1]);
          }
          ctx.closePath();
          const shade = f.light;
          ctx.fillStyle = `rgba(${Math.round(r * shade + 255 * (1 - shade) * 0.35)}, ${Math.round(g * shade + 255 * (1 - shade) * 0.35)}, ${Math.round(b * shade + 255 * (1 - shade) * 0.35)}, ${item.alpha})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${item.alpha * 1.45})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return <canvas ref={canvasRef} className="three-d-backdrop" aria-hidden="true" />;
}
