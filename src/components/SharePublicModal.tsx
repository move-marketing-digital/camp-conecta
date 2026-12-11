import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, X } from 'lucide-react';
import { UButton } from './ui/NuxtPrimitives';

interface SharePublicModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCopySuccess: (message: string) => void;
}

export function SharePublicModal({
  isOpen,
  onClose,
  onCopySuccess,
}: SharePublicModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const urlInput = useRef<HTMLInputElement>(null);

  const publicUrl =
    typeof window !== 'undefined' ? window.location.origin : '';
  const isLocal = typeof window !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

  useEffect(() => {
    if (!isOpen || !publicUrl) return;
    QRCode.toDataURL(publicUrl, {
      width: 220,
      margin: 2,
      color: {
        dark: '#111010',
        light: '#ffffff',
      },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [isOpen, publicUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopyError(false);
      setCopiedUrl(true);
      onCopySuccess('Link copiado!');
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      urlInput.current?.select();
      setCopyError(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#111010]/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md drop-shadow-2xl">
        <div className="camp-octa-lg flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden">
          <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--camp-line-100)] px-6 py-4">
            <div>
              <h2
                id="share-modal-title"
                className="text-base font-bold text-[#111010] dark:text-[#f7f7f7]"
              >
                Compartilhar Camp Conecta
              </h2>
              <p className="text-xs text-[#6a6764] dark:text-[#a39994]">
                {isLocal ? 'Prévia local disponível neste dispositivo.' : 'O diretório pode ser acessado sem login.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar modal"
              className="camp-chamfer-sm p-1.5 text-[#6a6764] hover:text-[#111010] dark:hover:text-[#f7f7f7] hover:bg-[#f0f1ef] dark:hover:bg-[#221f1e] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="min-h-0 space-y-5 overflow-y-auto p-6">
            {qrDataUrl && (
              <div className="camp-octa-md [--octa-bg:#ffffff] [--octa-border:var(--camp-line-100)] flex flex-col items-center gap-2 p-4">
                <img
                  src={qrDataUrl}
                  alt="QR Code do painel Camp Conecta"
                  referrerPolicy="no-referrer"
                  className="w-44 h-44"
                />
                <span className="text-xs text-[#6a6764]">
                  Escaneie com a câmera para abrir o diretório.
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="public-share-url"
                className="block text-xs font-medium text-[#4d4a48] dark:text-[#cec3be]"
              >
                {isLocal ? 'Endereço local' : 'Endereço público'}
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 camp-octa-sm [--octa-bg:var(--camp-bg-000)] [--octa-border:var(--camp-line-100)]">
                  <input
                    ref={urlInput}
                    id="public-share-url"
                    type="text"
                    readOnly
                    value={publicUrl}
                    className="w-full h-10 px-3 bg-transparent text-xs font-mono text-[#4d4a48] dark:text-[#cec3be] focus:outline-none"
                  />
                </div>
                <UButton variant="solid" size="sm" onClick={handleCopyUrl}>
                  {copiedUrl ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedUrl ? 'Copiado' : 'Copiar'}</span>
                </UButton>
              </div>
            </div>

            {copyError && <p role="status" className="text-xs text-[var(--camp-ink-300)]">O endereço foi selecionado. Use o comando Copiar do navegador.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
