'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

type FlickeringGridProps = {
  className?: string;
  squareSize?: number;
  gridGap?: number;
  flickerChance?: number;
  color?: [number, number, number];
  maxOpacity?: number;
};

export function FlickeringGrid({
  className,
  squareSize = 3,
  gridGap = 5,
  flickerChance = 0.08,
  color = [37, 99, 235],
  maxOpacity = 0.2,
}: FlickeringGridProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = canvas?.parentElement;
    if (!canvas || !container) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    let frame = 0;
    let columns = 0;
    let rows = 0;
    let opacity = new Float32Array(0);
    let visible = true;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const bounds = container.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(bounds.width * ratio));
      canvas.height = Math.max(1, Math.floor(bounds.height * ratio));
      canvas.style.width = `${bounds.width}px`;
      canvas.style.height = `${bounds.height}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      columns = Math.ceil(bounds.width / (squareSize + gridGap));
      rows = Math.ceil(bounds.height / (squareSize + gridGap));
      opacity = Float32Array.from({ length: columns * rows }, () => Math.random() * maxOpacity);
    };

    const draw = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      context.clearRect(0, 0, width, height);

      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const index = row * columns + column;
          if (!reducedMotion && Math.random() < flickerChance) {
            opacity[index] = Math.max(0.015, Math.min(maxOpacity, opacity[index] + (Math.random() - 0.5) * 0.07));
          }
          context.fillStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${opacity[index]})`;
          context.fillRect(column * (squareSize + gridGap), row * (squareSize + gridGap), squareSize, squareSize);
        }
      }

      if (visible && !reducedMotion) frame = window.requestAnimationFrame(draw);
    };

    const observer = new ResizeObserver(() => {
      resize();
      if (reducedMotion) draw();
    });
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      window.cancelAnimationFrame(frame);
      if (visible && !reducedMotion) frame = window.requestAnimationFrame(draw);
    });

    resize();
    draw();
    observer.observe(container);
    visibilityObserver.observe(canvas);

    return () => {
      observer.disconnect();
      visibilityObserver.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [color, flickerChance, gridGap, maxOpacity, squareSize]);

  return <canvas ref={canvasRef} aria-hidden="true" className={cn('block size-full', className)} />;
}
