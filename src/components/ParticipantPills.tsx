import { Award, Compass, MapPin, type LucideIcon } from 'lucide-react';
import type { LaunchRole, Participant } from '../types/participant';

interface ParticipantPillsProps {
  participant: Pick<Participant, 'city' | 'category' | 'categories'>;
  showCity?: boolean;
}

const pill = 'max-w-full rounded-full px-2.5 py-1 leading-tight font-medium [overflow-wrap:anywhere]';
const neutralPill = `${pill} bg-[var(--camp-bg-200)] text-[10px] text-[var(--camp-ink-200)]`;
export const rolePalette: Record<LaunchRole, string> = {
  Especialista: '[--role-bg:#e8f1ff] [--role-ink:#183e78] dark:[--role-bg:#192a46] dark:[--role-ink:#bed8ff]',
  Estrategista: '[--role-bg:#fff0ed] [--role-ink:#b4230e] dark:[--role-bg:#2c1916] dark:[--role-ink:#ff8573]',
};
const roleIcons: Record<LaunchRole, LucideIcon> = { Especialista: Award, Estrategista: Compass };

export function LaunchRoleIcon({ role, className }: { role: LaunchRole; className: string }) {
  const Icon = roleIcons[role];
  return <Icon className={`shrink-0 ${className}`} strokeWidth={2.5} aria-hidden="true" />;
}

export function ParticipantRolePill({ role }: { role?: LaunchRole | null }) {
  return role ? (
    <span className={`${pill} mt-1 flex w-fit items-center gap-1 bg-[var(--role-bg)] text-[10px] font-semibold text-[var(--role-ink)] ${rolePalette[role]}`}>
      <LaunchRoleIcon role={role} className="size-2.5" />
      <span className="min-w-0">{role}</span>
    </span>
  ) : null;
}

export function ParticipantPills({ participant, showCity = false }: ParticipantPillsProps) {
  const { category, categories, city } = participant;
  const segments = [...new Set(categories?.length ? categories : [category])];

  return (
    <ul role="list" aria-label="Informações do perfil" className="flex min-w-0 flex-wrap items-center gap-1.5">
      {segments.map((segment) => (
        <li key={segment} className={neutralPill}>{segment}</li>
      ))}
      {showCity && city && (
        <li className={`${neutralPill} inline-flex items-center gap-1`}>
          <MapPin className="size-2.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0">{city}</span>
        </li>
      )}
    </ul>
  );
}
