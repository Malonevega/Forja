import {useLiveQuery} from 'dexie-react-hooks';
import {Bell, Edit3, ShieldAlert, Volume2} from 'lucide-react';
import {useState} from 'react';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {db} from '../data/db';
import {RESTRICCIONES_ALIMENTARIAS} from '../domain/mealPlanGenerator';
import {
  calcularPlanNutricionalInicial,
  formatearEtiquetaAjusteCalorico,
  LISTA_OBJETIVOS_PROGRAMA,
  obtenerConfigObjetivo,
} from '../domain/nutritionCalculator';
import type {ObjetivoPrograma, PerfilUsuario} from '../domain/types';
import {notificarFinDescanso} from '../utils/feedback';

interface SettingsViewProps {
  perfil: PerfilUsuario;
  onEditarPerfil: () => void;
}

export function SettingsView({perfil, onEditarPerfil}: SettingsViewProps) {
  const plan = useLiveQuery(() => db.planNutricional.get('plan-actual'), []);
  const [guardadoMsg, setGuardadoMsg] = useState<string | null>(null);

  const configObjetivo = obtenerConfigObjetivo(perfil.objetivo);
  const ajustePct =
    plan?.ajusteCaloricoPorcentaje ??
    perfil.ajusteCaloricoPorcentaje ??
    (configObjetivo.tipoAjuste === 'deficit' ? -perfil.deficitPorcentaje : configObjetivo.ajusteDefaultPct);

  const mostrarConfirmacion = (mensaje: string) => {
    setGuardadoMsg(mensaje);
    window.setTimeout(() => setGuardadoMsg(null), 2200);
  };

  const actualizarCampo = async (cambios: Partial<PerfilUsuario>) => {
    await db.perfil.update(perfil.id, {
      ...cambios,
      actualizadoEn: new Date().toISOString(),
    });
    mostrarConfirmacion('Cambios guardados localmente');
  };

  const handleCambiarObjetivoRapido = async (nuevoObjetivo: ObjetivoPrograma) => {
    const cfg = obtenerConfigObjetivo(nuevoObjetivo);
    const actualizado: PerfilUsuario = {
      ...perfil,
      objetivo: nuevoObjetivo,
      proteinaPorKg: cfg.proteinaDefaultGKg,
      deficitPorcentaje: cfg.tipoAjuste === 'deficit' ? Math.abs(cfg.ajusteDefaultPct) : 0,
      ajusteCaloricoPorcentaje: cfg.ajusteDefaultPct,
      actualizadoEn: new Date().toISOString(),
    };
    const nuevoPlan = calcularPlanNutricionalInicial(actualizado);

    await db.transaction('rw', db.perfil, db.planNutricional, async () => {
      await db.perfil.put(actualizado);
      await db.planNutricional.put(nuevoPlan);
    });

    mostrarConfirmacion(`Objetivo actualizado a ${cfg.titulo}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-[#9CA3AF]">PREFERENCIAS Y SEGURIDAD</p>
          <h1 className="font-display mt-0.5 text-3xl font-bold text-[#F4F5F7] sm:text-4xl">
            Ajustes
          </h1>
        </div>
        {guardadoMsg && <p className="text-xs font-medium text-amber-400">{guardadoMsg}</p>}
      </div>

      {/* Instalación PWA en el dispositivo */}
      <PWAInstallButton variant="panel" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Perfil, Objetivo del Programa y Biometría */}
        <section className="rounded-2xl border border-[#262A36] bg-[#13151B] p-5 lg:col-span-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F4F5F7]">
                Perfil y Biometría
              </h2>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                Unidades: kilogramos (kg) y centímetros (cm) · Español (México)
              </p>
            </div>
            <button
              type="button"
              onClick={onEditarPerfil}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#262A36] bg-[#1B1E27] px-3 text-xs font-semibold text-[#F4F5F7] hover:border-amber-500/50"
            >
              <Edit3 className="h-3.5 w-3.5 text-amber-400" />
              Editar perfil
            </button>
          </div>

          {/* Selector rápido de objetivo del programa */}
          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xs font-medium text-[#9CA3AF]">Objetivo activo del programa</p>
              <span className="font-mono text-xs font-semibold tabular-nums text-amber-400">
                {formatearEtiquetaAjusteCalorico(ajustePct)}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {LISTA_OBJETIVOS_PROGRAMA.map((op) => {
                const activo = perfil.objetivo === op.id;
                return (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => handleCambiarObjetivoRapido(op.id)}
                    className={`min-h-[40px] rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                      activo
                        ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                        : 'border-[#262A36] bg-[#0A0B0E] text-[#9CA3AF] hover:border-[#3B4152] hover:text-[#F4F5F7]'
                    }`}
                  >
                    {op.tituloCorto}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[#0A0B0E] p-3">
              <p className="text-[11px] text-[#9CA3AF]">Peso</p>
              <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#F4F5F7]">
                {perfil.pesoActualKg} kg
              </p>
            </div>
            <div className="rounded-xl bg-[#0A0B0E] p-3">
              <p className="text-[11px] text-[#9CA3AF]">Estatura</p>
              <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#F4F5F7]">
                {perfil.estaturaCm} cm
              </p>
            </div>
            <div className="rounded-xl bg-[#0A0B0E] p-3">
              <p className="text-[11px] text-[#9CA3AF]">Cintura</p>
              <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#F4F5F7]">
                {perfil.cinturaCm} cm
              </p>
            </div>
            <div className="rounded-xl bg-[#0A0B0E] p-3">
              <p className="text-[11px] text-[#9CA3AF]">Entreno</p>
              <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-amber-400">
                {plan?.diaEntreno.calorias ?? '—'} kcal
              </p>
            </div>
          </div>

          {((perfil.restriccionesAlimentarias && perfil.restriccionesAlimentarias.length > 0) ||
            (perfil.restriccionesPersonalizadas &&
              perfil.restriccionesPersonalizadas.length > 0)) && (
            <div className="mt-3 rounded-xl bg-[#0A0B0E] p-3 text-xs text-[#D1D5DB]">
              <span className="font-semibold text-[#9CA3AF]">Restricciones alimentarias:</span>{' '}
              {[
                ...(perfil.restriccionesAlimentarias ?? [])
                  .map((r) => RESTRICCIONES_ALIMENTARIAS[r]?.tituloCorto)
                  .filter(Boolean),
                ...(perfil.restriccionesPersonalizadas ?? []),
              ].join(' · ')}
            </div>
          )}

          {perfil.lesionesOMolestias && (
            <div className="mt-3 rounded-xl bg-[#0A0B0E] p-3 text-xs text-[#D1D5DB]">
              <span className="font-semibold text-[#9CA3AF]">Lesiones / molestias:</span>{' '}
              {perfil.lesionesOMolestias}
            </div>
          )}
        </section>

        {/* Incrementos de progresión doble */}
        <section className="rounded-2xl border border-[#262A36] bg-[#13151B] p-5 lg:col-span-6">
          <h2 className="font-display text-2xl font-bold text-[#F4F5F7]">
            Incrementos de Progresión Doble
          </h2>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Saltos usados tanto en el teclado rápido como en las sugerencias de subida de carga.
          </p>

          <div className="mt-4 grid grid-cols-3 gap-3">
            <label className="block text-xs text-[#9CA3AF]">
              Barra (kg)
              <input
                type="number"
                step="0.25"
                min="0.5"
                max="10"
                value={perfil.incrementoBarraKg}
                onChange={(e) =>
                  actualizarCampo({
                    incrementoBarraKg: Math.max(0.5, parseFloat(e.target.value) || 2.5),
                  })
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 font-mono text-sm tabular-nums text-[#F4F5F7]"
              />
            </label>
            <label className="block text-xs text-[#9CA3AF]">
              Mancuerna (kg)
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="10"
                value={perfil.incrementoMancuernaKg}
                onChange={(e) =>
                  actualizarCampo({
                    incrementoMancuernaKg: Math.max(0.5, parseFloat(e.target.value) || 2),
                  })
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 font-mono text-sm tabular-nums text-[#F4F5F7]"
              />
            </label>
            <label className="block text-xs text-[#9CA3AF]">
              Máquina/Polea
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="10"
                value={perfil.incrementoMaquinaKg}
                onChange={(e) =>
                  actualizarCampo({
                    incrementoMaquinaKg: Math.max(0.5, parseFloat(e.target.value) || 2.5),
                  })
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 font-mono text-sm tabular-nums text-[#F4F5F7]"
              />
            </label>
          </div>
        </section>

        {/* Temporizador y recordatorios */}
        <section className="rounded-2xl border border-[#262A36] bg-[#13151B] p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-[#F4F5F7]">
              Temporizador y Recordatorios
            </h2>
            <Bell className="h-4 w-4 text-[#9CA3AF]" />
          </div>

          <div className="mt-4 space-y-3">
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl bg-[#0A0B0E] px-3.5 py-2">
              <span className="text-sm text-[#F4F5F7]">Sonido al finalizar descanso</span>
              <input
                type="checkbox"
                checked={perfil.sonidoTemporizador}
                onChange={(e) => actualizarCampo({sonidoTemporizador: e.target.checked})}
                className="h-4 w-4 accent-amber-500"
              />
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl bg-[#0A0B0E] px-3.5 py-2">
              <span className="text-sm text-[#F4F5F7]">Vibración al finalizar descanso</span>
              <input
                type="checkbox"
                checked={perfil.vibracionTemporizador}
                onChange={(e) => actualizarCampo({vibracionTemporizador: e.target.checked})}
                className="h-4 w-4 accent-amber-500"
              />
            </label>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="block text-xs text-[#9CA3AF]">
                Hora habitual de entreno
                <input
                  type="time"
                  value={perfil.recordatorioEntrenoHora}
                  onChange={(e) => actualizarCampo({recordatorioEntrenoHora: e.target.value})}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 font-mono text-sm tabular-nums text-[#F4F5F7]"
                />
              </label>
              <label className="block text-xs text-[#9CA3AF]">
                Hora de pesaje matutino
                <input
                  type="time"
                  value={perfil.recordatorioPesoHora}
                  onChange={(e) => actualizarCampo({recordatorioPesoHora: e.target.value})}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#262A36] bg-[#0A0B0E] px-3 font-mono text-sm tabular-nums text-[#F4F5F7]"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={() =>
                notificarFinDescanso({
                  sonido: perfil.sonidoTemporizador,
                  vibracion: perfil.vibracionTemporizador,
                })
              }
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#262A36] bg-[#1B1E27] px-3.5 text-xs font-semibold text-[#F4F5F7] hover:border-amber-500/50"
            >
              <Volume2 className="h-4 w-4 text-amber-400" />
              Probar aviso de descanso
            </button>
          </div>
        </section>

        {/* Estado de Fases e Integración IA */}
        <section className="rounded-2xl border border-[#262A36] bg-[#13151B] p-5 lg:col-span-6">
          <h2 className="font-display text-2xl font-bold text-[#F4F5F7]">
            Entrega por Fases y Privacidad
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
            Toda tu información se almacena de forma local en IndexedDB sin cuentas ni nube. En las
            Fases 4 y 5, la conexión con Claude API se habilitará mediante proxy seguro de servidor
            usando variables de entorno (nunca se guardan claves de API en esta interfaz).
          </p>

          <ul className="mt-4 space-y-2 text-xs">
            <li className="flex items-center justify-between rounded-lg bg-[#0A0B0E] px-3 py-2">
              <span className="font-semibold text-[#F4F5F7]">
                Fase 1 · Base offline, rutinas y registro rápido
              </span>
              <span className="font-semibold text-amber-400">Activa</span>
            </li>
            <li className="flex items-center justify-between rounded-lg bg-[#0A0B0E] px-3 py-2 text-[#9CA3AF]">
              <span>Fase 2 · Gráficas, mediciones y CSV/JSON</span>
              <span>Próxima</span>
            </li>
            <li className="flex items-center justify-between rounded-lg bg-[#0A0B0E] px-3 py-2">
              <span className="font-semibold text-[#F4F5F7]">
                Planes de alimentación por objetivo y diario
              </span>
              <span className="font-semibold text-amber-400">Activa</span>
            </li>
            <li className="flex items-center justify-between rounded-lg bg-[#0A0B0E] px-3 py-2 text-[#9CA3AF]">
              <span>Fase 4 y 5 · Claude API y revisión semanal</span>
              <span>Planificada</span>
            </li>
          </ul>
        </section>
      </div>

      {/* Aviso médico y nutricional obligatorio */}
      <section className="flex items-start gap-3 rounded-2xl border border-[#262A36] bg-[#13151B] p-4">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
        <div className="text-xs leading-relaxed text-[#9CA3AF]">
          <p className="font-semibold text-[#F4F5F7]">Aviso importante de salud</p>
          <p className="mt-1">
            Esta aplicación es una herramienta personal de apoyo para el registro de entrenamiento y
            nutrición, y{' '}
            <strong className="text-[#F4F5F7]">
              no sustituye la opinión, diagnóstico ni seguimiento de un médico o nutriólogo
            </strong>
            . Si experimentas dolor articular persistente, pérdida acelerada de peso o fatiga
            crónica, consulta a un profesional de la salud.
          </p>
        </div>
      </section>
    </div>
  );
}
