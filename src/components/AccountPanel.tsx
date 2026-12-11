import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { LaunchRole, Participant } from '../types/participant';
import { communityRequest, type CommunitySession } from '../utils/communityClient';
import { LaunchRolePicker } from './LaunchRolePicker';
import { UButton } from './ui/NuxtPrimitives';

interface Props {
  session: CommunitySession | null;
  claimTarget?: Participant;
  instagramVerified: boolean;
  loginError: string;
  onClose: () => void;
  onEdit: () => void;
  onSaveLaunchRole: (role: LaunchRole | null) => Promise<void>;
  refresh: () => Promise<void>;
}

type AdminData = {
  metrics: Record<'visits' | 'logins' | 'users' | 'createdProfiles' | 'pending', number>;
  claims: Array<{ id: string; account_id: string; name: string; email: string | null; provider: string; profile: Participant | null; proof: string; status: 'pending' | 'approved' | 'rejected'; reason: string | null; reviewer_name: string | null }>;
  activity: Array<{ kind: string; name: string; created_at: string }>;
};
const providerLabel = (provider: string) => provider === 'instagram' ? 'Instagram' : provider === 'google' ? 'Google' : 'LinkedIn';
const field = 'w-full border border-[var(--camp-line-150)] bg-[var(--camp-bg-100)] px-3 py-2 text-sm';
const eventNames: Record<string, string> = {
  login: 'Login', profile_created: 'Cadastro', profile_updated: 'Edição',
  claim_requested: 'Pedido de titularidade', claim_approved: 'Aprovação', claim_rejected: 'Recusa',
  claim_instagram_verified: 'Titularidade confirmada pelo Instagram',
};
const metricNames = { visits: 'Visualizações', logins: 'Logins', users: 'Contas que entraram', createdProfiles: 'Perfis criados', pending: 'Pedidos pendentes' } as const;

function InstagramClaim({ profile, enabled }: { profile: Participant; enabled: boolean }) {
  if (!profile.isClaimable) return <p role="status">Este perfil já está vinculado a uma conta.</p>;
  if (!profile.instagramHandles.length) return <p role="status">Este perfil ainda não tem um @ do Instagram cadastrado.</p>;
  return (
    <section className="space-y-3">
      <p>Confirme que o perfil de <strong>{profile.name}</strong> é seu.</p>
      <p>Entre na Meta, selecione seu portfólio empresarial e compartilhe somente a conta profissional que usa {profile.instagramHandles.map((handle) => `@${handle}`).join(' ou ')}. Se o @ for confirmado, você poderá editar o perfil na hora.</p>
      {enabled ? (
        <a className="camp-btn-primary inline-flex min-h-11 items-center px-4 font-medium" href={`/api/auth/instagram/start?${new URLSearchParams({ perfil: profile.id })}`}>
          Confirmar com Instagram
        </a>
      ) : <p role="status">A verificação pelo Instagram ainda não está disponível neste ambiente.</p>}
    </section>
  );
}

export function AccountPanel({ session, claimTarget, instagramVerified, loginError, onClose, onEdit, onSaveLaunchRole, refresh }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [matches, setMatches] = useState<Participant[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Participant | null>(null);
  const [error, setError] = useState('');
  const [admin, setAdmin] = useState<AdminData | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [launchRoleDraft, setLaunchRoleDraft] = useState<LaunchRole | null>();
  const [roleSaved, setRoleSaved] = useState(false);
  const canClaim = Boolean(session?.account && !session.profile);
  const requestedProfile = selected ?? (!searched ? claimTarget : null);
  const savedRole = session?.profile?.launchRole ?? null;
  const chosenRole = launchRoleDraft === undefined ? savedRole : launchRoleDraft;

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    if (!canClaim || claimTarget) return;
    let live = true;
    communityRequest<{ matches: Participant[] }>('/api/account/matches')
      .then((data) => { if (live) setMatches(data.matches); })
      .catch((err) => { if (live) setError(err.message); });
    return () => { live = false; };
  }, [canClaim, claimTarget]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await action(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível concluir a operação.'); }
    finally { setBusy(false); }
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    await run(async () => {
      const data = await communityRequest<{ matches: Participant[] }>(`/api/account/matches?q=${encodeURIComponent(query)}`);
      setMatches(data.matches);
      setSelected(null);
      setSearched(true);
    });
  }

  async function saveLaunchRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !session?.profile || chosenRole === savedRole) return;
    await run(async () => {
      await onSaveLaunchRole(chosenRole);
      setLaunchRoleDraft(undefined);
      setRoleSaved(true);
    });
  }

  async function showDashboard() {
    await run(async () => {
      setAdmin(await communityRequest<AdminData>('/api/admin'));
      setShowAdmin(true);
    });
  }

  async function review(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    await run(async () => {
      await communityRequest(`/api/admin/claims/${encodeURIComponent(id)}`, { decision: form.get('decision'), reason: form.get('reason') });
      setAdmin(await communityRequest<AdminData>('/api/admin'));
    });
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="camp-account-title" className="camp-octa-lg m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-hidden p-0 text-[var(--camp-ink-100)] backdrop:bg-black/60">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--camp-line-100)] px-5 py-3">
        <h2 id="camp-account-title" className="text-lg font-bold">{showAdmin ? 'Administração' : 'Meu perfil'}</h2>
        <button type="button" onClick={() => dialog.current?.close()} className="grid size-11 place-items-center cursor-pointer" aria-label="Fechar Meu perfil"><X size={19} /></button>
      </div>
      <div className="min-h-0 space-y-5 overflow-y-auto p-5 text-sm">
        {(error || loginError) && <p role="alert" className="text-[var(--camp-brasa-text)]">{error || loginError}</p>}
        {instagramVerified && session?.profile && <p role="status">Instagram confirmado. Você já pode editar seu perfil.</p>}
        {!session ? <p role="status">Carregando conta…</p> : !session.account ? (
          claimTarget ? <InstagramClaim profile={claimTarget} enabled={session.instagramEnabled} /> : <div className="space-y-3">
            <p>Para confirmar um perfil existente, abra o card no diretório e selecione “Este perfil é meu”.</p>
            {session.authProviders.length > 0 || session.instagramEnabled ? (
              <div className="flex flex-wrap gap-2">
                {session.authProviders.map((provider) => (
                  <a key={provider} className={`${provider === 'google' ? 'camp-btn-primary' : 'camp-octa-sm camp-octa-interactive'} inline-flex min-h-11 items-center px-4 font-medium`} href={`/api/auth/${provider}/start`}>
                    Entrar com {providerLabel(provider)}
                  </a>
                ))}
                {session.instagramEnabled && <a className="camp-octa-sm camp-octa-interactive inline-flex min-h-11 items-center px-4 font-medium" href="/api/auth/instagram/start">Entrar com Instagram</a>}
              </div>
            ) : <p role="status" className="text-[var(--camp-ink-300)]">O login social está indisponível neste momento.</p>}
          </div>
        ) : showAdmin && admin ? (
          <>
            <UButton size="sm" onClick={() => setShowAdmin(false)}>Voltar ao meu perfil</UButton>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Object.entries(metricNames).map(([key, label]) => <div key={key} className="border border-[var(--camp-line-100)] p-3"><dt>{label}</dt><dd className="text-xl font-bold">{admin.metrics[key as keyof typeof metricNames]}</dd></div>)}
            </dl>
            <section className="space-y-3" aria-labelledby="camp-claims-title">
              <h3 id="camp-claims-title" className="font-semibold">Pedidos de titularidade</h3>
              {admin.claims.length === 0 && <p>Nenhum pedido registrado.</p>}
              {admin.claims.map((item) => (
                <article key={item.id} className="space-y-2 border border-[var(--camp-line-100)] p-3">
                  <h4 className="font-semibold">{item.profile?.name ?? 'Perfil indisponível'}</h4>
                  <p>{item.name} · {providerLabel(item.provider)}{item.email ? ` · ${item.email}` : ''}</p>
                  {item.profile && <p className="flex flex-wrap gap-2">
                    {item.profile.instagramUrls.map((href, index) => <a key={href} className="underline" href={href} target="_blank" rel="noreferrer">@{item.profile?.instagramHandles[index]}</a>)}
                    {item.profile.linkedinUrl && <a className="underline" href={item.profile.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn do perfil</a>}
                  </p>}
                  <p className="break-words">{item.proof}</p>
                  {item.status === 'pending' && item.account_id === session.account?.id ? (
                    <p className="text-[var(--camp-ink-300)]">Pedido da sua conta. Você pode confirmar o perfil pelo Instagram.</p>
                  ) : item.status === 'pending' ? (
                    <form className="space-y-2" onSubmit={(event) => review(event, item.id)}>
                      <label className="block">Registro da conferência
                        <textarea className={`${field} mt-1`} name="reason" minLength={5} maxLength={500} required rows={2} placeholder="Ex.: confirmação por mensagem no perfil original" />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <UButton size="sm" variant="solid" type="submit" name="decision" value="approved" disabled={busy}>Aprovar</UButton>
                        <UButton size="sm" type="submit" name="decision" value="rejected" disabled={busy}>Recusar</UButton>
                      </div>
                    </form>
                  ) : <p className="text-[var(--camp-ink-300)]">{item.status === 'approved' ? 'Aprovado' : 'Recusado'}{item.reviewer_name && ` por ${item.reviewer_name}`} · {item.reason}</p>}
                </article>
              ))}
            </section>
            <section className="space-y-2" aria-labelledby="camp-activity-title">
              <h3 id="camp-activity-title" className="font-semibold">Atividade recente</h3>
              <ul className="space-y-1">
                {admin.activity.map((item, index) => <li key={index}>{eventNames[item.kind] ?? item.kind} · {item.name} · {new Date(`${item.created_at.replace(' ', 'T')}Z`).toLocaleString('pt-BR')}</li>)}
              </ul>
            </section>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p><strong>{session.account.name}</strong> · {providerLabel(session.account.provider)}</p>
              <div className="flex gap-2">
                {session.account.isAdmin && <UButton size="sm" onClick={showDashboard} disabled={busy}>Administração</UButton>}
                <UButton size="sm" variant="ghost" disabled={busy} onClick={() => run(async () => { await communityRequest('/api/account/logout', {}); await refresh(); })}>Sair</UButton>
              </div>
            </div>
            {session.profile ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p>Seu perfil no diretório é <strong>{session.profile.name}</strong>.</p>
                  <UButton size="sm" onClick={onEdit} disabled={busy}>Editar meu perfil</UButton>
                </div>
                <form className="space-y-3 border-t border-[var(--camp-line-100)] pt-4" onSubmit={saveLaunchRole}>
                  <LaunchRolePicker
                    value={chosenRole}
                    onChange={(role) => {
                      setLaunchRoleDraft(role);
                      setRoleSaved(false);
                    }}
                    disabled={busy}
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <UButton type="submit" variant="solid" disabled={busy || chosenRole === savedRole}>
                      Salvar papel
                    </UButton>
                    {roleSaved && <p role="status">Papel atualizado no diretório.</p>}
                  </div>
                </form>
              </div>
            ) : (
              <>
                {session.claim?.status === 'rejected' && <p role="status">Solicitação recusada. {session.claim.reason}</p>}
                {requestedProfile && <InstagramClaim profile={requestedProfile} enabled={session.instagramEnabled} />}
                <form className="space-y-2" onSubmit={search}>
                  <label className="block font-medium" htmlFor="find-camp-profile">Já está no diretório?</label>
                  <div className="flex gap-2">
                    <input id="find-camp-profile" className={`${field} min-w-0`} placeholder="Nome, @ do Instagram ou URL do LinkedIn" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={240} />
                    <UButton type="submit" disabled={busy}>Buscar</UButton>
                  </div>
                </form>
                {searched && !matches.length && <p role="status">Nenhum perfil correspondente encontrado.</p>}
                {matches.length > 0 && <ul className="space-y-2">{matches.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 border border-[var(--camp-line-100)] p-3">
                    <div><strong>{item.name}</strong><p>{[item.city, ...item.instagramHandles.map((handle) => `@${handle}`), item.linkedinHandle].filter(Boolean).join(' · ')}</p></div>
                    <UButton size="sm" onClick={() => setSelected(item)} aria-pressed={selected?.id === item.id}>Este perfil é meu</UButton>
                  </li>
                ))}</ul>}
                {session.claim?.status !== 'pending' && <UButton onClick={onEdit}>Criar meu perfil</UButton>}
              </>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
