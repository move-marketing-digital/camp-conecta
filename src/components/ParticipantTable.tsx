import { Check, CheckCircle2 } from 'lucide-react';
import type { Participant } from '../types/participant';
import { ParticipantPills, ParticipantRolePill } from './ParticipantPills';
import { UAvatar } from './ui/NuxtPrimitives';
import { SocialLink } from './ui/SocialLink';

interface ParticipantTableProps {
  participants: Participant[];
  connectedIds: Set<string>;
  onToggleConnected: (id: string) => void;
  onSelectParticipant: (participant: Participant) => void;
}

export function ParticipantTable({
  participants,
  connectedIds,
  onToggleConnected,
  onSelectParticipant,
}: ParticipantTableProps) {
  return (
    <div className="camp-octa-md [--octa-bg:var(--camp-bg-100)] [--octa-border:var(--camp-line-100)]">
      <div className="overflow-x-auto min-[680px]:overflow-visible">
        <table className="w-full text-left border-separate border-spacing-0 sm:max-lg:[&_th]:px-2 sm:max-lg:[&_td]:px-2">
          <thead className="min-[680px]:sticky min-[680px]:top-[65px] min-[680px]:z-10">
            <tr className="bg-[#f0f1ef] dark:bg-[#111010] text-[11px] font-mono uppercase tracking-[0.08em] text-[#6a6764] dark:text-[#a39994] [&>th]:border-b [&>th]:border-[#e3e5e1] dark:[&>th]:border-[#2f2b29]">
              <th scope="col" className="py-3 px-4 w-12 tabular-nums">
                #
              </th>
              <th scope="col" className="py-3 px-4">
                Participante
              </th>
              <th scope="col" className="py-3 px-4 hidden md:table-cell">
                Segmentos
              </th>
              <th scope="col" className="py-3 px-4">
                Instagram
              </th>
              <th scope="col" className="py-3 px-4 hidden sm:table-cell">
                LinkedIn
              </th>
              <th scope="col" className="py-3 px-4 text-right">
                Conexão
              </th>
            </tr>
          </thead>
          <tbody className="text-sm [&>tr+tr>td]:border-t [&>tr+tr>td]:border-[#e3e5e1] dark:[&>tr+tr>td]:border-[#2f2b29]">
            {participants.map((p, index) => {
              const isConnected = connectedIds.has(p.id);
              return (
                <tr
                  key={p.id}
                  className="hover:bg-[#f7f7f7] dark:hover:bg-[#221f1e]/60 transition-colors"
                >
                  <td className="py-3 px-4 text-xs font-mono text-[#6a6764] dark:text-[#a39994] tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-[180px]">
                      <UAvatar
                        participantId={p.id}
                        name={p.name}
                        instagramHandles={p.instagramHandles}
                        linkedinHandle={p.linkedinHandle}
                        featured={p.isFeaturedOrganizer}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectParticipant(p)}
                          className="font-medium text-[#111010] dark:text-[#f7f7f7] hover:text-[#ff351a] transition-colors text-left truncate block max-w-[220px] cursor-pointer"
                        >
                          {p.name}
                        </button>
                        <ParticipantRolePill role={p.launchRole} />
                        {p.roleOrBusiness && (
                          <p className="text-xs text-[#6a6764] dark:text-[#a39994] truncate max-w-[220px]">
                            {p.roleOrBusiness}
                          </p>
                        )}
                        <div className="mt-1.5 md:hidden">
                          <ParticipantPills participant={p} />
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 hidden md:table-cell">
                    <ParticipantPills participant={p} />
                  </td>
                  <td className="py-3 px-4">
                    {p.instagramHandles.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {p.instagramHandles.map((handle, index) => (
                          <SocialLink
                            key={handle}
                            href={p.instagramUrls[index]}
                            network="instagram"
                            name={p.name}
                            handle={handle}
                            size="compact"
                          />
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-[#6a6764] dark:text-[#a39994]">—</span>
                    )}
                  </td>
                  <td className="py-3 px-4 hidden sm:table-cell">
                    {p.linkedinUrl ? (
                      <SocialLink href={p.linkedinUrl} network="linkedin" name={p.name} size="compact" />
                    ) : (
                      <span className="text-xs text-[#6a6764] dark:text-[#a39994]">—</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onToggleConnected(p.id)}
                      aria-label={
                        isConnected
                          ? `Desmarcar conexão com ${p.name}`
                          : `Marcar ${p.name} como conectado`
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                        isConnected
                          ? 'camp-chamfer-sm bg-[#177245]/10 text-[#177245] dark:bg-[#4cc27f]/15 dark:text-[#4cc27f]'
                          : 'camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-100)] [--octa-border:var(--camp-line-100)] hover:[--octa-bg:var(--camp-bg-200)] text-[#4d4a48] dark:text-[#cec3be]'
                      }`}
                    >
                      {isConnected ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Conectado</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Conectar</span>
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
