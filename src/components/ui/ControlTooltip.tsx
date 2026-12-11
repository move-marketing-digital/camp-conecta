import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function ControlTooltip({ children, label, className = '' }: { children: ReactNode; label: string; className?: string }) {
  const trigger = useRef<HTMLSpanElement>(null);
  const tooltip = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);

  useLayoutEffect(() => {
    const anchor = trigger.current;
    const overlay = tooltip.current;
    if (!visible || !anchor || !overlay) return;

    const bounds = anchor.getBoundingClientRect();
    const { width, height } = overlay.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const left = Math.min(Math.max(bounds.left + (bounds.width - width) / 2, 8), viewportWidth - width - 8);
    const top = bounds.top >= height + 14 ? bounds.top - height - 6 : bounds.bottom + 6;
    overlay.style.left = `${left}px`;
    overlay.style.top = `${top}px`;

    const hide = () => setVisible(false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };
    window.addEventListener('scroll', hide, { capture: true, passive: true });
    window.addEventListener('resize', hide);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [label, visible]);

  return (
    <span
      ref={trigger}
      className={`inline-flex min-w-0 ${className}`}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setVisible(true);
      }}
      onPointerLeave={(event) => {
        if (!event.currentTarget.querySelector(':focus-visible')) setVisible(false);
      }}
      onFocus={(event) => {
        if (event.target.matches(':focus-visible')) setVisible(true);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.matches(':hover')) setVisible(false);
      }}
    >
      {children}
      {visible && createPortal(
        <span
          ref={tooltip}
          aria-hidden="true"
          className="pointer-events-none camp-chamfer-sm fixed z-[60] w-max max-w-[min(20rem,calc(100%_-_1rem))] px-2 py-1 text-[11px] font-mono break-all bg-[#111010] text-white dark:bg-[#f7f7f7] dark:text-[#111010]"
        >
          {label}
        </span>,
        document.body,
      )}
    </span>
  );
}
