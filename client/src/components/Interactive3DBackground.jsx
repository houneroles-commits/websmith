import React, { useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext.jsx';

/**
 * Interactive 3D perspective background rendered on HTML5 Canvas.
 * Projects 3D geometric nodes and wireframe polyhedra with real-time
 * pointer tilt, scroll parallax, and click-triggered pulse waves.
 */
export function Interactive3DBackground({ className = '', density = 34 }) {
  const canvasRef = useRef(null);
  const { theme } = useApp();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId = null;

    let width = (canvas.width = canvas.offsetWidth);
    let height = (canvas.height = canvas.offsetHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth;
      height = canvas.height = canvas.offsetHeight;
    };
    window.addEventListener('resize', handleResize);

    // Build 3D points + rotating wireframe octahedron vertices
    const points = Array.from({ length: density }, (_, i) => ({
      x: (Math.random() - 0.5) * 900,
      y: (Math.random() - 0.5) * 560,
      z: (Math.random() - 0.5) * 500,
      size: 1.8 + (i % 3) * 1.1,
      accent: i % 4 === 0,
    }));

    const cubeSize = 140;
    const cubeVerts = [
      [-1, -1, -1],
      [1, -1, -1],
      [1, 1, -1],
      [-1, 1, -1],
      [-1, -1, 1],
      [1, -1, 1],
      [1, 1, 1],
      [-1, 1, 1],
    ].map(([x, y, z]) => ({ x: x * cubeSize, y: y * cubeSize, z: z * cubeSize }));

    const cubeEdges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];

    let targetRotX = 0.25;
    let targetRotY = 0.35;
    let rotX = 0.25;
    let rotY = 0.35;
    let pulse = 0;

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      targetRotY = nx * 0.9;
      targetRotX = -ny * 0.6;
    };

    const onClick = () => {
      pulse = 1;
    };

    const parent = canvas.parentElement || canvas;
    parent.addEventListener('pointermove', onPointerMove);
    parent.addEventListener('click', onClick);

    const project = (pt, rx, ry, offsetX = 0, offsetY = 0) => {
      // Rotate Y
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const x1 = pt.x * cosY - pt.z * sinY;
      const z1 = pt.z * cosY + pt.x * sinY;

      // Rotate X
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const y2 = pt.y * cosX - z1 * sinX;
      const z2 = z1 * cosX + pt.y * sinX;

      const fov = 540;
      const scale = fov / Math.max(120, fov + z2 + 240);
      return {
        x: width * 0.5 + offsetX + x1 * scale,
        y: height * 0.5 + offsetY + y2 * scale,
        scale,
        z: z2,
      };
    };

    let t = 0;
    const render = () => {
      t += 0.004;
      pulse = Math.max(0, pulse - 0.025);
      rotX += (targetRotX - rotX) * 0.06;
      rotY += (targetRotY - rotY) * 0.06;

      ctx.clearRect(0, 0, width, height);

      const isDark = theme === 'dark';
      const baseRgb = isDark ? '248, 249, 252' : '11, 15, 25';
      const accentRgb = '255, 107, 0';

      // Project & connect 3D lattice nodes
      const projected = points.map((p) => ({
        ...p,
        ...project(p, rotX + Math.sin(t) * 0.08, rotY + t * 0.35),
      }));

      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const dx = projected[i].x - projected[j].x;
          const dy = projected[i].y - projected[j].y;
          const dist = Math.hypot(dx, dy);
          if (dist < 145) {
            const alpha = (1 - dist / 145) * (isDark ? 0.22 : 0.14);
            ctx.strokeStyle =
              projected[i].accent || projected[j].accent
                ? `rgba(${accentRgb}, ${alpha * 1.4})`
                : `rgba(${baseRgb}, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(projected[i].x, projected[i].y);
            ctx.lineTo(projected[j].x, projected[j].y);
            ctx.stroke();
          }
        }
      }

      for (const p of projected) {
        const r = Math.max(1.2, p.size * p.scale * (1 + pulse * 0.45));
        ctx.fillStyle = p.accent
          ? `rgba(${accentRgb}, ${0.55 + pulse * 0.35})`
          : `rgba(${baseRgb}, ${isDark ? 0.38 : 0.25})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Project & draw interactive 3D wireframe forge cube on the right side
      const cubeOffsetX = width > 768 ? width * 0.22 : 0;
      const cubeScaleBoost = 1 + pulse * 0.14;
      const projVerts = cubeVerts.map((v) =>
        project(
          { x: v.x * cubeScaleBoost, y: v.y * cubeScaleBoost, z: v.z * cubeScaleBoost },
          rotX * 1.2 + t * 0.45,
          rotY * 1.2 + t * 0.7,
          cubeOffsetX,
          0
        )
      );

      ctx.strokeStyle = `rgba(${accentRgb}, ${0.28 + pulse * 0.35})`;
      ctx.lineWidth = 1.4;
      for (const [a, b] of cubeEdges) {
        ctx.beginPath();
        ctx.moveTo(projVerts[a].x, projVerts[a].y);
        ctx.lineTo(projVerts[b].x, projVerts[b].y);
        ctx.stroke();
      }

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      parent.removeEventListener('pointermove', onPointerMove);
      parent.removeEventListener('click', onClick);
    };
  }, [theme, density]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`absolute inset-0 w-full h-full pointer-events-none ${className}`}
    />
  );
}
