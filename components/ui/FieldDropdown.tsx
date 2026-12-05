'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';

export default function FieldDropdown({ children, className, maxHeight = 192 }: {
  children: ReactNode;
  className: string;
  maxHeight?: number;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const field = panel?.offsetParent;
    if (!panel || !(field instanceof HTMLElement)) return;

    const viewport = window.visualViewport;
    const gutter = parseFloat(getComputedStyle(panel).getPropertyValue('--ek-menu-gutter'));
    const gap = 6;
    const place = () => {
      const rect = field.getBoundingClientRect();
      const top = viewport?.offsetTop ?? 0;
      const left = viewport?.offsetLeft ?? 0;
      const below = top + (viewport?.height ?? window.innerHeight) - rect.bottom - gap - gutter;
      const above = rect.top - top - gap - gutter;
      const desiredHeight = Math.min(maxHeight, panel.scrollHeight + panel.offsetHeight - panel.clientHeight);
      const opensUp = below < desiredHeight && above > below;

      panel.style.top = opensUp ? 'auto' : `calc(100% + ${gap}px)`;
      panel.style.bottom = opensUp ? `calc(100% + ${gap}px)` : 'auto';
      panel.style.maxHeight = `${Math.max(0, Math.min(maxHeight, opensUp ? above : below))}px`;
      panel.style.left = `${Math.max(0, left + gutter - rect.left)}px`;
      panel.style.right = `${Math.max(0, rect.right - (left + (viewport?.width ?? window.innerWidth) - gutter))}px`;
    };

    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    viewport?.addEventListener('resize', place);
    viewport?.addEventListener('scroll', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      viewport?.removeEventListener('resize', place);
      viewport?.removeEventListener('scroll', place);
    };
  }, [maxHeight, children]);

  return <div ref={panelRef} className={`absolute inset-x-0 overflow-y-auto overscroll-contain ${className}`}>{children}</div>;
}
