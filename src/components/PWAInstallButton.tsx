import {Download, Share, Smartphone, X} from 'lucide-react';
import {useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'panel';
}

export function PWAInstallButton({variant = 'compact'}: PWAInstallButtonProps) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'panel') {
      return (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#262A36] bg-[#13151B] p-4">
          <div>
            <p className="text-sm font-semibold text-[#F4F5F7]">App instalada en este dispositivo</p>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Modo independiente activo. Todos tus entrenamientos y rutinas funcionan sin internet.
            </p>
          </div>
          <Smartphone className="h-5 w-5 shrink-0 text-amber-400" />
        </div>
      );
    }
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const buttonLabel = isInstallable
    ? 'Instalar app'
    : isIOS
      ? 'Instalar en iOS'
      : 'Cómo instalar';

  return (
    <>
      {variant === 'panel' ? (
        <div className="flex flex-col gap-3 rounded-xl border border-[#262A36] bg-[#13151B] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#F4F5F7]">Instalar FORJA en tu teléfono</p>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Agrégala a tu pantalla de inicio para abrirla a pantalla completa y registrar series sin conexión en el gimnasio.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAction}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-[#0A0B0E] transition-colors hover:bg-amber-400 active:scale-[0.98]"
          >
            {isIOS && !isInstallable ? <Share className="h-4 w-4" /> : <Download className="h-4 w-4" />}
            {buttonLabel}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleAction}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#262A36] bg-[#1B1E27] px-3 py-1.5 text-xs font-semibold text-[#F4F5F7] transition-colors hover:border-amber-500/50 hover:text-amber-400"
        >
          <Download className="h-3.5 w-3.5 text-amber-400" />
          {buttonLabel}
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#262A36] bg-[#13151B] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-xl font-bold tracking-wide text-[#F4F5F7]">
                {isIOS ? 'Instalar en iPhone / iPad' : 'Instalar en Android o Escritorio'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#1B1E27] hover:text-[#F4F5F7]"
                aria-label="Cerrar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-3 space-y-2.5 text-sm text-[#D1D5DB]">
                <li>1. Abre esta página en Safari.</li>
                <li>
                  2. Toca el botón <strong className="text-[#F4F5F7]">Compartir</strong> en la barra inferior.
                </li>
                <li>
                  3. Selecciona <strong className="text-[#F4F5F7]">Agregar a inicio</strong> y confirma.
                </li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2.5 text-sm text-[#D1D5DB]">
                <li>1. Abre el menú del navegador (tres puntos en Chrome/Edge).</li>
                <li>
                  2. Toca <strong className="text-[#F4F5F7]">Instalar aplicación</strong> o{' '}
                  <strong className="text-[#F4F5F7]">Agregar a pantalla principal</strong>.
                </li>
                <li>3. Ábrela desde tu inicio; funcionará 100 % sin conexión.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-[#0A0B0E] transition-colors hover:bg-amber-400"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
