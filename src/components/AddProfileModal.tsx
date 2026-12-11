import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  PARTICIPANT_CATEGORIES,
  type LaunchRole,
  type Participant,
  type ParticipantCategory,
  type ProfileForm,
} from '../types/participant';
import {
  extractSocialFromText,
  normalizeInstagramHandle,
  normalizeLinkedinUrl,
} from '../utils/whatsappParser';
import { profileFormValues } from '../utils/profileForm';
import { LaunchRolePicker } from './LaunchRolePicker';
import { UButton } from './ui/NuxtPrimitives';

interface AddProfileModalProps {
  profile?: Participant | null;
  initialName: string;
  communityEdit?: boolean;
  onClose: () => void;
  onSubmitProfile: (data: ProfileForm) => Promise<void>;
}

export function AddProfileModal({
  profile,
  initialName,
  communityEdit = false,
  onClose,
  onSubmitProfile,
}: AddProfileModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const initial = profileFormValues(profile, initialName);
  const [name, setName] = useState(initial.name);
  const [city, setCity] = useState(initial.city);
  const [category, setCategory] = useState<ParticipantCategory>(initial.category);
  const [launchRole, setLaunchRole] = useState<LaunchRole | null>(initial.launchRole);
  const [roleOrBusiness, setRoleOrBusiness] = useState(initial.roleOrBusiness);
  const [instagramInput, setInstagramInput] = useState(initial.instagramInput);
  const [linkedinInput, setLinkedinInput] = useState(initial.linkedinInput);
  const [bio, setBio] = useState(initial.bio);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { dialog.current?.showModal(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setErrorMsg('Informe seu nome (mínimo de 2 caracteres).');
      return;
    }

    const igExtracted = extractSocialFromText(instagramInput);
    const directHandle = normalizeInstagramHandle(instagramInput);
    const hasValidIg = igExtracted.instagramHandles.length > 0 || Boolean(directHandle);
    const hasValidLi = linkedinInput.trim()
      ? Boolean(normalizeLinkedinUrl(linkedinInput.trim()))
      : false;

    if (instagramInput.trim() && !hasValidIg) {
      setErrorMsg('Informe um @ ou link válido do Instagram.');
      return;
    }

    if (!communityEdit && !hasValidIg && !hasValidLi) {
      setErrorMsg('Informe um @/link válido do Instagram ou URL do LinkedIn.');
      return;
    }

    if (linkedinInput.trim() && !hasValidLi) {
      setErrorMsg('Link do LinkedIn inválido. Use o formato https://www.linkedin.com/in/seu-perfil');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitProfile({
        name: trimmedName,
        city: city.trim(),
        category,
        launchRole,
        roleOrBusiness: roleOrBusiness.trim(),
        bio: bio.trim(),
        instagramInput: instagramInput.trim(),
        linkedinInput: linkedinInput.trim(),
      });
      dialog.current?.close();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível salvar o perfil.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog ref={dialog} onClose={onClose} onCancel={(event) => { if (submitting) event.preventDefault(); }} className="camp-octa-lg m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-hidden p-0 text-[var(--camp-ink-100)] backdrop:bg-black/60" aria-labelledby="add-profile-title">
        <div className="flex max-h-[calc(100dvh-2rem)] min-h-0 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--camp-line-100)] px-6 py-4">
            <div>
              <h2
                id="add-profile-title"
                className="text-base font-bold text-[#111010] dark:text-[#f7f7f7]"
              >
                {profile ? 'Editar meu perfil' : 'Adicionar meu perfil'}
              </h2>
              <p className="text-xs text-[#6a6764] dark:text-[#a39994]">
                {communityEdit
                  ? 'As alterações aparecem no diretório. Edite apenas o seu perfil.'
                  : 'Compartilhe seu Instagram ou LinkedIn para os participantes do evento.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              disabled={submitting}
              aria-label="Fechar modal"
              className="camp-chamfer-sm p-1.5 text-[#6a6764] hover:text-[#111010] dark:hover:text-[#f7f7f7] hover:bg-[#f0f1ef] dark:hover:bg-[#221f1e] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="min-h-0 space-y-4 overflow-y-auto p-6">
            {errorMsg && (
              <div
                role="alert"
                className="camp-chamfer-sm p-3 border border-[#ff351a]/40 bg-[#ff351a]/10 text-xs font-medium text-[#d42a10] dark:text-[#ff6b54]"
              >
                {errorMsg}
              </div>
            )}

            <LaunchRolePicker value={launchRole} onChange={setLaunchRole} disabled={submitting} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-medium text-[#4d4a48] dark:text-[#cec3be]"
                >
                  Nome completo *
                </label>
                <div className="camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-000)] [--octa-border:var(--camp-line-100)]">
                  <input
                    id="profile-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Ana Paula Silva"
                    className="w-full h-10 px-3 bg-transparent text-sm text-[#111010] dark:text-[#f7f7f7] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-city"
                  className="block text-xs font-medium text-[#4d4a48] dark:text-[#cec3be]"
                >
                  Cidade / UF
                </label>
                <div className="camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-000)] [--octa-border:var(--camp-line-100)]">
                  <input
                    id="profile-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Ex: São José dos Campos, SP"
                    className="w-full h-10 px-3 bg-transparent text-sm text-[#111010] dark:text-[#f7f7f7] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-instagram"
                  className="block text-xs font-medium text-[#4d4a48] dark:text-[#cec3be]"
                >
                  Instagram (@ ou URL)
                </label>
                <div className="camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-000)] [--octa-border:var(--camp-line-100)]">
                  <input
                    id="profile-instagram"
                    type="text"
                    value={instagramInput}
                    onChange={(e) => setInstagramInput(e.target.value)}
                    placeholder="@seu_perfil ou link"
                    className="w-full h-10 px-3 bg-transparent text-sm font-mono text-[#111010] dark:text-[#f7f7f7] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-linkedin"
                  className="block text-xs font-medium text-[#4d4a48] dark:text-[#cec3be]"
                >
                  LinkedIn (opcional)
                </label>
                <div className="camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-000)] [--octa-border:var(--camp-line-100)]">
                  <input
                    id="profile-linkedin"
                    type="url"
                    value={linkedinInput}
                    onChange={(e) => setLinkedinInput(e.target.value)}
                    placeholder="https://linkedin.com/in/..."
                    className="w-full h-10 px-3 bg-transparent text-sm text-[#111010] dark:text-[#f7f7f7] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-category"
                className="block text-xs font-medium text-[#4d4a48] dark:text-[#cec3be]"
              >
                Segmento de atuação
              </label>
              <div className="camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-000)] [--octa-border:var(--camp-line-100)]">
                <select
                  id="profile-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ParticipantCategory)}
                  className="w-full h-10 px-3 bg-transparent text-sm text-[#111010] dark:text-[#f7f7f7] dark:[&>option]:bg-[#1a1817] focus:outline-none"
                >
                  {PARTICIPANT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-role" className="block text-xs font-medium text-[#4d4a48] dark:text-[#cec3be]">
                Empresa / Especialidade
              </label>
              <div className="camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-000)] [--octa-border:var(--camp-line-100)]">
                <input
                  id="profile-role"
                  type="text"
                  value={roleOrBusiness}
                  onChange={(e) => setRoleOrBusiness(e.target.value)}
                  placeholder="Ex: Gestora de tráfego e lançamentos"
                  className="w-full h-10 px-3 bg-transparent text-sm text-[#111010] dark:text-[#f7f7f7] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-bio"
                className="block text-xs font-medium text-[#4d4a48] dark:text-[#cec3be]"
              >
                O que você faz e quem procura no evento
              </label>
              <div className="camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-000)] [--octa-border:var(--camp-line-100)]">
                <textarea
                  id="profile-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Conte brevemente seu projeto, produtos e que tipo de parcerias busca na imersão..."
                  className="w-full p-3 bg-transparent text-sm text-[#111010] dark:text-[#f7f7f7] focus:outline-none resize-none"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <UButton variant="outline" size="md" onClick={() => dialog.current?.close()} disabled={submitting}>
                Cancelar
              </UButton>
              <UButton type="submit" variant="solid" size="md" disabled={submitting}>
                {submitting ? 'Salvando…' : profile ? 'Salvar alterações' : 'Publicar no painel'}
              </UButton>
            </div>
          </form>
        </div>
    </dialog>
  );
}
