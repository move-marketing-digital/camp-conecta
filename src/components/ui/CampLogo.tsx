export function CampConectaLogo({ compact = false, stackOnMobile = false }: { compact?: boolean; stackOnMobile?: boolean }) {
  const layout = stackOnMobile
    ? 'flex-col items-start gap-0.5 sm:flex-row sm:items-baseline sm:gap-2.5'
    : 'items-baseline gap-1 min-[375px]:gap-2.5';
  const caption = stackOnMobile
    ? 'gap-1 text-[8px] leading-none tracking-[0.2em] sm:gap-1.5 sm:text-[11px] sm:leading-normal'
    : 'gap-1.5 text-[9px] tracking-[0.12em] min-[375px]:text-[11px] min-[375px]:tracking-[0.2em]';

  return (
    <span className={`inline-flex whitespace-nowrap shrink-0 select-none ${layout}`}>
      <span className={compact ? 'font-bold text-sm' : 'font-bold text-base sm:text-lg'}>
        Camp
      </span>
      <span className={`inline-flex items-center font-mono font-semibold uppercase text-[var(--camp-ink-300)] ${caption}`}>
        <span className={`size-1.5 bg-[#ff351a] inline-block shrink-0 ${stackOnMobile ? 'max-sm:size-1' : ''}`} aria-hidden="true" />
        <span>Conecta</span>
      </span>
    </span>
  );
}
