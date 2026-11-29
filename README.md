# FORJA — App Personal de Recomposición Corporal (PWA Offline)

Aplicación móvil instalable (Progressive Web App) diseñada en español (México) con unidades en **kg** y **cm**, enfocada en gestionar entrenamiento avanzado de 5 días y nutrición personalizada para recomposición corporal simultánea (ganar masa muscular y perder grasa), funcionando **100 % sin conexión**.

## Estado del Proyecto (Entrega por Fases)

- **Fase 1 (Completada)**:
  - Configuración PWA instalable (Manifiesto standalone, Service Worker offline, iconos PNG/SVG y botón de instalación en app).
  - Base de datos local offline con IndexedDB (`Dexie`), esquema preparado para las 5 fases.
  - Onboarding y perfil con cálculo determinista inicial de TMB (Mifflin-St Jeor), TDEE, déficit ligero (10–15 %) y macros para días de entreno vs. descanso con límites de seguridad.
  - Biblioteca propia original de **45 ejercicios** (músculo principal, secundarios, equipo, compuesto/aislado, rol base/accesorio, notas técnicas y bloqueo `"a evitar"` por molestia articular).
  - Editor completo de división semanal de 5 días (Empuje, Tirón, Pierna A, Torso, Pierna B y Puntos Débiles + Sábado/Domingo descanso) con auditoría en vivo del volumen semanal (10–20 series/músculo).
  - Entrenamiento activo optimizado para registrar cada serie en **< 5 segundos** con teclado numérico grande, incrementos rápidos (`±2.5 kg` barra / `±2 kg` mancuerna), RIR, series de calentamiento/efectivas, sustitución en sesión, notas y temporizador de descanso con sonido y vibración.
  - Pruebas unitarias automatizadas (Vitest) para progresión doble, 1RM (Epley), fatiga/descarga, macros y límites de seguridad.
- **Fase 2 (Siguiente)**: Progresión automática visible con historial, gráficas (1RM, volumen semanal, promedio móvil de peso, cintura), mediciones corporales con fotos locales y exportación/importación CSV y JSON.
- **Fase 3**: Módulo de nutrición, registro de comidas, favoritos, recientes y recetas.
- **Fase 4**: Proxy de servidor seguro hacia Claude API (`claude-sonnet-5-5`) para generar/ajustar rutinas y menús semanales en JSON validado.
- **Fase 5**: Revisión semanal automática auditable, ajustes calóricos/volumen, protocolo de descarga (-40 %) y pulido final.

## Cómo ejecutar en desarrollo

```bash
npm install
npm run dev
```

La aplicación corre en `http://localhost:3000`.

## Pruebas unitarias y verificación

```bash
npm test       # Ejecuta pruebas unitarias de progresión, 1RM, macros y límites de seguridad
npm run lint   # Verificación estricta de TypeScript
npm run build  # Compilación de producción + generación de Service Worker PWA
```

## Configuración segura de Claude API (Fases 4 y 5)

La clave de API **nunca** debe colocarse en el código fuente ni en el frontend. Cuando activemos el proxy de servidor en la Fase 4:

1. Copia `.env.example` a `.env` en el entorno del servidor (o configura el secreto en tu plataforma de despliegue).
2. Define `ANTHROPIC_API_KEY="tu_clave_aqui"` y opcionalmente `CLAUDE_MODEL="claude-sonnet-5-5"`.
3. Todas las llamadas a Claude API pasarán por rutas de servidor `/api/ai/*` con validación estricta de esquemas JSON antes de proponer cualquier cambio en la interfaz.

## Aviso

Esta aplicación es una herramienta personal de apoyo y **no sustituye la opinión de un médico o nutriólogo**.
