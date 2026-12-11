import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Github } from 'lucide-react';
import { PARTICIPANT_CATEGORIES, type LaunchRole, type Participant, type ProfileForm } from './types/participant';
import { communityRequest, type CommunitySession } from './utils/communityClient';
import { AccountPanel } from './components/AccountPanel';
import { DirectorySearchDialog } from './components/DirectorySearchDialog';
import { FeedbackPill } from './components/FeedbackPill';
import { matchesParticipant, normalizeDirectoryQuery } from './utils/participantSearch';
import { profileFormValues } from './utils/profileForm';
import { TopBar } from './components/TopBar';
import { HeroOverview } from './components/HeroOverview';
import {
  WorkspaceToolbar,
  type NetworkFilter,
  type ViewMode,
} from './components/WorkspaceToolbar';
import { ParticipantCard } from './components/ParticipantCard';
import { ParticipantTable } from './components/ParticipantTable';
import { ParticipantSlideover } from './components/ParticipantSlideover';
import { AddProfileModal } from './components/AddProfileModal';
import { SharePublicModal } from './components/SharePublicModal';
import { CategoryBreakdown, type CategoryFilter } from './components/CategoryBreakdown';
import { CampConectaLogo } from './components/ui/CampLogo';
import { UButton, UToastContainer, type ToastItem } from './components/ui/NuxtPrimitives';

const STORAGE_CONNECTED_KEY = 'camp_conecta_connected_ids_v1';
const STORAGE_THEME_KEY = 'camp_conecta_theme_v1';

type OpenProfileForm = { mode: 'new' | 'account' } | { mode: 'directory'; profile: Participant };

export default function App() {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [categories, setCategories] = useState<readonly string[]>(PARTICIPANT_CATEGORIES);
  const [eventTitle, setEventTitle] = useState(
    'Diretório da comunidade'
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [networkFilter, setNetworkFilter] = useState<NetworkFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>(null);
  const [selectedLaunchRole, setSelectedLaunchRole] = useState<LaunchRole | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('cards');

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(STORAGE_THEME_KEY) === 'dark';
  });

  const [connectedIds, setConnectedIds] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const saved = localStorage.getItem(STORAGE_CONNECTED_KEY);
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  const [activeParticipant, setActiveParticipant] = useState<Participant | null>(null);
  const [profileForm, setProfileForm] = useState<OpenProfileForm | null>(null);
  const [isAccountOpen, setIsAccountOpen] = useState(() => new URLSearchParams(window.location.search).has('conta'));
  const [instagramVerified, setInstagramVerified] = useState(() => new URLSearchParams(window.location.search).get('conta') === 'instagram-verificado');
  const [claimTargetId, setClaimTargetId] = useState(() => new URLSearchParams(window.location.search).get('perfil'));
  const [loginError, setLoginError] = useState(() => {
    const result = new URLSearchParams(window.location.search).get('conta');
    switch (result) {
      case 'erro': return 'O login não foi concluído. Tente novamente.';
      case 'instagram-erro': return 'A verificação no Instagram não foi concluída. Tente novamente.';
      case 'instagram-cancelado': return 'Você cancelou a verificação no Instagram.';
      case 'instagram-diferente': return 'O @ confirmado pelo Instagram é diferente do @ cadastrado neste perfil.';
      case 'instagram-duplicado': return 'O mesmo @ aparece em mais de um perfil do diretório. A edição continua bloqueada.';
      case 'instagram-varias-contas': return 'Você compartilhou mais de uma conta do Instagram. Tente novamente e selecione só o @ que aparece no card.';
      case 'instagram-sem-contas': return 'A Meta não retornou uma conta profissional do Instagram. Tente novamente e selecione a conta do card.';
      case 'instagram-vinculo': return 'Já existe um vínculo ou este perfil está indisponível para verificação.';
      case 'instagram-usar-login-social': return 'Esse perfil já está vinculado a outra forma de login. Entre na sua conta do Camp Conecta pelo provedor que usou para fazer o vínculo.';
      case 'instagram-sem-vinculo': return 'Abra seu card no diretório e selecione “Este perfil é meu” para vincular sua conta do Instagram.';
      default: return '';
    }
  });
  const [community, setCommunity] = useState<CommunitySession | null>(null);
  const accountTargetId = claimTargetId ?? (community?.claim?.status === 'pending' ? community.claim.participant_id : null);
  const visitId = useRef<string | null>(null);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const directoryToolbarRef = useRef<HTMLDivElement | null>(null);

  const pushToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem(STORAGE_THEME_KEY, 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem(STORAGE_THEME_KEY, 'light');
    }
  }, [isDark]);

  // Persist connected IDs in localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_CONNECTED_KEY, JSON.stringify(Array.from(connectedIds)));
  }, [connectedIds]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !document.querySelector('dialog[open], [aria-modal="true"]')) {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Load the directory without exposing the source conversation to the browser.
  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/participants');
      if (!response.ok) throw new Error('Falha ao carregar API');
      const data = await response.json();
      setEventTitle(data.eventTitle || 'Diretório da comunidade');
      setParticipants(data.participants || []);
      setCategories(data.categories ?? PARTICIPANT_CATEGORIES);
    } catch {
      setLoadError('Não foi possível carregar os dados dos participantes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const handleToggleConnected = useCallback(
    (id: string) => {
      setConnectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
          pushToast('Conexão desmarcada');
        } else {
          next.add(id);
          pushToast('Conexão marcada no seu painel');
        }
        return next;
      });
    },
    [pushToast]
  );

  const refreshCommunity = useCallback(async () => {
    setCommunity(await communityRequest<CommunitySession>('/api/account'));
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('conta')) {
      url.searchParams.delete('conta');
      url.searchParams.delete('perfil');
      window.history.replaceState(null, '', url);
    }
    if (crypto.randomUUID) {
      visitId.current ??= crypto.randomUUID();
      void communityRequest('/api/visits', { id: visitId.current }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!isAccountOpen) return;
    void refreshCommunity().catch(() => setLoginError('Não foi possível consultar a conta. Feche e abra Meu perfil para tentar novamente.'));
  }, [isAccountOpen, refreshCommunity]);

  const handleSubmitProfile = async (form: ProfileForm) => {
    if (profileForm?.mode === 'new') {
      const { profile } = await communityRequest<{ profile: Participant }>('/api/participants', form);
      await loadDirectory();
      resetFilters();
      setActiveParticipant(profile);
      pushToast('Seu perfil foi adicionado ao diretório.');
      return;
    }
    if (profileForm?.mode === 'directory') {
      const original = profileForm.profile;
      const { profile } = await communityRequest<{ profile: Participant }>(
        `/api/participants/${encodeURIComponent(original.id)}/profile`,
        { profile: form, previous: JSON.stringify(profileFormValues(original)) },
      );
      updateDirectoryProfile(profile);
      pushToast('Seu perfil foi atualizado no diretório.');
      return;
    }
    await communityRequest('/api/account/profile', form);
    await Promise.allSettled([loadDirectory(), refreshCommunity()]);
    pushToast('Seu perfil foi salvo.');
  };

  const updateDirectoryProfile = (profile: Participant) => {
    setCommunity((current) => current?.profile?.id === profile.id ? { ...current, profile } : current);
    setParticipants((current) => current.map((participant) => participant.id === profile.id ? profile : participant));
    setCategories((current) => current.includes(profile.category) ? current : [...current, profile.category]);
    setActiveParticipant((current) => current?.id === profile.id ? profile : current);
  };

  const handleSaveLaunchRole = async (launchRole: LaunchRole | null, participantId?: string) => {
    const endpoint = participantId
      ? `/api/participants/${encodeURIComponent(participantId)}/launch-role`
      : '/api/account/profile/launch-role';
    const { profile } = await communityRequest<{ profile: Participant }>(endpoint, { launchRole });
    updateDirectoryProfile(profile);
  };

  const roleCounts = useMemo(() => {
    const counts: Record<LaunchRole, number> = { Especialista: 0, Estrategista: 0 };
    for (const participant of participants) {
      if (participant.launchRole) counts[participant.launchRole] += 1;
    }
    return counts;
  }, [participants]);

  const matchingParticipants = useMemo(() => {
    const query = normalizeDirectoryQuery(searchQuery);
    return participants.filter((p) => {
      if (networkFilter === 'with_links' && !p.hasSocialLinks) return false;
      if (networkFilter === 'linkedin' && !p.linkedinUrl) return false;
      if (networkFilter === 'connected' && !connectedIds.has(p.id)) return false;
      if (selectedLaunchRole && p.launchRole !== selectedLaunchRole) return false;

      return !query || matchesParticipant(p, query);
    });
  }, [participants, networkFilter, selectedLaunchRole, searchQuery, connectedIds]);

  const filteredParticipants = selectedCategory === null
    ? matchingParticipants
    : matchingParticipants.filter((participant) =>
        (participant.categories?.length ? participant.categories : [participant.category]).includes(selectedCategory)
      );

  const resetFilters = () => {
    setSearchQuery('');
    setNetworkFilter('all');
    setSelectedCategory(null);
    setSelectedLaunchRole(null);
  };

  const selectLaunchRole = (role: LaunchRole) => {
    setSelectedLaunchRole((current) => current === role ? null : role);
    const toolbar = directoryToolbarRef.current;
    toolbar?.focus({ preventScroll: true });
    toolbar?.scrollIntoView();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f7f7] dark:bg-[#111010] text-[#111010] dark:text-[#f7f7f7]">
      <TopBar
        isDark={isDark}
        onToggleTheme={() => setIsDark((dark) => !dark)}
        onAddProfile={() => setProfileForm({ mode: 'new' })}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenShareModal={() => setIsShareOpen(true)}
      />

      <main id="inicio" tabIndex={-1} className="scroll-mt-16 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <HeroOverview
          eventTitle={eventTitle}
          roleCounts={roleCounts}
          selectedLaunchRole={selectedLaunchRole}
          onSelectLaunchRole={selectLaunchRole}
        />

        <WorkspaceToolbar
          toolbarRef={directoryToolbarRef}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchInputRef={searchInputRef}
          networkFilter={networkFilter}
          onNetworkFilterChange={setNetworkFilter}
          selectedLaunchRole={selectedLaunchRole}
          onClearLaunchRole={() => setSelectedLaunchRole(null)}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          filteredCount={filteredParticipants.length}
          totalCount={participants.length}
          connectedCount={connectedIds.size}
        />

        {/* Segment Filter Pills directly before the listing */}
        <CategoryBreakdown
          participants={matchingParticipants}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />

        {/* Directory Content */}
        <section id="lista-participantes" aria-label="Lista de participantes" className="pt-4">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-48 camp-octa-md [--octa-bg:var(--camp-bg-100)] [--octa-border:var(--camp-line-100)] p-5 animate-pulse"
                />
              ))}
            </div>
          ) : loadError ? (
            <div className="camp-octa-md [--octa-bg:var(--camp-bg-100)] [--octa-border:var(--camp-line-100)] p-8 text-center space-y-3">
              <p className="text-sm text-[#4d4a48] dark:text-[#cec3be]">{loadError}</p>
              <UButton variant="solid" size="sm" onClick={loadDirectory}>
                Tentar novamente
              </UButton>
            </div>
          ) : filteredParticipants.length === 0 ? (
            <div className="camp-octa-md [--octa-bg:var(--camp-bg-100)] [--octa-border:var(--camp-line-100)] p-12 text-center space-y-3">
              <h3 className="text-base font-semibold text-[#111010] dark:text-[#f7f7f7]">
                Nenhum participante encontrado
              </h3>
              <p className="text-sm text-[#6a6764] dark:text-[#a39994] max-w-md mx-auto">
                Limpe um filtro ou busque pelo nome, @ ou segmento do participante.
              </p>
              <div className="pt-1 flex items-center justify-center gap-2">
                <UButton variant="outline" size="sm" onClick={resetFilters}>
                  Limpar filtros
                </UButton>
                <UButton variant="solid" size="sm" onClick={() => setProfileForm({ mode: 'new' })}>
                  Adicionar meu perfil
                </UButton>
              </div>
            </div>
          ) : viewMode === 'cards' ? (
            <div
              data-testid="participants-grid"
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              {filteredParticipants.map((p) => (
                <ParticipantCard
                  key={p.id}
                  participant={p}
                  isConnected={connectedIds.has(p.id)}
                  onToggleConnected={handleToggleConnected}
                  onSelectParticipant={setActiveParticipant}
                />
              ))}
            </div>
          ) : (
            <ParticipantTable
              participants={filteredParticipants}
              connectedIds={connectedIds}
              onToggleConnected={handleToggleConnected}
              onSelectParticipant={setActiveParticipant}
            />
          )}
        </section>

      </main>

      <footer className="border-t border-[#e3e5e1] dark:border-[#2f2b29] bg-white dark:bg-[#1a1817]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col items-center text-center text-sm text-[var(--camp-ink-300)] sm:flex-row sm:gap-4 sm:py-5 sm:text-left md:gap-6">
          <CampConectaLogo compact />
          <p className="mt-4 text-pretty sm:mt-0 sm:flex-1">Painel consolidado de networking</p>
          <a
            href="https://github.com/move-marketing-digital/camp-conecta"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex min-h-11 shrink-0 items-center gap-1.5 text-xs font-semibold text-[var(--camp-ink-100)] underline decoration-[var(--camp-line-150)] underline-offset-4 hover:decoration-[var(--camp-brasa-text)] sm:mt-0"
          >
            <Github className="size-4 shrink-0" aria-hidden="true" />
            Código no GitHub
          </a>
          <p className="mt-3 text-xs sm:mt-0 sm:shrink-0">
            Desenvolvido por{' '}
            <a
              href="https://movedigital.com.br/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--camp-ink-100)] underline decoration-[var(--camp-line-150)] underline-offset-4 hover:decoration-[var(--camp-brasa-text)]"
            >
              Move Digital
            </a>
          </p>
        </div>
      </footer>

      <ParticipantSlideover
        participant={profileForm?.mode === 'directory' ? null : activeParticipant}
        isConnected={activeParticipant ? connectedIds.has(activeParticipant.id) : false}
        onClose={() => setActiveParticipant(null)}
        onToggleConnected={handleToggleConnected}
        onEditProfile={(profile) => setProfileForm({ mode: 'directory', profile })}
        onSaveLaunchRole={handleSaveLaunchRole}
      />

      {isAccountOpen && <AccountPanel
        session={community}
        claimTarget={participants.find((participant) => participant.id === accountTargetId)}
        instagramVerified={instagramVerified}
        loginError={loginError}
        onClose={() => { setLoginError(''); setClaimTargetId(null); setInstagramVerified(false); setIsAccountOpen(false); }}
        onEdit={() => { setClaimTargetId(null); setInstagramVerified(false); setIsAccountOpen(false); setProfileForm({ mode: 'account' }); }}
        onSaveLaunchRole={handleSaveLaunchRole}
        refresh={refreshCommunity}
      />}
      {profileForm && (profileForm.mode !== 'account' || community?.account) && <AddProfileModal
        profile={profileForm.mode === 'directory' ? profileForm.profile : profileForm.mode === 'account' ? community?.profile : null}
        initialName={profileForm.mode === 'account' ? (community?.account?.name ?? '') : ''}
        categories={categories}
        communityEdit={profileForm.mode === 'directory'}
        onClose={() => {
          setProfileForm(null);
          if (profileForm.mode === 'account') setIsAccountOpen(true);
        }}
        onSubmitProfile={handleSubmitProfile}
      />}

      <SharePublicModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        onCopySuccess={(msg) => pushToast(msg)}
      />

      {isSearchOpen && <DirectorySearchDialog
        participants={participants}
        onClose={() => setIsSearchOpen(false)}
        onSelect={(participant) => { setIsSearchOpen(false); setActiveParticipant(participant); }}
        onShowResults={(query) => {
          setIsSearchOpen(false);
          resetFilters();
          setSearchQuery(query);
          requestAnimationFrame(() => {
            document.getElementById('diretorio')?.scrollIntoView();
            searchInputRef.current?.focus({ preventScroll: true });
          });
        }}
      />}

      {!profileForm && !activeParticipant && !isAccountOpen && !isShareOpen && !isSearchOpen && (
        <FeedbackPill />
      )}
      <UToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
