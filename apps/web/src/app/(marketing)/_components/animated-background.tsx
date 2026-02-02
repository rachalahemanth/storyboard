"use client";

import { useEffect, useRef } from "react";

export function AnimatedBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    let time = 0;
    let frame = 0;

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      time += 0.005;

      const lines: number[] = [];
      let currentY = 0;

      while (currentY < canvas.height) {
        lines.push(currentY);
        const progress = currentY / canvas.height;
        const gap = 32 + (1 - progress) * 90;
        currentY += gap;
      }

      lines.forEach((yPosition, i) => {
        ctx.beginPath();

        const progress = yPosition / canvas.height;
        const opacity = 0.05 + progress * 0.08;
        ctx.strokeStyle = `rgba(56, 189, 248, ${opacity})`;
        ctx.lineWidth = 1.2;

        const amplitude = 14 + Math.sin(i * 0.5) * 10;
        const frequency = 0.006 + (i % 5) * 0.002;
        const speed = 0.5 + (i % 4) * 0.2;
        const phase = i * 1.2;

        for (let x = 0; x < canvas.width; x += 5) {
          const y = yPosition + Math.sin(x * frequency + time * speed + phase) * amplitude;

          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }

        ctx.stroke();
      });

      frame = requestAnimationFrame(animate);
    };

    frame = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("resize", resizeCanvas);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full"
      style={{ pointerEvents: "none" }}
      aria-hidden
    />
  );
}
