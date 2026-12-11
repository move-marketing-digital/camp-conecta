import { Moon, Search, Share2, Sun, UserRoundPlus } from 'lucide-react';
import { CampConectaLogo } from './ui/CampLogo';
import { UButton } from './ui/NuxtPrimitives';

interface TopBarProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onAddProfile: () => void;
  onOpenSearch: () => void;
  onOpenShareModal: () => void;
}

const iconButtonClass = 'camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-100)] hover:[--octa-bg:var(--camp-bg-200)] inline-flex size-11 shrink-0 items-center justify-center text-[var(--camp-ink-200)] cursor-pointer';

export function TopBar({ isDark, onToggleTheme, onAddProfile, onOpenSearch, onOpenShareModal }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#e3e5e1] dark:border-[#2f2b29] bg-[#f7f7f7]/95 dark:bg-[#111010]/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-1 sm:gap-3 md:gap-6">
        <a
          href="#inicio"
          aria-label="Camp Conecta — Início"
          className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff351a] py-1 whitespace-nowrap shrink-0"
        >
          <CampConectaLogo stackOnMobile />
        </a>

        <button
          type="button"
          onClick={onOpenSearch}
          aria-haspopup="dialog"
          aria-label="Busca universal"
          className="camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-100)] ml-auto inline-flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center text-[var(--camp-ink-200)] min-[480px]:gap-2 min-[480px]:px-3 sm:ml-0 sm:w-full sm:max-w-sm sm:shrink sm:justify-start"
        >
          <Search size={17} aria-hidden="true" className="shrink-0" />
          <span className="hidden text-sm min-[480px]:inline sm:hidden">Buscar</span>
          <span className="hidden min-w-0 truncate text-sm sm:inline">Buscar no Camp Conecta</span>
          <kbd aria-hidden="true" className="ml-auto hidden shrink-0 text-xs text-[var(--camp-ink-300)] md:inline">⌘K</kbd>
        </button>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={onOpenShareModal}
            aria-label="Compartilhar QR e link"
            aria-haspopup="dialog"
            title="Compartilhar QR e link"
            className={iconButtonClass}
          >
            <Share2 size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
            className={iconButtonClass}
          >
            {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>
          <UButton
            variant="solid"
            size="sm"
            onClick={onAddProfile}
            aria-label="Adicionar meu perfil"
            aria-haspopup="dialog"
            className="h-11 max-sm:w-11 max-sm:px-0"
          >
            <UserRoundPlus className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Adicionar meu perfil</span>
          </UButton>
        </div>
      </div>
    </header>
  );
}
