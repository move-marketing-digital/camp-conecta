import React from 'react';
import { LayoutGrid, List, Search, X } from 'lucide-react';
import type { LaunchRole } from '../types/participant';
import { LaunchRoleIcon, rolePalette } from './ParticipantPills';

export type NetworkFilter = 'all' | 'with_links' | 'linkedin' | 'connected';
export type ViewMode = 'cards' | 'table';

interface WorkspaceToolbarProps {
  toolbarRef: React.RefObject<HTMLDivElement | null>;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  networkFilter: NetworkFilter;
  onNetworkFilterChange: (value: NetworkFilter) => void;
  selectedLaunchRole: LaunchRole | null;
  onClearLaunchRole: () => void;
  viewMode: ViewMode;
  onViewModeChange: (value: ViewMode) => void;
  filteredCount: number;
  totalCount: number;
  connectedCount: number;
}

export function WorkspaceToolbar({
  toolbarRef,
  searchQuery,
  onSearchChange,
  searchInputRef,
  networkFilter,
  onNetworkFilterChange,
  selectedLaunchRole,
  onClearLaunchRole,
  viewMode,
  onViewModeChange,
  filteredCount,
  totalCount,
  connectedCount,
}: WorkspaceToolbarProps) {
  const tabs: Array<{ id: NetworkFilter; label: string }> = [
    { id: 'all', label: 'Todos' },
    { id: 'with_links', label: 'Com Redes' },
    { id: 'linkedin', label: 'LinkedIn' },
    { id: 'connected', label: `Conectados (${connectedCount})` },
  ];

  return (
    <div ref={toolbarRef} id="diretorio" tabIndex={-1} className="scroll-mt-16 space-y-3 py-4 border-y border-[#e3e5e1] dark:border-[#2f2b29]">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-0 camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-100)] [--octa-border:var(--camp-line-100)]">
          <label htmlFor="directory-search" className="sr-only">
            Buscar participantes por nome, @arroba ou segmento
          </label>
          <Search className="w-4 h-4 text-[#6a6764] dark:text-[#a39994] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            id="directory-search"
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar por nome, @arroba ou segmento"
            className="w-full h-10 pl-10 pr-10 bg-transparent text-sm text-[#111010] dark:text-[#f7f7f7] placeholder:text-[#6a6764] dark:placeholder:text-[#a39994] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6a6764] hover:text-[#111010] dark:hover:text-[#f7f7f7] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Segmented View Toggle */}
          <div
            role="group"
            aria-label="Modo de visualização"
            className="camp-octa-sm [--octa-bg:var(--camp-bg-200)] [--octa-border:var(--camp-line-100)] inline-flex items-center p-1"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('cards')}
              aria-label="Visualizar em cards"
              aria-pressed={viewMode === 'cards'}
              className={`camp-chamfer-sm inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white dark:bg-[#111010] text-[#111010] dark:text-[#f7f7f7]'
                  : 'text-[#6a6764] dark:text-[#a39994] hover:text-[#111010] dark:hover:text-[#f7f7f7]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              aria-label="Visualizar em tabela"
              aria-pressed={viewMode === 'table'}
              className={`camp-chamfer-sm inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-[#111010] text-[#111010] dark:text-[#f7f7f7]'
                  : 'text-[#6a6764] dark:text-[#a39994] hover:text-[#111010] dark:hover:text-[#f7f7f7]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Tabela</span>
            </button>
          </div>

        </div>
      </div>

      {/* Filter Tabs & Live Result Count */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filtrar por tipo de perfil"
          className="camp-octa-sm [--octa-bg:var(--camp-bg-200)] [--octa-border:var(--camp-line-100)] inline-flex items-center gap-1 p-1 overflow-x-auto max-w-full"
        >
          {tabs.map((tab) => {
            const active = networkFilter === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onNetworkFilterChange(tab.id)}
                className={`camp-chamfer-sm px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#111010] text-[#111010] dark:text-[#f7f7f7]'
                    : 'text-[#6a6764] dark:text-[#a39994] hover:text-[#111010] dark:hover:text-[#f7f7f7]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
          {selectedLaunchRole && (
            <button
              type="button"
              onClick={onClearLaunchRole}
              aria-label={`Remover filtro de ${selectedLaunchRole.toLowerCase()}`}
              className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--role-bg)] px-3 text-xs font-semibold text-[var(--role-ink)] hover:underline ${rolePalette[selectedLaunchRole]}`}
            >
              <LaunchRoleIcon role={selectedLaunchRole} className="size-3" />
              {selectedLaunchRole}
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
          <p role="status" className="text-xs font-mono text-[#6a6764] dark:text-[#a39994] tabular-nums">
            Exibindo <span className="font-semibold text-[#111010] dark:text-[#f7f7f7]">{filteredCount}</span> de{' '}
            <span>{totalCount}</span> participantes
          </p>
        </div>
      </div>
    </div>
  );
}
