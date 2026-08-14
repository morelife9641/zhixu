'use client';

import Link from 'next/link';
import {
  type CSSProperties,
  type MouseEventHandler,
  type ReactNode,
  type Ref,
  useEffect,
  useRef,
} from 'react';
import { Color, Mesh, Program, Renderer, Triangle } from 'ogl';
import styles from './specular-button.module.css';

type SpecularButtonProps = {
  children: ReactNode;
  href?: string;
  size?: 'sm' | 'md' | 'lg';
  radius?: number;
  tint?: string;
  tintOpacity?: number;
  blur?: number;
  textColor?: string;
  lineColor?: string;
  baseColor?: string;
  intensity?: number;
  shineSize?: number;
  shineFade?: number;
  thickness?: number;
  speed?: number;
  followMouse?: boolean;
  proximity?: number;
  autoAnimate?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement | HTMLAnchorElement>;
  type?: 'button' | 'submit' | 'reset';
  className?: string;
};

type EffectConfig = {
  radius: number;
  lineColor: string;
  baseColor: string;
  intensity: number;
  shineSize: number;
  shineFade: number;
  thickness: number;
  speed: number;
  followMouse: boolean;
  proximity: number;
  autoAnimate: boolean;
};

const padding = 20;
const vertex = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;
const fragment = `#version 300 es
precision highp float;
uniform vec2 uCenter;
uniform vec2 uHalfSize;
uniform float uRadius;
uniform float uAngle;
uniform float uPx;
uniform vec3 uLineColor;
uniform vec3 uBaseColor;
uniform float uIntensity;
uniform float uShineSize;
uniform float uShineFade;
uniform float uThickness;
uniform float uBaseWidth;
out vec4 fragColor;

float sdRoundedRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float gaussianLine(float d, float sigma) {
  float x = d / (sigma + 1e-6);
  float k = mix(1.0, 1.6, smoothstep(0.0, 1.5, x));
  return exp(-k * x * x);
}

void main() {
  vec2 p = gl_FragCoord.xy - uCenter;
  float d = sdRoundedRect(p, uHalfSize, uRadius);
  vec2 light = vec2(cos(uAngle), sin(uAngle));
  float base = (1.0 - smoothstep(0.0, uBaseWidth, abs(d))) * 0.45;
  vec2 normal = normalize(p / (uHalfSize * uHalfSize) + 1e-6);
  float phi = acos(clamp(abs(dot(normal, light)), 0.0, 1.0));
  float rim = 1.0 - smoothstep(uShineSize - uShineFade, uShineSize + uShineFade + 1e-4, phi);
  float line = gaussianLine(d, uThickness);
  float edgeClamp = 1.0 - smoothstep(0.5 * uPx, 3.0 * uPx, abs(d));
  float highlight = line * rim * edgeClamp * uIntensity;
  vec3 color = uBaseColor * base + uLineColor * highlight;
  fragColor = vec4(color, clamp(base + highlight, 0.0, 1.0));
}
`;

export function SpecularButton({
  children,
  href,
  size = 'md',
  radius = 10,
  tint = '#1764f4',
  tintOpacity = 1,
  blur = 0,
  textColor = '#ffffff',
  lineColor = '#ffffff',
  baseColor = '#8eafff',
  intensity = 1.15,
  shineSize = 12,
  shineFade = 38,
  thickness = 1,
  speed = 0.26,
  followMouse = true,
  proximity = 220,
  autoAnimate = false,
  disabled = false,
  fullWidth = false,
  onClick,
  type = 'button',
  className = '',
}: SpecularButtonProps) {
  const rootRef = useRef<HTMLButtonElement | HTMLAnchorElement>(null);
  const effectRef = useRef<HTMLSpanElement>(null);
  const propsRef = useRef<EffectConfig>({ radius, lineColor, baseColor, intensity, shineSize, shineFade, thickness, speed, followMouse, proximity, autoAnimate });
  propsRef.current = { radius, lineColor, baseColor, intensity, shineSize, shineFade, thickness, speed, followMouse, proximity, autoAnimate };

  useEffect(() => {
    const button = rootRef.current;
    const effect = effectRef.current;
    if (!button || !effect) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const renderer = new Renderer({ webgl: 2, alpha: true, premultipliedAlpha: true, antialias: true, dpr });
    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const geometry = new Triangle(gl);
    if (geometry.attributes.uv) delete geometry.attributes.uv;
    const program = new Program(gl, {
      vertex,
      fragment,
      uniforms: {
        uCenter: { value: [0, 0] }, uHalfSize: { value: [1, 1] }, uRadius: { value: 0 },
        uAngle: { value: 2.4 }, uPx: { value: dpr }, uLineColor: { value: [1, 1, 1] },
        uBaseColor: { value: [0.56, 0.69, 1] }, uIntensity: { value: 1 },
        uShineSize: { value: 0.2 }, uShineFade: { value: 0.66 }, uThickness: { value: 1 }, uBaseWidth: { value: dpr },
      },
    });
    const mesh = new Mesh(gl, { geometry, program });
    effect.appendChild(gl.canvas);

    const measured = { width: 1, height: 1 };
    const resize = () => {
      const rect = button.getBoundingClientRect();
      measured.width = rect.width;
      measured.height = rect.height;
      renderer.setSize(rect.width + padding * 2, rect.height + padding * 2);
      program.uniforms.uCenter.value = [(padding + rect.width / 2) * dpr, (padding + rect.height / 2) * dpr];
      program.uniforms.uHalfSize.value = [(rect.width / 2) * dpr, (rect.height / 2) * dpr];
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(button);
    resize();

    let pointerAngle: number | null = null;
    let proximityAmount = 0;
    const onPointerMove = (event: PointerEvent) => {
      const rect = button.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const deltaX = Math.max(rect.left - event.clientX, 0, event.clientX - rect.right);
      const deltaY = Math.max(rect.top - event.clientY, 0, event.clientY - rect.bottom);
      const distance = Math.hypot(deltaX, deltaY);
      pointerAngle = distance === 0
        ? Math.atan2(2 / rect.height, -2 / rect.width) + ((event.clientX - centerX) / rect.width) * 0.3
        : Math.atan2(centerY - event.clientY, event.clientX - centerX);
      const point = Math.max(0, 1 - distance / Math.max(propsRef.current.proximity, 1));
      proximityAmount = point * point * (3 - 2 * point);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const line = new Color();
    const base = new Color();
    let angle = 2.4;
    let idleAngle = 2.4;
    let brightness = 0;
    let last = performance.now();
    let animationFrame = 0;
    let visible = true;
    const render = (now: number) => {
      const delta = Math.min((now - last) / 1000, 0.05);
      last = now;
      const config = propsRef.current;
      idleAngle += config.speed * delta;
      const steer = config.followMouse && pointerAngle !== null && (!config.autoAnimate || proximityAmount > 0);
      const target = steer ? pointerAngle as number : idleAngle;
      const difference = ((target - angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      angle += difference * (1 - Math.exp(-delta * 7));
      const brightnessTarget = config.autoAnimate ? 1 : proximityAmount;
      brightness += (brightnessTarget - brightness) * (1 - Math.exp(-delta * 8));
      line.set(config.lineColor);
      base.set(config.baseColor);
      program.uniforms.uAngle.value = angle;
      program.uniforms.uRadius.value = Math.min(config.radius, Math.min(measured.width, measured.height) / 2) * dpr;
      program.uniforms.uLineColor.value = [line.r, line.g, line.b];
      program.uniforms.uBaseColor.value = [base.r, base.g, base.b];
      program.uniforms.uIntensity.value = config.intensity * brightness;
      program.uniforms.uShineSize.value = config.shineSize * Math.PI / 180;
      program.uniforms.uShineFade.value = config.shineFade * Math.PI / 180;
      program.uniforms.uThickness.value = config.thickness * dpr;
      renderer.render({ scene: mesh });
      if (visible && !document.hidden) animationFrame = requestAnimationFrame(render);
    };
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !animationFrame) animationFrame = requestAnimationFrame(render);
      if (!visible && animationFrame) { cancelAnimationFrame(animationFrame); animationFrame = 0; }
    });
    intersectionObserver.observe(button);
    animationFrame = requestAnimationFrame(render);

    return () => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      if (effect.contains(gl.canvas)) effect.removeChild(gl.canvas);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  const style = {
    '--sb-radius': `${radius}px`,
    '--sb-tint': tint,
    '--sb-tint-opacity': tintOpacity,
    '--sb-blur': `${blur}px`,
    '--sb-text-color': textColor,
  } as CSSProperties;
  const classes = `${styles.button} ${styles[size]} ${fullWidth ? styles.full : ''} ${disabled ? styles.disabled : ''} ${className}`.trim();
  const content = <><span ref={effectRef} className={styles.fx} aria-hidden="true" /><span className={styles.label}>{children}</span></>;

  if (href) {
    return <Link ref={rootRef as Ref<HTMLAnchorElement>} href={href} className={classes} style={style} aria-disabled={disabled || undefined} tabIndex={disabled ? -1 : undefined} onClick={onClick as MouseEventHandler<HTMLAnchorElement>}>{content}</Link>;
  }
  return <button ref={rootRef as Ref<HTMLButtonElement>} type={type} disabled={disabled} className={classes} style={style} onClick={onClick as MouseEventHandler<HTMLButtonElement>}>{content}</button>;
}
