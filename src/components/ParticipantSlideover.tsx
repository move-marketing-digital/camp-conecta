import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Check, CheckCircle2, Pencil, X } from 'lucide-react';
import type { LaunchRole, Participant } from '../types/participant';
import { LaunchRolePicker } from './LaunchRolePicker';
import { ParticipantPills, ParticipantRolePill } from './ParticipantPills';
import { UAvatar, UButton } from './ui/NuxtPrimitives';
import { SocialLink } from './ui/SocialLink';

interface ParticipantSlideoverProps {
  participant: Participant | null;
  isConnected: boolean;
  onClose: () => void;
  onToggleConnected: (id: string) => void;
  onEditProfile: (participant: Participant) => void;
  onSaveLaunchRole: (role: LaunchRole | null, id: string) => Promise<void>;
}

function CommunityRoleEditor({
  participant,
  onSave,
}: {
  participant: Participant;
  onSave: ParticipantSlideoverProps['onSaveLaunchRole'];
}) {
  const formId = useId();
  const action = useRef<HTMLButtonElement>(null);
  const currentRole = participant.launchRole ?? null;
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState(currentRole);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || role === currentRole) return;
    setSaving(true);
    setError('');
    try {
      await onSave(role, participant.id);
      setOpen(false);
      setFeedback('Papel atualizado no diretório.');
      requestAnimationFrame(() => action.current?.focus());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o papel.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2">
      <UButton
        ref={action}
        variant="outline"
        size="sm"
        aria-expanded={open}
        aria-controls={formId}
        onClick={() => {
          setRole(currentRole);
          setOpen(!open);
          setFeedback('');
          setError('');
        }}
        disabled={saving}
        className="min-h-11!"
      >
        <Pencil className="size-3.5" aria-hidden="true" />
        {open ? 'Fechar edição do papel' : currentRole ? 'Alterar papel' : 'Definir papel'}
      </UButton>
      <div id={formId} hidden={!open}>
        {open && (
          <form onSubmit={save} className="space-y-3 pt-1">
            <LaunchRolePicker value={role} onChange={setRole} disabled={saving} />
            {error && <p role="alert" className="text-sm text-[var(--camp-brasa-text)]">{error}</p>}
            <UButton type="submit" variant="solid" size="sm" disabled={saving || role === currentRole}>
              {saving ? 'Salvando…' : 'Salvar papel'}
            </UButton>
          </form>
        )}
      </div>
      {feedback && <p role="status" className="text-sm text-[var(--camp-ink-200)]">{feedback}</p>}
    </div>
  );
}

export function ParticipantSlideover({
  participant,
  isConnected,
  onClose,
  onToggleConnected,
  onEditProfile,
  onSaveLaunchRole,
}: ParticipantSlideoverProps) {
  useEffect(() => {
    if (!participant) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [participant, onClose]);

  if (!participant) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="slideover-title"
    >
      <div
        className="fixed inset-0 bg-[#111010]/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="camp-octa-lg z-10 flex max-h-full w-full max-w-lg flex-col self-start overflow-hidden">
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-6 sm:px-6 sm:pt-6">
          <div className="relative mb-5 space-y-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar detalhes"
              className="camp-chamfer-sm absolute right-0 top-0 inline-flex size-11 items-center justify-center text-[#6a6764] hover:text-[#111010] dark:text-[#a39994] dark:hover:text-[#f7f7f7] hover:bg-[#f0f1ef] dark:hover:bg-[#221f1e] focus-visible:bg-[#f0f1ef] dark:focus-visible:bg-[#221f1e] transition-colors cursor-pointer sm:size-9"
            >
              <X className="size-4" aria-hidden="true" />
            </button>

            <div className="flex items-start gap-3 pr-11 sm:gap-4">
              <div className="shrink-0 [&>div]:size-16 [&>div]:text-xl sm:[&>div]:size-[72px]">
                <UAvatar
                  participantId={participant.id}
                  name={participant.name}
                  instagramHandles={participant.instagramHandles}
                  linkedinHandle={participant.linkedinHandle}
                  featured={participant.isFeaturedOrganizer}
                  size="lg"
                />
              </div>
              <div className="min-w-0">
                <h2
                  id="slideover-title"
                  className="text-lg leading-snug font-bold text-[#111010] dark:text-[#f7f7f7] [overflow-wrap:anywhere] sm:text-xl"
                >
                  {participant.name}
                </h2>
                <ParticipantRolePill role={participant.launchRole} />
                <div className="mt-1.5">
                  <ParticipantPills participant={participant} showCity />
                </div>
              </div>
            </div>

            {participant.hasSocialLinks || participant.websiteUrl ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {participant.instagramHandles.map((handle, index) => (
                  <SocialLink
                    key={handle}
                    href={participant.instagramUrls[index]}
                    network="instagram"
                    name={participant.name}
                    handle={handle}
                    showLabel
                  />
                ))}
                {participant.linkedinUrl && (
                  <SocialLink href={participant.linkedinUrl} network="linkedin" name={participant.name} />
                )}
                {participant.websiteUrl && (
                  <SocialLink href={participant.websiteUrl} network="website" name={participant.name} />
                )}
              </div>
            ) : (
              <p className="text-xs text-[#6a6764] dark:text-[#a39994]">Sem link social informado</p>
            )}
            <div className="flex flex-wrap items-start gap-2">
              <UButton variant="outline" size="sm" className="min-h-11!" onClick={() => onEditProfile(participant)} aria-haspopup="dialog">
                <Pencil className="size-3.5" aria-hidden="true" />
                Editar meu perfil
              </UButton>
              <CommunityRoleEditor key={participant.id} participant={participant} onSave={onSaveLaunchRole} />
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-[#6a6764] dark:text-[#a39994]">
              {participant.source === 'whatsapp' || participant.source === 'featured' ? 'Apresentação no Grupo' : 'Sobre o perfil'}
            </h3>
            <div className="camp-octa-md [--octa-bg:var(--camp-bg-000)] [--octa-border:var(--camp-line-100)] p-4 text-sm text-[#4d4a48] dark:text-[#cec3be] leading-relaxed whitespace-pre-line">
              {participant.bio ||
                participant.roleOrBusiness ||
                'Perfil adicionado a partir da lista colaborativa de contatos do grupo.'}
            </div>
          </div>

          {participant.joinedAt && (
            <p className="mt-4 text-xs font-mono text-[#6a6764] dark:text-[#a39994] tabular-nums">
              Registrado no grupo em {participant.joinedAt}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="mx-px mb-px shrink-0 border-t border-[var(--camp-line-100)] bg-[var(--camp-bg-000)] px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <UButton
              variant={isConnected ? 'soft' : 'solid'}
              size="sm"
              onClick={() => onToggleConnected(participant.id)}
              className="min-h-11! min-w-0 flex-1 whitespace-normal!"
            >
              {isConnected ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#177245] dark:text-[#4cc27f]" />
                  <span>Conectado</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Marcar como conectado</span>
                </>
              )}
            </UButton>
            <UButton variant="outline" size="sm" onClick={onClose} className="min-h-11!">
              Fechar
            </UButton>
          </div>
        </div>
      </aside>
    </div>
  );
}
