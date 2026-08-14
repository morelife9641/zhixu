'use client';

import { type CSSProperties, type KeyboardEvent, type MouseEvent, useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import styles from './accordion-gallery.module.css';

export type AccordionGalleryItem = { image: string; label?: string; link?: string; alt?: string };

type AccordionGalleryProps = {
  items: AccordionGalleryItem[];
  defaultIndex?: number;
  accentColor?: string;
  overlayColor?: string;
  textColor?: string;
  height?: number;
  gap?: number;
  radius?: number;
  expandRatio?: number;
  orientation?: 'horizontal' | 'vertical';
  duration?: number;
  ease?: string;
  parallax?: number;
  tilt?: number;
  stagger?: number;
  trigger?: 'hover' | 'click';
  showLabels?: boolean;
  grayscale?: boolean;
  className?: string;
};

export function AccordionGallery({ items, defaultIndex = 0, accentColor = '#5f8cff', overlayColor = '#09152f', textColor = '#fff', height = 560, gap = 12, radius = 20, expandRatio = 0.56, orientation = 'horizontal', duration = 0.55, ease = 'power3.out', parallax = 0.35, tilt = 3, stagger = 0.05, trigger = 'hover', showLabels = true, grayscale = false, className = '' }: AccordionGalleryProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const mediaRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const textRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const firstRunRef = useRef(true);
  const mediaSizeRef = useRef(440);
  const vertical = orientation === 'vertical';
  const count = items.length;
  const [active, setActive] = useState(Math.min(Math.max(defaultIndex, 0), Math.max(0, count - 1)));

  const applyLayout = useCallback((animate: boolean) => {
    if (!panelRefs.current.length || count === 0) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ratio = Math.min(Math.max(expandRatio, 0.2), 0.9);
    const grow = count > 1 ? (ratio * (count - 1)) / (1 - ratio) : 1;
    timelineRef.current?.kill();
    const timeline = gsap.timeline();
    const seconds = animate && !reduced ? duration : 0;

    panelRefs.current.forEach((panel, index) => {
      if (!panel) return;
      const selected = index === active;
      const rotation = selected ? 0 : index < active ? tilt : -tilt;
      timeline.to(panel, { flexGrow: selected ? grow : 1, ...(vertical ? { rotateX: -rotation } : { rotateY: rotation }), duration: seconds, ease }, 0);
      const media = mediaRefs.current[index];
      if (media) {
        const shift = Math.max(-1.5, Math.min(1.5, active - index)) * parallax * mediaSizeRef.current * 0.06;
        timeline.to(media, { xPercent: -50, yPercent: -50, x: vertical ? 0 : selected ? 0 : shift, y: vertical ? selected ? 0 : shift : 0, '--ag-gray': grayscale ? selected ? 0 : 1 : 0, '--ag-dim': selected ? 0 : 0.28, duration: seconds, ease }, 0);
      }
      const labelParts = [barRefs.current[index], textRefs.current[index]].filter(Boolean);
      if (showLabels && labelParts.length) timeline.to(labelParts, { opacity: selected ? 1 : 0, x: selected ? 0 : -12, duration: selected ? seconds : seconds * 0.6, ease, stagger: selected && !reduced ? stagger : 0 }, 0);
    });
    timelineRef.current = timeline;
  }, [active, count, duration, ease, expandRatio, grayscale, parallax, showLabels, stagger, tilt, vertical]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => {
      const rect = root.getBoundingClientRect();
      const total = vertical ? rect.height : rect.width;
      const usable = Math.max(total - gap * (count - 1), 120);
      mediaSizeRef.current = Math.max(160, usable * Math.min(Math.max(expandRatio, 0.2), 0.9) * 1.18);
      root.style.setProperty('--ag-media-size', `${mediaSizeRef.current}px`);
      applyLayout(!firstRunRef.current);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [applyLayout, count, expandRatio, gap, vertical]);

  useEffect(() => { applyLayout(!firstRunRef.current); firstRunRef.current = false; }, [applyLayout]);
  useEffect(() => () => {
    timelineRef.current?.kill();
  }, []);

  const onClick = (index: number, event: MouseEvent<HTMLAnchorElement>) => {
    if (!items[index]?.link || index !== active) event.preventDefault();
    if (index !== active) setActive(index);
  };
  const onKeyDown = (index: number, event: KeyboardEvent<HTMLAnchorElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') { event.preventDefault(); setActive((index + 1) % count); }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') { event.preventDefault(); setActive((index - 1 + count) % count); }
  };
  const customProperties = { '--ag-accent': accentColor, '--ag-overlay': overlayColor, '--ag-text': textColor, '--ag-gap': `${gap}px`, '--ag-radius': `${radius}px`, height: vertical ? `${Math.round(height * 1.6)}px` : `${height}px` } as CSSProperties;

  return (
    <div ref={rootRef} className={`${styles.gallery} ${vertical ? styles.vertical : ''} ${className}`.trim()} style={customProperties} role="list" aria-label="织序产品界面">
      {items.map((item, index) => {
        const selected = index === active;
        return (
          <a key={item.image} ref={(node) => { panelRefs.current[index] = node; }} className={`${styles.panel} ${selected ? styles.active : ''}`} href={item.link || '#product-gallery-title'} onClick={(event) => onClick(index, event)} onMouseEnter={() => { if (trigger === 'hover') setActive(index); }} onFocus={() => setActive(index)} onKeyDown={(event) => onKeyDown(index, event)} role="listitem" aria-current={selected ? 'true' : undefined} aria-label={item.label}>
            <span className={styles.frame}><span className={styles.media} ref={(node) => { mediaRefs.current[index] = node; }}><img src={item.image} alt={item.alt || item.label || ''} draggable={false} /></span><span className={styles.overlay} aria-hidden="true" /></span>
            {showLabels ? <span className={styles.label} aria-hidden="true"><span className={styles.bar} ref={(node) => { barRefs.current[index] = node; }} /><span className={styles.text} ref={(node) => { textRefs.current[index] = node; }}>{item.label}</span></span> : null}
          </a>
        );
      })}
    </div>
  );
}
