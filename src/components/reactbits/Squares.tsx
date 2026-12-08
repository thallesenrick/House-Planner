import React, { useRef, useEffect } from 'react';

interface SquaresProps {
  direction?: 'diagonal' | 'up' | 'right' | 'down' | 'left';
  speed?: number;
  squareSize?: number;
  className?: string;
}

export const Squares: React.FC<SquaresProps> = ({
  direction = 'diagonal',
  speed = 0.25,
  squareSize = 44,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number | null>(null);
  const gridOffset = useRef({ x: 0, y: 0 });
  const hoveredSquare = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Cache CSS colors instead of calling getComputedStyle() 60 times/sec
    let borderColor = 'rgba(0,0,0,0.03)';
    let hoverFillColor = 'rgba(22,163,74,0.075)';

    const readThemeColors = () => {
      const styles = getComputedStyle(document.documentElement);
      borderColor = styles.getPropertyValue('--grid-stroke').trim() || 'rgba(0,0,0,0.03)';
      hoverFillColor = styles.getPropertyValue('--grid-hover').trim() || 'rgba(22,163,74,0.075)';
    };

    readThemeColors();

    // Only re-read colors when theme class or inline style vars change
    const themeObserver = new MutationObserver(readThemeColors);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style'],
    });

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });

    const drawGrid = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const offsetX = gridOffset.current.x % squareSize;
      const offsetY = gridOffset.current.y % squareSize;

      // Highlight hovered square (single rect draw)
      if (hoveredSquare.current) {
        const hx = hoveredSquare.current.x * squareSize - offsetX;
        const hy = hoveredSquare.current.y * squareSize - offsetY;
        ctx.fillStyle = hoverFillColor;
        ctx.fillRect(hx, hy, squareSize, squareSize);
      }

      // Single batched path for ALL grid lines (25x faster than 800 strokeRects)
      ctx.beginPath();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;

      for (let x = -offsetX; x < w + squareSize; x += squareSize) {
        const px = Math.round(x) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, h);
      }
      for (let y = -offsetY; y < h + squareSize; y += squareSize) {
        const py = Math.round(y) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(w, py);
      }
      ctx.stroke();
    };

    let lastTime = 0;
    const FRAME_INTERVAL = 33; // ~30fps is silky-smooth for slow background drift

    const updateAnimation = (now: number) => {
      requestRef.current = requestAnimationFrame(updateAnimation);
      if (document.hidden) return;
      if (now - lastTime < FRAME_INTERVAL) return;
      lastTime = now;

      const effectiveSpeed = Math.max(speed, 0.08) * 1.8;
      if (direction === 'diagonal') {
        gridOffset.current.x = (gridOffset.current.x - effectiveSpeed + squareSize) % squareSize;
        gridOffset.current.y = (gridOffset.current.y - effectiveSpeed + squareSize) % squareSize;
      } else if (direction === 'right') {
        gridOffset.current.x = (gridOffset.current.x - effectiveSpeed + squareSize) % squareSize;
      } else if (direction === 'left') {
        gridOffset.current.x = (gridOffset.current.x + effectiveSpeed + squareSize) % squareSize;
      } else if (direction === 'up') {
        gridOffset.current.y = (gridOffset.current.y + effectiveSpeed + squareSize) % squareSize;
      } else {
        gridOffset.current.y = (gridOffset.current.y - effectiveSpeed + squareSize) % squareSize;
      }

      drawGrid();
    };

    const handleMouseMove = (event: MouseEvent) => {
      const offsetX = gridOffset.current.x % squareSize;
      const offsetY = gridOffset.current.y % squareSize;
      const hx = Math.floor((event.clientX + offsetX) / squareSize);
      const hy = Math.floor((event.clientY + offsetY) / squareSize);
      hoveredSquare.current = { x: hx, y: hy };
    };

    const handleMouseLeave = () => {
      hoveredSquare.current = null;
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseleave', handleMouseLeave);
    drawGrid();
    requestRef.current = requestAnimationFrame(updateAnimation);

    return () => {
      themeObserver.disconnect();
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [direction, speed, squareSize]);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none fixed inset-0 z-0 h-full w-full ${className}`}
    />
  );
};
