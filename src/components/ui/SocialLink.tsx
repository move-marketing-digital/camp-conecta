import { Globe, Instagram, Linkedin } from 'lucide-react';
import { ControlTooltip } from './ControlTooltip';

const networks = {
  instagram: { name: 'Instagram', Icon: Instagram },
  linkedin: { name: 'LinkedIn', Icon: Linkedin },
  website: { name: 'site', Icon: Globe },
};

interface SocialLinkProps {
  href: string;
  network: keyof typeof networks;
  name: string;
  handle?: string;
  showLabel?: boolean | 'desktop';
  size?: 'compact' | 'default';
}

export function SocialLink({ href, network, name, handle, showLabel = false, size = 'default' }: SocialLinkProps) {
  const { name: networkName, Icon } = networks[network];
  const label = network === 'website' ? href.replace(/^https?:\/\//, '').replace(/\/$/, '') : networkName;
  const tooltip = handle ? `@${handle}` : label;
  const accessibleLabel = handle
    ? `Abrir ${networkName} @${handle}`
    : network === 'website'
      ? `Abrir site de ${name} (${label})`
      : `Abrir ${networkName} de ${name}`;
  const dimensions = showLabel === 'desktop'
    ? 'h-11 min-w-11 gap-2 text-xs sm:px-2 lg:px-3'
    : showLabel ? 'min-h-11 gap-1.5 px-2.5 text-xs sm:min-h-8'
      : size === 'compact' ? 'size-10 lg:size-8' : 'size-11 sm:size-9';

  return (
    <ControlTooltip label={tooltip}>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={accessibleLabel}
        className={`camp-octa-sm camp-octa-social inline-flex min-w-0 items-center justify-center ${dimensions}`}
      >
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        {showLabel && <span className={showLabel === 'desktop' ? 'hidden truncate sm:inline' : 'truncate'}>{tooltip}</span>}
      </a>
    </ControlTooltip>
  );
}
