import {useLiveQuery} from 'dexie-react-hooks';
import {CalendarDays, Dumbbell, LayoutGrid, Settings, UtensilsCrossed} from 'lucide-react';
import {useEffect, useState} from 'react';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PWAInstallButton} from './components/PWAInstallButton';
import {db, inicializarBaseDeDatos} from './data/db';
import type {PerfilUsuario, SesionEntrenamiento} from './domain/types';
import {ActiveWorkoutView} from './views/ActiveWorkoutView';
import {NutritionView} from './views/NutritionView';
import {OnboardingView} from './views/OnboardingView';
import {RoutinesView} from './views/RoutinesView';
import {SettingsView} from './views/SettingsView';
import {TodayView} from './views/TodayView';

type TabId = 'hoy' | 'entrenar' | 'nutricion' | 'rutinas' | 'ajustes';

const NAV_ITEMS: {id: TabId; label: string; icon: typeof CalendarDays}[] = [
  {id: 'hoy', label: 'Hoy', icon: CalendarDays},
  {id: 'entrenar', label: 'Entrenar', icon: Dumbbell},
  {id: 'nutricion', label: 'Dieta', icon: UtensilsCrossed},
  {id: 'rutinas', label: 'Rutinas', icon: LayoutGrid},
  {id: 'ajustes', label: 'Ajustes', icon: Settings},
];

export default function App() {
  const [dbLista, setDbLista] = useState(false);
  const [errorInit, setErrorInit] = useState<string | null>(null);
  const [tabActiva, setTabActiva] = useState<TabId>('hoy');
  const [editandoPerfil, setEditandoPerfil] = useState(false);

  useEffect(() => {
    inicializarBaseDeDatos()
      .then(() => setDbLista(true))
      .catch(() => setErrorInit('No se pudo inicializar la base de datos local en el navegador.'));
  }, []);

  const perfil = useLiveQuery<PerfilUsuario | undefined>(
    () => (dbLista ? db.perfil.get('principal') : Promise.resolve(undefined)),
    [dbLista],
  );
  const sesionEnCurso = useLiveQuery<SesionEntrenamiento | undefined>(
    () =>
      dbLista
        ? db.sesiones.where('estado').equals('en_curso').first()
        : Promise.resolve(undefined),
    [dbLista],
  );

  if (errorInit) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A0B0E] p-6 text-center">
        <div className="max-w-sm rounded-2xl border border-[#262A36] bg-[#13151B] p-6">
          <h1 className="font-display text-2xl font-bold text-[#F4F5F7]">Error de almacenamiento</h1>
          <p className="mt-2 text-sm text-[#9CA3AF]">{errorInit}</p>
        </div>
      </div>
    );
  }

  if (!dbLista) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A0B0E]">
        <p className="font-display text-2xl font-bold tracking-wider text-amber-400">FORJA</p>
      </div>
    );
  }

  return (
    <AppShell
      dbLista={dbLista}
      perfil={perfil}
      sesionEnCurso={sesionEnCurso}
      tabActiva={tabActiva}
      setTabActiva={setTabActiva}
      editandoPerfil={editandoPerfil}
      setEditandoPerfil={setEditandoPerfil}
    />
  );
}

interface AppShellProps {
  dbLista: boolean;
  perfil?: PerfilUsuario;
  sesionEnCurso?: SesionEntrenamiento;
  tabActiva: TabId;
  setTabActiva: (tab: TabId) => void;
  editandoPerfil: boolean;
  setEditandoPerfil: (v: boolean) => void;
}

function AppShell({
  dbLista,
  perfil,
  sesionEnCurso,
  tabActiva,
  setTabActiva,
  editandoPerfil,
  setEditandoPerfil,
}: AppShellProps) {
  const [perfilCargado, setPerfilCargado] = useState(false);

  useEffect(() => {
    if (!dbLista) return;
    db.perfil.count().then(() => setPerfilCargado(true));
  }, [dbLista]);

  if (!perfilCargado) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A0B0E]">
        <p className="font-display text-2xl font-bold tracking-wider text-amber-400">FORJA</p>
      </div>
    );
  }

  if (!perfil || editandoPerfil) {
    return (
      <>
        <OfflineIndicator />
        <OnboardingView
          perfilExistente={perfil}
          onCompletado={() => {
            setEditandoPerfil(false);
            setTabActiva('hoy');
          }}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0B0E] text-[#F4F5F7]">
      <OfflineIndicator />

      {/* Barra lateral fija en escritorio (>= lg) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col justify-between border-r border-[#262A36] bg-[#13151B] px-4 py-6 lg:flex">
        <div>
          <div className="px-3">
            <span className="font-display text-3xl font-bold tracking-wider text-[#F4F5F7]">
              FORJA
            </span>
          </div>

          <nav className="mt-8 space-y-1.5" aria-label="Navegación principal">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const activo = tabActiva === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTabActiva(item.id)}
                  className={`flex min-h-[46px] w-full items-center justify-between rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                    activo
                      ? 'bg-amber-500 text-[#0A0B0E]'
                      : 'text-[#9CA3AF] hover:bg-[#1B1E27] hover:text-[#F4F5F7]'
                  }`}
                >
                  <span className="flex items-center gap-3 whitespace-nowrap">
                    <Icon className="h-5 w-5 shrink-0" />
                    {item.label}
                  </span>
                  {item.id === 'entrenar' && sesionEnCurso && (
                    <span
                      className={`text-[11px] font-bold ${
                        activo ? 'text-[#0A0B0E]' : 'text-amber-400'
                      }`}
                    >
                      En curso
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-[#262A36] pt-4">
          <PWAInstallButton variant="compact" />
          <p className="px-1 text-xs text-[#6B7280]">
            {perfil.pesoActualKg} kg · {perfil.cinturaCm} cm cintura
          </p>
        </div>
      </aside>

      {/* Cabecera compacta móvil (< lg) */}
      <header className="sticky top-0 z-30 flex h-13 items-center justify-between border-b border-[#262A36] bg-[#0A0B0E]/90 px-4 backdrop-blur-md lg:hidden">
        <span className="font-display text-2xl font-bold tracking-wider whitespace-nowrap text-[#F4F5F7]">
          FORJA
        </span>
        <PWAInstallButton variant="compact" />
      </header>

      {/* Contenido principal */}
      <main className="mx-auto max-w-6xl px-4 pt-5 pb-24 sm:px-6 lg:py-8 lg:pr-8 lg:pl-68">
        {tabActiva === 'hoy' && (
          <TodayView
            perfil={perfil}
            sesionEnCurso={sesionEnCurso}
            onIrAEntrenar={() => setTabActiva('entrenar')}
            onIrARutinas={() => setTabActiva('rutinas')}
            onIrANutricion={() => setTabActiva('nutricion')}
          />
        )}
        {tabActiva === 'entrenar' && (
          <ActiveWorkoutView
            perfil={perfil}
            sesionEnCurso={sesionEnCurso}
            onVolverAHoy={() => setTabActiva('hoy')}
          />
        )}
        {tabActiva === 'nutricion' && <NutritionView perfil={perfil} />}
        {tabActiva === 'rutinas' && <RoutinesView />}
        {tabActiva === 'ajustes' && (
          <SettingsView perfil={perfil} onEditarPerfil={() => setEditandoPerfil(true)} />
        )}
      </main>

      {/* Barra de navegación inferior móvil (Zona natural del pulgar) */}
      <nav
        aria-label="Navegación móvil"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#262A36] bg-[#13151B]/95 backdrop-blur-md lg:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center pb-safe">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const activo = tabActiva === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTabActiva(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
                  activo ? 'text-amber-400' : 'text-[#9CA3AF]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                  {item.id === 'entrenar' && sesionEnCurso ? ' ·' : ''}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
