import { LAUNCH_ROLES, type LaunchRole } from '../types/participant';
import { LaunchRoleIcon, rolePalette } from './ParticipantPills';

interface HeroOverviewProps {
  eventTitle: string;
  roleCounts: Record<LaunchRole, number>;
  selectedLaunchRole: LaunchRole | null;
  onSelectLaunchRole: (role: LaunchRole) => void;
}

const eventTitleWithDate = /^(.+?) — (.+)$/;

const launchRoleCopy: Record<LaunchRole, { title: string; description: string }> = {
  Especialista: { title: 'Especialistas', description: 'Lançam produtos a partir da própria especialidade.' },
  Estrategista: { title: 'Estrategistas', description: 'Planejam e conduzem lançamentos.' },
};

export function HeroOverview({
  eventTitle,
  roleCounts,
  selectedLaunchRole,
  onSelectLaunchRole,
}: HeroOverviewProps) {
  const titleParts = eventTitle.match(eventTitleWithDate);

  return (
    <section className="pt-8 pb-6 space-y-6">
      <div className="space-y-2.5 max-w-2xl">
        <p className="inline-flex items-start gap-2 text-xs font-mono font-medium uppercase tracking-[0.08em] text-[#d42a10] dark:text-[#ff6b54]">
          <span className="mt-[5px] size-1.5 shrink-0 bg-[#ff351a]" aria-hidden="true" />
          {titleParts ? (
            <span>
              {titleParts[1]}
              <span className="hidden sm:inline">{' — '}</span>
              <span className="block sm:inline">{titleParts[2]}</span>
            </span>
          ) : <span>{eventTitle}</span>}
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111010] dark:text-[#f7f7f7] [text-wrap:balance]">
          Painel público de conexões do Camp
        </h1>
        <p className="text-sm sm:text-base text-[#4d4a48] dark:text-[#cec3be] leading-relaxed">
          Encontre participantes, veja suas áreas de atuação e continue a conversa depois do evento.
        </p>
      </div>
      <div role="group" aria-label="Filtrar por papel em lançamentos" className="grid grid-cols-2 gap-2.5 sm:gap-4">
        {LAUNCH_ROLES.map((role) => {
          const active = selectedLaunchRole === role;
          const { title, description } = launchRoleCopy[role];
          return (
            <button
              key={role}
              type="button"
              aria-pressed={active}
              aria-controls="lista-participantes"
              onClick={() => onSelectLaunchRole(role)}
              className={`camp-octa-md camp-octa-interactive flex cursor-pointer flex-col p-3 text-left sm:p-5 ${rolePalette[role]} ${active
                ? '[--octa-bg:var(--role-bg)] [--octa-border:var(--role-ink)]'
                : '[--octa-bg:var(--camp-bg-100)] [--octa-border:var(--camp-line-150)]'}`}
            >
              <span className="flex w-full items-start justify-between gap-1">
                <span className="text-xs font-semibold sm:text-base">{title}</span>
                <LaunchRoleIcon role={role} className="size-4 text-[var(--role-ink)] sm:size-5" />
              </span>
              <span className="mt-2 block text-3xl font-bold leading-none tracking-tight text-[var(--role-ink)] tabular-nums sm:text-4xl">
                {roleCounts[role]}
              </span>
              <span className="mt-2 block text-xs text-[var(--camp-ink-200)] sm:text-sm">{description}</span>
            </button>
          );
        })}
      </div>

    </section>
  );
}
