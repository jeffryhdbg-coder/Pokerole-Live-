import { Crown, Gamepad2 } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export function WelcomeRoleScreen() {
  const setUiRole = useGameStore((s) => s.setUiRole);
  const setRoomDialogOpen = useGameStore((s) => s.setRoomDialogOpen);
  const teamEmpty = useGameStore((s) => s.team.length === 0);

  return (
    <section
      aria-labelledby="welcome-title"
      className="mx-auto max-w-3xl py-4 sm:py-10"
    >
      <div className="text-center">
        <h1
          id="welcome-title"
          className="font-display text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl"
        >
          Benvenuto in Pokérole 3.0 Companion
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Scegli come vuoi giocare. Potrai cambiare ruolo in qualsiasi momento
          dalla barra in alto.
        </p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col rounded-2xl border border-[#283142] bg-[#151922] p-5">
          <Gamepad2 className="h-8 w-8 text-emerald-400" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-slate-100">
            Sono un Giocatore
          </h2>
          <p className="mt-1 flex-1 text-sm text-slate-400">
            Interfaccia semplice in stile videogioco Pokémon: schede di
            riepilogo, menu di battaglia a 4 azioni.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setUiRole('player')}
              className="min-h-11 rounded-lg bg-emerald-500 px-4 text-sm font-bold text-slate-950 hover:bg-emerald-400"
            >
              {teamEmpty ? 'Inizia: aggiungi il primo Pokémon' : 'Inizia come Giocatore'}
            </button>
            <button
              type="button"
              onClick={() => {
                setUiRole('player');
                setRoomDialogOpen(true);
              }}
              className="min-h-11 rounded-lg border border-[#303a4f] px-4 text-sm font-semibold text-slate-200 hover:bg-[#1c222e]"
            >
              Entra in una Stanza Live
            </button>
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-[#283142] bg-[#151922] p-5">
          <Crown className="h-8 w-8 text-amber-400" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-slate-100">
            Sono il Master
          </h2>
          <p className="mt-1 flex-1 text-sm text-slate-400">
            Interfaccia completa e tattica con Pannello Master, generatore di
            incontri e tutti i controlli visibili.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setUiRole('master')}
              className="min-h-11 rounded-lg bg-amber-400 px-4 text-sm font-bold text-slate-950 hover:bg-amber-300"
            >
              Inizia come Master
            </button>
            <button
              type="button"
              onClick={() => {
                setUiRole('master');
                setRoomDialogOpen(true);
              }}
              className="min-h-11 rounded-lg border border-amber-400/50 px-4 text-sm font-semibold text-amber-200 hover:bg-amber-400/10"
            >
              Crea Stanza Live
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
