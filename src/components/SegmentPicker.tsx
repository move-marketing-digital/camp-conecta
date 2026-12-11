import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { PARTICIPANT_CATEGORY_MAX_LENGTH } from '../types/participant';
import { normalizeSegmentName } from '../utils/participantSearch';

interface SegmentPickerProps {
  categories: readonly string[];
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}

export function SegmentPicker({ categories, value, onChange, disabled }: SegmentPickerProps) {
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const newCategory = draft?.trim().replace(/\s+/g, ' ') ?? '';
  const normalizedDraft = normalizeSegmentName(newCategory);
  const matches = categories.filter((category) => normalizeSegmentName(category).includes(normalizedDraft));
  const exactMatch = matches.find((category) => normalizeSegmentName(category) === normalizedDraft);
  const rankedMatches = exactMatch ? [exactMatch, ...matches.filter((category) => category !== exactMatch)] : matches;
  const options = rankedMatches.map((category) => ({ value: category, label: category }));
  if (/[\p{L}\p{N}]/u.test(newCategory) && !/\p{Cc}/u.test(newCategory) && !exactMatch) {
    options.push({ value: newCategory, label: `Adicionar “${newCategory}”` });
  }
  const expanded = open && !disabled && options.length > 0;
  const activeOption = expanded ? options[activeIndex] : undefined;

  useEffect(() => {
    const listElement = list.current;
    const option = listElement?.children.item(activeIndex) as HTMLElement | null;
    if (!listElement || !option) return;

    const optionBottom = option.offsetTop + option.offsetHeight;
    if (option.offsetTop < listElement.scrollTop) {
      listElement.scrollTop = option.offsetTop;
    } else if (optionBottom > listElement.scrollTop + listElement.clientHeight) {
      listElement.scrollTop = optionBottom - listElement.clientHeight;
    }
  }, [activeIndex, expanded, normalizedDraft]);

  const selectOption = (category: string) => {
    onChange(category);
    setDraft(null);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        if (!options.length) return;
        event.preventDefault();
        setOpen(true);
        setActiveIndex((current) => event.key === 'ArrowDown'
          ? Math.min(current + 1, options.length - 1)
          : current < 0 ? options.length - 1 : Math.max(current - 1, 0));
        break;
      }
      case 'Enter':
        if (expanded) {
          event.preventDefault();
          if (activeOption) selectOption(activeOption.value);
        }
        break;
      case 'Escape':
        if (open) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          setActiveIndex(-1);
        }
        break;
    }
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={`${id}-input`} className="block text-xs font-medium text-[#4d4a48] dark:text-[#cec3be]">
        Segmento de atuação *
      </label>
      <div className="camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-000)] [--octa-border:var(--camp-line-100)]">
        <input
          id={`${id}-input`}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? `${id}-options` : undefined}
          aria-activedescendant={activeOption ? `${id}-option-${activeIndex}` : undefined}
          aria-describedby={`${id}-help`}
          aria-required="true"
          autoComplete="off"
          required
          disabled={disabled}
          maxLength={PARTICIPANT_CATEGORY_MAX_LENGTH}
          value={draft ?? value}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => { setOpen(false); setActiveIndex(-1); }}
          onChange={(event) => {
            if (value) onChange('');
            setDraft(event.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Buscar ou digitar um segmento"
          className="h-10 w-full bg-transparent pl-3 pr-9 text-sm text-[#111010] focus:outline-none dark:text-[#f7f7f7]"
        />
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2" />
      </div>
      {expanded && (
        <ul
          id={`${id}-options`}
          ref={list}
          role="listbox"
          aria-label="Segmentos de atuação"
          className="relative max-h-44 overflow-y-auto overscroll-contain rounded-md border border-[var(--camp-line-100)] bg-[var(--camp-bg-000)] py-1"
        >
          {options.map((option, index) => (
            <li
              key={option.value}
              id={`${id}-option-${index}`}
              role="option"
              aria-selected={activeOption ? index === activeIndex : option.value === value}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectOption(option.value)}
              className={`min-h-10 cursor-pointer wrap-anywhere px-3 py-2 text-sm hover:bg-[var(--camp-bg-200)] ${index === activeIndex ? 'bg-[var(--camp-bg-200)] font-medium' : ''}`}
            >
              {option.label}
            </li>
          ))}
        </ul>
      )}
      <p id={`${id}-help`} className="text-xs text-[var(--camp-ink-300)]">
        Escolha um segmento da lista ou selecione “Adicionar” para usar um novo.
      </p>
    </div>
  );
}
