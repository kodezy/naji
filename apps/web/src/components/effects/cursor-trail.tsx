import { useEffect, useRef } from "react";

const LIFETIME_MS = 380;
const MAX_POINTS = 48;
const MAX_WIDTH = 2;
const ALPHA = 0.22;

type Point = { x: number; y: number; at: number };

function isEnabled() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  return fine && !reduced;
}

export function CursorTrail() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");

    if (!element || !context || !isEnabled()) {
      return;
    }

    const points: Point[] = [];
    const color = getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim() || "#f4f4f5";
    let frame = 0;

    function resize() {
      const ratio = window.devicePixelRatio || 1;

      if (!element || !context) {
        return;
      }

      element.width = window.innerWidth * ratio;
      element.height = window.innerHeight * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.lineCap = "round";
      context.strokeStyle = color;
    }

    function draw(now: number) {
      if (!element || !context) {
        return;
      }

      while (points.length > 0 && now - (points[0]?.at ?? now) > LIFETIME_MS) {
        points.shift();
      }

      context.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let index = 1; index < points.length; index += 1) {
        const from = points[index - 1];
        const to = points[index];

        if (!from || !to) {
          continue;
        }

        const life = 1 - (now - to.at) / LIFETIME_MS;

        context.globalAlpha = Math.max(life, 0) * ALPHA;
        context.lineWidth = Math.max(life, 0) * MAX_WIDTH;
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        context.stroke();
      }

      frame = points.length > 0 ? requestAnimationFrame(draw) : 0;
    }

    function move(event: PointerEvent) {
      if (event.pointerType !== "mouse") {
        return;
      }

      points.push({ x: event.clientX, y: event.clientY, at: performance.now() });

      if (points.length > MAX_POINTS) {
        points.shift();
      }

      if (frame === 0) {
        frame = requestAnimationFrame(draw);
      }
    }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-[100] size-full" />;
}
