import { useEffect, useRef, useState } from 'react';

export interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface Ripple {
  id: number;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  lineWidth: number;
  color: string;
}

export function createParticles(
  x: number,
  y: number,
  count: number = 20,
  colors: string[] = ['#00f5d4', '#f72585', '#fee440', '#7b2ff7']
): Particle[] {
  const particles: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const speed = 1 + Math.random() * 3;
    particles.push({
      id: Date.now() + i,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
      life: 1,
      maxLife: 30 + Math.random() * 30,
    });
  }
  return particles;
}

export function createRipple(
  x: number,
  y: number,
  color: string = '#00f5d4',
  maxRadius: number = 80
): Ripple {
  return {
    id: Date.now(),
    x,
    y,
    radius: 5,
    maxRadius,
    alpha: 1,
    lineWidth: 3,
    color,
  };
}

interface ParticleCanvasProps {
  width: number;
  height: number;
  effects: { particles: Particle[]; ripples: Ripple[] };
  onUpdate: (effects: { particles: Particle[]; ripples: Ripple[] }) => void;
}

export function ParticleCanvas({ width, height, effects, onUpdate }: ParticleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let currentParticles = [...effects.particles];
    let currentRipples = [...effects.ripples];

    function animate() {
      ctx.clearRect(0, 0, width, height);

      currentRipples = currentRipples.map((ripple) => {
        const newRadius = ripple.radius + 3;
        const newAlpha = Math.max(0, ripple.alpha - 0.02);
        const newLineWidth = Math.max(0.5, ripple.lineWidth - 0.05);

        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, newRadius, 0, Math.PI * 2);
        ctx.strokeStyle = ripple.color;
        ctx.lineWidth = newLineWidth;
        ctx.globalAlpha = newAlpha;
        ctx.stroke();
        ctx.globalAlpha = 1;

        return {
          ...ripple,
          radius: newRadius,
          alpha: newAlpha,
          lineWidth: newLineWidth,
        };
      }).filter((ripple) => ripple.alpha > 0 && ripple.radius < ripple.maxRadius);

      currentParticles = currentParticles.map((particle) => {
        const newX = particle.x + particle.vx;
        const newY = particle.y + particle.vy;
        const newLife = particle.life - 1 / particle.maxLife;
        const newAlpha = Math.max(0, newLife);

        ctx.beginPath();
        ctx.arc(newX, newY, particle.size * newAlpha, 0, Math.PI * 2);
        ctx.fillStyle = particle.color;
        ctx.globalAlpha = newAlpha;
        ctx.fill();
        ctx.globalAlpha = 1;

        return {
          ...particle,
          x: newX,
          y: newY,
          life: newLife,
          alpha: newAlpha,
        };
      }).filter((particle) => particle.life > 0);

      if (currentParticles.length > 0 || currentRipples.length > 0) {
        animationRef.current = requestAnimationFrame(animate);
      }

      if (currentParticles.length !== effects.particles.length || currentRipples.length !== effects.ripples.length) {
        onUpdate({ particles: currentParticles, ripples: currentRipples });
      }
    }

    if (effects.particles.length > 0 || effects.ripples.length > 0) {
      animationRef.current = requestAnimationFrame(animate);
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [effects, width, height, onUpdate]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{
        position: 'absolute',
        top: -10,
        left: -10,
        pointerEvents: 'none',
        zIndex: 100,
      }}
    />
  );
}

interface SVGParticleEffectsProps {
  particles: Particle[];
  ripples: Ripple[];
}

export function SVGParticleEffects({ particles, ripples }: SVGParticleEffectsProps) {
  return (
    <g>
      {ripples.map((ripple) => (
        <circle
          key={`ripple-${ripple.id}`}
          cx={ripple.x}
          cy={ripple.y}
          r={ripple.radius}
          fill="none"
          stroke={ripple.color}
          strokeWidth={ripple.lineWidth}
          opacity={ripple.alpha}
        />
      ))}
      {particles.map((particle) => (
        <circle
          key={`particle-${particle.id}`}
          cx={particle.x}
          cy={particle.y}
          r={particle.size * particle.alpha}
          fill={particle.color}
          opacity={particle.alpha}
        />
      ))}
    </g>
  );
}
