import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import publishedAvatarPaths from '../../utils/publishedAvatarPaths.json';

type ButtonVariant = 'solid' | 'soft' | 'outline' | 'ghost';
type ButtonSize = 'xs' | 'sm' | 'md';

interface UButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: React.Ref<HTMLButtonElement>;
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  solid: 'camp-btn-primary',
  soft: 'camp-octa-sm [--octa-bg:var(--camp-bg-200)] [--octa-border:var(--camp-bg-200)] hover:[--octa-bg:var(--camp-bg-300)] hover:[--octa-border:var(--camp-bg-300)] focus-visible:[--octa-border:var(--camp-brasa-500)] focus-visible:outline-none text-[#111010] dark:text-[#f7f7f7]',
  outline:
    'camp-octa-sm camp-octa-interactive [--octa-bg:var(--camp-bg-100)] [--octa-border:var(--camp-line-100)] hover:[--octa-bg:var(--camp-bg-200)] text-[#111010] dark:text-[#f7f7f7]',
  ghost:
    'camp-chamfer-sm text-[#4d4a48] hover:bg-[#f0f1ef] hover:text-[#111010] dark:text-[#cec3be] dark:hover:bg-[#221f1e] dark:hover:text-[#f7f7f7] focus-visible:outline-none focus-visible:bg-[#f0f1ef] dark:focus-visible:bg-[#221f1e]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'px-2.5 py-1.5 text-xs gap-1.5 min-h-[32px]',
  sm: 'px-3.5 py-2 text-xs font-medium gap-1.5 min-h-[38px]',
  md: 'px-4 py-2 text-sm font-medium gap-2 min-h-[40px]',
};

export function UButton({
  variant = 'outline',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}: UButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

interface UCardProps {
  children: React.ReactNode;
  className?: string;
}

export function UCard({ children, className = '' }: UCardProps) {
  return (
    <div
      className={`camp-octa-md [--octa-bg:var(--camp-bg-100)] [--octa-border:var(--camp-line-100)] ${className}`}
    >
      {children}
    </div>
  );
}

const AVATAR_TONES = [
  'bg-[#f0f1ef] text-[#111010] dark:bg-[#221f1e] dark:text-[#f7f7f7]',
  'bg-[#f5f2ec] text-[#6d5232] dark:bg-[#262018] dark:text-[#d0ad7e]',
  'bg-[#e4e6e2] text-[#111010] dark:bg-[#2e2a28] dark:text-[#f7f7f7]',
  'bg-[#fff0ed] text-[#b4230e] dark:bg-[#2c1916] dark:text-[#ff8573]',
];

function getInitials(name: string): string {
  const clean = name
    .replace(/^@/, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim();
  const honorifics = new Set(['dr', 'dra', 'prof', 'profa']);
  const rawParts = clean.split(/\s+/).filter(Boolean);
  const parts =
    rawParts.length > 1 && honorifics.has(rawParts[0].toLowerCase())
      ? rawParts.slice(1)
      : rawParts;
  if (parts.length === 0) return 'CC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getToneIndex(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % AVATAR_TONES.length;
  }
  return Math.abs(hash) % AVATAR_TONES.length;
}

// Client-side batched avatar URL resolver to prevent burst 404s and maximize social photo hits
const publishedAvatars = new Map<string, string>(Object.entries(publishedAvatarPaths));
const resolvedAvatarMemoryCache = new Map<string, string | null>();
const pendingAvatarRequests = new Map<
  string,
  {
    ig: string[];
    li: string | null;
    listeners: Array<(url: string | null) => void>;
  }
>();
let batchTimer: ReturnType<typeof setTimeout> | null = null;

async function flushAvatarBatch() {
  batchTimer = null;
  const entries = Array.from(pendingAvatarRequests.entries());
  pendingAvatarRequests.clear();
  if (entries.length === 0) return;

  const chunks: Array<typeof entries> = [];
  for (let i = 0; i < entries.length; i += 2) {
    chunks.push(entries.slice(i, i + 2));
  }

  let cursor = 0;
  const worker = async () => {
    while (cursor < chunks.length) {
      const chunk = chunks[cursor];
      cursor += 1;
      try {
        const res = await fetch('/api/avatars/resolve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: chunk.map(([key, val]) => ({ key, ig: val.ig, li: val.li })),
          }),
        });
        const data = res.ok ? await res.json() : { resolved: {} };
        const map: Record<string, string | null> = data?.resolved ?? {};
        for (const [key, val] of chunk) {
          const url = map[key] ?? null;
          resolvedAvatarMemoryCache.set(key, url);
          for (const listener of val.listeners) {
            listener(url);
          }
        }
      } catch {
        for (const [key, val] of chunk) {
          resolvedAvatarMemoryCache.set(key, null);
          for (const listener of val.listeners) {
            listener(null);
          }
        }
      }
    }
  };

  await Promise.all([worker(), worker()]);
}

function subscribeAvatarUrl(
  key: string,
  ig: string[],
  li: string | null,
  cb: (url: string | null) => void
): () => void {
  if (resolvedAvatarMemoryCache.has(key)) {
    cb(resolvedAvatarMemoryCache.get(key) ?? null);
    return () => {};
  }

  let entry = pendingAvatarRequests.get(key);
  if (!entry) {
    entry = { ig, li, listeners: [] };
    pendingAvatarRequests.set(key, entry);
  }
  entry.listeners.push(cb);

  if (!batchTimer) {
    batchTimer = setTimeout(flushAvatarBatch, 40);
  }

  return () => {
    const current = pendingAvatarRequests.get(key);
    if (!current) return;
    current.listeners = current.listeners.filter((fn) => fn !== cb);
  };
}

export function UAvatar({
  participantId,
  name,
  instagramHandles = [],
  linkedinHandle = null,
  featured = false,
  size = 'md',
}: {
  participantId: string;
  name: string;
  instagramHandles?: string[];
  linkedinHandle?: string | null;
  featured?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const publishedUrl = publishedAvatars.get(participantId);
  const handlesKey = useMemo(() => {
    if (publishedUrl) return '';
    const igStr = instagramHandles.slice(0, 3).join(',');
    const liStr = linkedinHandle ?? '';
    return igStr || liStr ? `ig:${igStr}|li:${liStr}` : '';
  }, [publishedUrl, instagramHandles, linkedinHandle]);

  const [resolvedUrl, setResolvedUrl] = useState<string | null>(() =>
    handlesKey ? resolvedAvatarMemoryCache.get(handlesKey) ?? null : null
  );
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const avatarUrl = publishedUrl ?? resolvedUrl;

  useEffect(() => {
    if (!handlesKey) {
      setResolvedUrl(null);
      return;
    }
    if (resolvedAvatarMemoryCache.has(handlesKey)) {
      setResolvedUrl(resolvedAvatarMemoryCache.get(handlesKey) ?? null);
      return;
    }
    return subscribeAvatarUrl(handlesKey, instagramHandles, linkedinHandle, (url) => {
      setResolvedUrl(url);
    });
  }, [handlesKey, instagramHandles, linkedinHandle]);

  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
        ? 'w-12 h-12 text-base'
        : 'w-10 h-10 text-sm';

  const tone = featured
    ? 'bg-[#111010] text-white dark:bg-[#f7f7f7] dark:text-[#111010]'
    : AVATAR_TONES[getToneIndex(name)];

  return (
    <div
      className={`relative ${sizeClass} ${tone} camp-chamfer-sm flex items-center justify-center font-semibold tracking-tight shrink-0 select-none overflow-hidden`}
    >
      <span aria-hidden="true">{getInitials(name)}</span>
      {avatarUrl && avatarUrl !== failedUrl && (
        <img
          key={avatarUrl}
          src={avatarUrl}
          alt={`Foto de perfil de ${name}`}
          referrerPolicy="no-referrer"
          onLoad={() => setLoadedUrl(avatarUrl)}
          onError={() => setFailedUrl(avatarUrl)}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
            loadedUrl === avatarUrl ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error';
}

export function UToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((t) => (
        <div key={t.id} className="drop-shadow-lg">
          <div
            role="status"
            className="pointer-events-auto camp-octa-sm [--octa-bg:var(--camp-bg-100)] [--octa-border:var(--camp-line-100)] flex items-center justify-between gap-3 px-4 py-3 text-sm text-[#111010] dark:text-[#f7f7f7]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {t.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[#177245] dark:text-[#4cc27f] shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-[#ff351a] shrink-0" />
              )}
              <span className="truncate">{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Fechar notificação"
              className="text-[#6a6764] hover:text-[#111010] dark:hover:text-[#f7f7f7] p-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
