import { ChevronUp, Github, MessageCircle, MessageSquare } from 'lucide-react';

const issueUrl = 'https://github.com/move-marketing-digital/camp-conecta/issues/new';
const linkClassName = 'camp-chamfer-sm flex min-h-11 items-center gap-2 px-2 text-sm text-[#4d4a48] hover:bg-[#f0f1ef] focus-visible:bg-[#f0f1ef] focus-visible:outline-none dark:text-[#cec3be] dark:hover:bg-[#221f1e] dark:focus-visible:bg-[#221f1e]';

export function FeedbackPill({ whatsAppUrl }: { whatsAppUrl?: string }) {
  return (
    <details
      className="group fixed z-30 [bottom:calc(0.75rem+env(safe-area-inset-bottom))] [right:calc(0.75rem+env(safe-area-inset-right))] sm:[bottom:calc(1rem+env(safe-area-inset-bottom))] sm:[right:calc(1rem+env(safe-area-inset-right))]"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.stopPropagation();
          event.currentTarget.open = false;
          event.currentTarget.querySelector('summary')?.focus();
        }
      }}
    >
      <summary className="camp-octa-sm flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-xs font-medium text-[#4d4a48] [--octa-bg:var(--camp-bg-100)] hover:text-[#111010] focus-visible:text-[#111010] focus-visible:[--octa-border:currentColor] dark:text-[#cec3be] dark:hover:text-[#f7f7f7] dark:focus-visible:text-[#f7f7f7] [&::-webkit-details-marker]:hidden">
        <MessageSquare aria-hidden="true" size={15} />
        Sugestões
        <ChevronUp aria-hidden="true" size={13} className="group-open:rotate-180" />
      </summary>

      <div className="absolute right-0 bottom-full mb-2 w-64 max-w-[calc(100vw-1.5rem-env(safe-area-inset-left)-env(safe-area-inset-right))] sm:max-w-[calc(100vw-2rem-env(safe-area-inset-left)-env(safe-area-inset-right))]">
        <div className="camp-octa-md p-2 [--octa-bg:var(--camp-bg-100)]">
          <p className="px-2 pt-1 text-sm font-semibold">Sugira melhorias ou relate bugs</p>
          <a href={issueUrl} target="_blank" rel="noopener noreferrer" className={linkClassName}>
            <Github aria-hidden="true" size={16} />
            Abrir uma issue no GitHub
          </a>
          {whatsAppUrl && (
            <a href={whatsAppUrl} target="_blank" rel="noopener noreferrer" className={linkClassName}>
              <MessageCircle aria-hidden="true" size={16} />
              Enviar pelo WhatsApp
            </a>
          )}
        </div>
      </div>
    </details>
  );
}
