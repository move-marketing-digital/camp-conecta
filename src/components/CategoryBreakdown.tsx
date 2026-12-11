import type { Participant, ParticipantCategory } from '../types/participant';

export type CategoryFilter = ParticipantCategory | null;

interface CategoryBreakdownProps {
  participants: Participant[];
  selectedCategory: CategoryFilter;
  onSelectCategory: (category: CategoryFilter) => void;
}

export function CategoryBreakdown({
  participants,
  selectedCategory,
  onSelectCategory,
}: CategoryBreakdownProps) {
  const counts = new Map<ParticipantCategory, number>();
  for (const p of participants) {
    const segs = p.categories?.length ? p.categories : [p.category];
    for (const seg of new Set(segs)) {
      counts.set(seg, (counts.get(seg) ?? 0) + 1);
    }
  }
  if (selectedCategory !== null && !counts.has(selectedCategory)) {
    counts.set(selectedCategory, 0);
  }

  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);

  return (
    <section
      id="segmentos"
      tabIndex={-1}
      aria-label="Filtrar por segmento"
      className="scroll-mt-16 pt-5 pb-1 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.14em] text-[#6a6764] dark:text-[#a39994]">
          Segmentos
        </span>
        {selectedCategory !== null && (
          <button
            type="button"
            onClick={() => onSelectCategory(null)}
            className="text-xs font-medium text-[#d42a10] dark:text-[#ff6b54] hover:underline cursor-pointer"
          >
            Limpar segmento
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2" data-testid="segment-filter-pills">
        <button
          type="button"
          onClick={() => onSelectCategory(null)}
          aria-pressed={selectedCategory === null}
          className={`camp-octa-sm inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCategory === null
              ? '[--octa-bg:var(--camp-acao-bg)] [--octa-border:var(--camp-acao-bg)] text-[var(--camp-acao-ink)]'
              : 'camp-octa-interactive [--octa-bg:var(--camp-bg-100)] [--octa-border:var(--camp-line-100)] hover:[--octa-bg:var(--camp-bg-200)] text-[#4d4a48] dark:text-[#cec3be]'
          }`}
        >
          <span>Todos</span>
          <span
            className={`font-mono text-[11px] tabular-nums ${
              selectedCategory === null
                ? 'text-[#ff351a] dark:text-[#b4230e]'
                : 'text-[#6a6764] dark:text-[#a39994]'
            }`}
          >
            {participants.length}
          </span>
        </button>

        {sorted.map(([category, count]) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => onSelectCategory(active ? null : category)}
              aria-pressed={active}
              className={`camp-octa-sm inline-flex max-w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium cursor-pointer ${
                active
                  ? '[--octa-bg:var(--camp-acao-bg)] [--octa-border:var(--camp-acao-bg)] text-[var(--camp-acao-ink)]'
                  : 'camp-octa-interactive [--octa-bg:var(--camp-bg-100)] [--octa-border:var(--camp-line-100)] hover:[--octa-bg:var(--camp-bg-200)] text-[#4d4a48] dark:text-[#cec3be]'
              }`}
            >
              <span className="min-w-0 [overflow-wrap:anywhere]">{category}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  active ? 'text-[#ff351a] dark:text-[#b4230e]' : 'text-[#6a6764] dark:text-[#a39994]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
