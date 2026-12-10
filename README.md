# Pokérole Live (`Pokerole-Live-`)

Web app statica per gestire e automatizzare sessioni del gioco di ruolo **Pokérole 3.0** (basata sul *Corebook ITA v3.0*), sia in modalità locale/offline che in multiplayer in tempo reale[span_1](start_span)[span_1](end_span).

🔗 **App Live:** https://jeffryhdbg-coder.github.io/Pokerole-Live-/[span_2](start_span)[span_2](end_span)

---

## Funzionalità principali

### 1. Dataset ufficiale Pokérole 3.0
- **1.239 Pokémon** (incluse Mega, Gigamax e forme regionali) con PS Base, limiti statistiche, Abilità e learnset per Rango[span_3](start_span)[span_3](end_span).
- **852 Mosse** (Fisiche, Speciali, Supporto) con potenza, precisione, tag e Dadi Opportunità[span_4](start_span)[span_4](end_span).
- **314 Abilità**, **25 Nature ufficiali italiane**, **tabella completa dei 18 Tipi** e tutti gli **8 Ranghi** (*Iniziale → Campione*)[span_5](start_span)[span_5](end_span).

### 2. Squadra, Box/PC & Progressione
- Gestione della squadra (fino a 6 Pokémon) con sprite ufficiali e riserve nel **Box / PC**[span_6](start_span)[span_6](end_span).
- Doppia interfaccia selezionabile in qualsiasi momento:
  - **Giocatore:** scheda riepilogativa pulita (*Statistiche* e *Mosse*) con modalità *Modifica / Level Up* dedicata[span_7](start_span)[span_7](end_span).
  - **Master:** vista tattica completa sempre accessibile[span_8](start_span)[span_8](end_span).
- **Level Up di Rango in 1 clic**, **Evoluzione** interattiva, **Superare i Limiti** e **Riallenamento**[span_9](start_span)[span_9](end_span).

### 3. Scheda Allenatore, Zaino & Pokémarket
- Scheda Allenatore completa: Attributi Fisici e Sociali, 16 Abilità ufficiali + Extra, PS/PV/stati con riposo, Medaglie, Traguardi e prove/tiri fuori combattimento[span_10](start_span)[span_10](end_span).
- **Zaino & Pokémarket:** catalogo oggetti (`items.json`), acquisto e vendita al 50%, cure/stati/revitalizzanti e **Strumenti Tenuti** attivi in lotta[span_11](start_span)[span_11](end_span).

### 4. Arena di Combattimento & Cattura
- **Arena Giocatore** a 3 fasce ispirata ai videogiochi Pokémon (*Campo*, *Box di Dialogo RPG*, menu *LOTTA / CATTURA / SQUADRA / AZIONI*) e **Arena Master** completa[span_12](start_span)[span_12](end_span).
- Calcolo automatico di **Precisione**, **Schivata / Contrasto**, **Danno** (STAB, Efficacia Tipo, Critici, regola dei 0 successi), **Iniziativa**, **Dadi Opportunità** e **Penalità da Dolore** con spesa PV[span_13](start_span)[span_13](end_span).
- Gestione di stati alterati, modificatori non cumulabili, meteo completo, campi, barriere, trappole d'ingresso, multi-colpo, mosse a 2 turni/ricarica, trasformazioni in lotta e Manovre Neutrali[span_14](start_span)[span_14](end_span).
- **Cattura** collegata allo Zaino e al tiro di Lancio con tutte le Poké Ball e condizioni ambientali[span_15](start_span)[span_15](end_span).

### 5. Pannello Master & Stanze Live
- Generatore di Pokémon selvatici e gestione **Allenatori PNG / Capipalestra**[span_16](start_span)[span_16](end_span).
- **Tracker Iniziativa** multi-combattente, controllo visibilità dei dettagli nemici ai giocatori e assegnazione live di PA, Pokédollari, oggetti e cure[span_17](start_span)[span_17](end_span).
- **Stanze Live** su **Firebase Firestore** con codice stanza (es. `PIKA-4821`) per sincronizzare in tempo reale Arena, squadre, selvatici e log tra Master e giocatori[span_18](start_span)[span_18](end_span).
- Salvataggio automatico su `localStorage` ed **Esporta / Importa JSON** per backup e condivisione[span_19](start_span)[span_19](end_span).

---

## Stack Tecnico

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide React[span_20](start_span)[span_20](end_span)
- **Stato & Persistenza:** Zustand (`localStorage`) + Firebase Firestore (Stanze Live)[span_21](start_span)[span_21](end_span)
- **Testing & Deploy:** Vitest, Oxlint, GitHub Actions → GitHub Pages[span_22](start_span)[span_22](end_span)

## Sviluppo Locale

```bash
# Installa le dipendenze
npm install

# Avvia il server di sviluppo
npm run dev

# Esegui i test automatici
npm test

# Verifica tipi, lint e build di produzione
npx tsc -b && npm run lint && npm run build






# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
