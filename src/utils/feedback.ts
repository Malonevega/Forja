/**
 * Emite una señal acústica sintética limpia (sin archivos de audio externos)
 * y vibración háptica al concluir el temporizador de descanso.
 */
export function notificarFinDescanso(opciones: {sonido: boolean; vibracion: boolean}): void {
  if (opciones.vibracion && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([140, 80, 180]);
    } catch {
      // Ignorar navegadores sin permiso de vibración
    }
  }

  if (opciones.sonido && typeof window !== 'undefined') {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const ahora = ctx.currentTime;

      const tocarTono = (inicio: number, freq: number, duracion: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, inicio);
        gain.gain.setValueAtTime(0.001, inicio);
        gain.gain.exponentialRampToValueAtTime(0.18, inicio + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, inicio + duracion);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(inicio);
        osc.stop(inicio + duracion + 0.02);
      };

      tocarTono(ahora, 880, 0.14);
      tocarTono(ahora + 0.19, 1174.66, 0.22);

      setTimeout(() => {
        ctx.close().catch(() => {});
      }, 650);
    } catch {
      // Ignorar si el contexto de audio está bloqueado por política del navegador
    }
  }
}

export function formatearSegundos(totalSegundos: number): string {
  const s = Math.max(0, Math.floor(totalSegundos));
  const mins = Math.floor(s / 60);
  const segs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(segs).padStart(2, '0')}`;
}
