import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { Participant } from '../types/participant';
import { matchesParticipant, normalizeDirectoryQuery } from '../utils/participantSearch';
import { UButton } from './ui/NuxtPrimitives';

interface Props {
  participants: Participant[];
  onClose: () => void;
  onSelect: (participant: Participant) => void;
  onShowResults: (query: string) => void;
}

export function DirectorySearchDialog({ participants, onClose, onSelect, onShowResults }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const normalized = normalizeDirectoryQuery(query);
  const matches = normalized ? participants.filter((participant) => matchesParticipant(participant, normalized)) : [];

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    input.current?.focus();
  }, []);

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="global-directory-search-title" className="camp-octa-lg m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-hidden p-0 text-[var(--camp-ink-100)] backdrop:bg-black/60">
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--camp-line-100)] px-4 py-2 sm:px-5">
        <h2 id="global-directory-search-title" className="text-base font-bold">Buscar no Camp Conecta</h2>
        <button type="button" aria-label="Fechar busca" onClick={() => dialog.current?.close()} className="grid size-11 shrink-0 cursor-pointer place-items-center"><X size={18} aria-hidden="true" /></button>
      </div>
      <div className="min-h-0 space-y-3 overflow-y-auto p-4 sm:p-5">
        <form onSubmit={(event) => { event.preventDefault(); if (matches.length) onShowResults(query); }}>
          <label className="sr-only" htmlFor="global-directory-search">Buscar no diretório</label>
          <div className="camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-000)]">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--camp-ink-300)]" />
            <input ref={input} id="global-directory-search" type="search" className="h-11 w-full bg-transparent pl-10 pr-3 text-base focus:outline-none" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome, @ ou segmento" />
          </div>
        </form>
        {normalized && <p role="status" className="text-xs text-[var(--camp-ink-300)]">{matches.length ? `${matches.length} ${matches.length === 1 ? 'perfil encontrado' : 'perfis encontrados'}` : 'Nenhum perfil encontrado.'}</p>}
        {matches.length > 0 && (
          <>
            <ul className="divide-y divide-[var(--camp-line-100)]">
              {matches.slice(0, 6).map((participant) => {
                const detail = [participant.city, participant.instagramHandles[0] ? `@${participant.instagramHandles[0]}` : null].filter(Boolean).join(' · ');
                return (
                  <li key={participant.id}>
                    <button type="button" className="min-h-11 w-full cursor-pointer px-2 py-2 text-left hover:bg-[var(--camp-bg-200)]" onClick={() => onSelect(participant)}>
                      <span className="block text-sm font-medium">{participant.name}</span>
                      {detail && <span className="block text-xs text-[var(--camp-ink-300)]">{detail}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
            <UButton size="sm" onClick={() => onShowResults(query)}>Ver resultados no diretório</UButton>
          </>
        )}
      </div>
    </dialog>
  );
}
