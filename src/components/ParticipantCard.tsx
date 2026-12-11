import { Check, CheckCircle2 } from 'lucide-react';
import type { Participant } from '../types/participant';
import { ParticipantPills, ParticipantRolePill } from './ParticipantPills';
import { ControlTooltip } from './ui/ControlTooltip';
import { UAvatar, UCard } from './ui/NuxtPrimitives';
import { SocialLink } from './ui/SocialLink';

interface ParticipantCardProps {
  participant: Participant;
  isConnected: boolean;
  onToggleConnected: (id: string) => void;
  onSelectParticipant: (participant: Participant) => void;
}

export function ParticipantCard({
  participant,
  isConnected,
  onToggleConnected,
  onSelectParticipant,
}: ParticipantCardProps) {
  const summaryText =
    participant.bio ||
    participant.roleOrBusiness ||
    'Participante da imersão. Clique para ver mais detalhes.';

  return (
    <UCard className="p-5 flex flex-col justify-between gap-4 hover:[--octa-border:var(--camp-line-150)]">
      <div className="space-y-3">
        {/* Card Header: Avatar + Name + Connect Toggle */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <UAvatar
              participantId={participant.id}
              name={participant.name}
              instagramHandles={participant.instagramHandles}
              linkedinHandle={participant.linkedinHandle}
              featured={participant.isFeaturedOrganizer}
              size="md"
            />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[#111010] dark:text-[#f7f7f7] truncate">
                <button
                  type="button"
                  onClick={() => onSelectParticipant(participant)}
                  className="text-left hover:text-[#ff351a] transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline"
                >
                  {participant.name}
                </button>
              </h3>
              <ParticipantRolePill role={participant.launchRole} />
            </div>
          </div>

          <ControlTooltip label={isConnected ? 'Conectado' : 'Marcar como conectado'} className="shrink-0">
            <button
              type="button"
              onClick={() => onToggleConnected(participant.id)}
              aria-label={
                isConnected
                  ? `Desmarcar conexão com ${participant.name}`
                  : `Marcar ${participant.name} como conectado`
              }
              aria-pressed={isConnected}
              className={`camp-octa-sm inline-flex size-8 shrink-0 items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:[--octa-border:var(--camp-brasa-500)] ${
                isConnected
                  ? '[--octa-bg:rgba(23,114,69,0.12)] [--octa-border:rgba(23,114,69,0.45)] text-[#177245] dark:[--octa-bg:rgba(76,194,127,0.16)] dark:[--octa-border:rgba(76,194,127,0.45)] dark:text-[#4cc27f]'
                  : 'camp-octa-interactive [--octa-bg:var(--camp-bg-000)] [--octa-border:var(--camp-line-100)] hover:[--octa-bg:var(--camp-bg-200)] text-[#6a6764] hover:text-[#111010] dark:text-[#a39994] dark:hover:text-[#f7f7f7]'
              }`}
            >
              {isConnected ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Check className="w-4 h-4" />
              )}
            </button>
          </ControlTooltip>
        </div>

        <ParticipantPills participant={participant} />

        {/* Intro / Pitch */}
        <p className="text-xs sm:text-sm text-[#4d4a48] dark:text-[#cec3be] leading-relaxed line-clamp-3">
          {summaryText}
        </p>
      </div>

      {/* Social Links Footer */}
      <div className="pt-3 border-t border-[#e3e5e1] dark:border-[#2f2b29] flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {participant.instagramHandles.map((handle, index) => (
            <SocialLink
              key={handle}
              href={participant.instagramUrls[index]}
              network="instagram"
              name={participant.name}
              handle={handle}
            />
          ))}

          {participant.linkedinUrl && (
            <SocialLink href={participant.linkedinUrl} network="linkedin" name={participant.name} />
          )}

          {participant.websiteUrl && (
            <SocialLink href={participant.websiteUrl} network="website" name={participant.name} />
          )}

          {!participant.hasSocialLinks && !participant.websiteUrl && (
            <span className="text-xs text-[#6a6764] dark:text-[#a39994]">
              Sem link social informado
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelectParticipant(participant)}
          aria-label={`Ver detalhes de ${participant.name}`}
          className="text-xs font-medium text-[#6a6764] hover:text-[#ff351a] dark:text-[#a39994] dark:hover:text-[#ff6b54] whitespace-nowrap shrink-0 cursor-pointer px-1.5 py-1"
        >
          Ver mais
        </button>
      </div>
    </UCard>
  );
}
