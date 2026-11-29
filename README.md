# Digital DND Table v2.3.0

A personal D&D companion app: BG3-styled character sheet, action HUD,
spellbook, inventory, journal, and combat tools. React 18 + Vite frontend
with a small local Express + SQLite API server for persistence. Built for
a laptop-sized window (1280×720 and up).

Heavy inspiration is taken from Baldur's Gate 3 in terms of UI design
and functionality. Many of the icons are sourced from the BG3 wiki.

## Features

- [x] **Character sidebar** — name, class, level, armour class, ability
      scores, conditions, resistances and features, each with a hover
      popup. Everything on it is derived from one saved character sheet.
      The condition picker has the Player's Handbook conditions and
      exhaustion (levels 1–6) as well as spells and effects; they change
      attack rolls, saving throws, ability checks, speed and whether you
      can act.
- [x] **Level Up and Edit Sheet** (sidebar buttons) — Level Up picks a
      class (or a multiclass), rolls or averages hit points, and asks
      for what the level grants: an Ability Score Improvement or a feat
      from the Player's Handbook list, a fighting style, or Metamagic
      options. A feat's +1, Resilient's saving throw and Tough's hit
      points are applied for you. It previews new features and moves
      hit points, spell slots and class resources to match; the last
      level can be undone. Edit Sheet edits classes, scores, saves,
      skills, armour class, fighting styles, Metamagic and the rest.
- [x] **Overview HUD** (`/overview`) — health panel, skills, spellcasting
      numbers, a scene panel, and the draggable Actions panel with
      resource pips (action / bonus / reaction, Channel Oath, Lay on
      Hands, sorcery points, spell slots…). Clicking a tile rolls it in
      the app _and_ copies the Avrae command: click for the attack,
      Shift-click for damage, Alt+Shift (or a natural 20) for a critical.
      Buff spells apply as conditions and feed into rolls; an
      advantage switch and a roll log sit in the panel header. Taking
      damage while concentrating prompts the Constitution save. The
      Metamagic rail shows the options chosen on the sheet; clicking one
      spends its sorcery points. A short rest spends Hit Dice to heal; a
      long rest gives half of them back and removes a level of
      exhaustion. Archery and Dueling add to the rolls they cover.
- [x] **Spellbook** — full spell list with hover popups and prepared
      spells per class.
- [x] **Inventory** (`/inventory`) — paper-doll equipment slots, a bag
      with category filter and search, and item counts. Equip by drag,
      double-click or the detail bar; add items of your own. The melee
      and ranged readouts, armour class and carried weight follow what
      is equipped and carried.
- [x] **Background** (`/background`) — identity, personality and an
      editable backstory, plus a moodboard: drop in images (downscaled
      client-side), place stickers, and save/restore named snapshots.
- [x] **Companions** (`/companions`) — stat cards with hit-point
      tracking, once-a-rest traits that recharge on a long rest, attacks
      that roll on click, and an empty slot you can fill in.
- [x] **Calculator** (`/calculator`) — an attack calculator (to-hit, hit
      and crit chance against a target AC, average and expected damage,
      Great Weapon Master advice, Divine Smite), a free-form dice roller
      that understands `2d20kh1`, `2d6ro<3` and tokens such as `{STR}`,
      and the shared roll log. Every roll can also be copied as an Avrae
      `!roll` command.
- [x] **Journal** (`/journal`) — markdown notes with YAML frontmatter,
      full-text search, tag filters, debounced auto-save (Ctrl+S saves
      now), and an Edit ↔ Preview toggle. Notes persist as `.md` files
      under `notes/`.
- [x] **Asset Manager** (`/assets`) — bulk-upload icons by category and
      edit ability metadata. Writes to `src/assets/actions/*` and
      `src/data/actions-manifest.json`; the Actions panel reads this
      manifest and resolves icons automatically.
- [x] **Characters and backup** (☰ beside the character's name) — create,
      switch and delete characters, export everything to one JSON file,
      and restore from one. Each character has their own sheet, hit
      points, resources, inventory, companions and boards. The ability
      list and the journal are shared between characters.

Old `/v2/...` links redirect to the same page without the prefix. The
pre-v2 "legacy" UI has been removed; the last commit that has it is
tagged `legacy-ui-final`. An earlier, unfinished level-up wizard is kept
at the tag `level-up-wizard-wip`; its spell lists are not used here yet.

## Installation

Requires Node 20.12 or newer (`better-sqlite3` ships prebuilt binaries
for current Node releases).

```bash
git clone https://github.com/Mystichunterz/Digital_DND_Table.git
cd Digital_DND_Table
npm install
```

Optionally copy `.env.example` to `.env`:

| Variable    | Default     | Purpose                                                                  |
| ----------- | ----------- | ------------------------------------------------------------------------ |
| `API_PORT`  | `5180`      | Port of the local API. The Vite dev proxy reads the same file.           |
| `API_HOST`  | `127.0.0.1` | Interface the API listens on. `0.0.0.0` exposes it to the local network. |
| `DATA_DIR`  | `./data`    | Where the SQLite database lives.                                         |
| `NOTES_DIR` | `./notes`   | Where journal notes live.                                                |

The API has no authentication and writes files into the project, which is
why it only answers on this machine unless you set `API_HOST`.

## Running

```bash
npm run dev
```

Boots both the Vite dev server (port 5173) and the local API server
(port 5180) via `concurrently`. Open `http://localhost:5173`.

Other scripts:

| Script                                              | Purpose                                                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                       | Frontend + API together (the usual one).                                                                      |
| `npm run dev:web`                                   | Vite only. Without the API the app runs on defaults and saves nothing (it says so in the corner).             |
| `npm run dev:api`                                   | API only — `node server/index.mjs`.                                                                           |
| `npm run build`                                     | Production build to `dist/`.                                                                                  |
| `npm run preview`                                   | Serve the production build locally.                                                                           |
| `npm run lint`                                      | ESLint over the whole repo.                                                                                   |
| `npm run format`                                    | Prettier over `src/`, `server/` and `scripts/` (`format:check` to verify only).                               |
| `npm test`                                          | Vitest, single run — frontend and server (`npm run test:watch` to watch).                                     |
| `npm run check:layout`                              | With the app running: opens every tab at four laptop window sizes and fails if anything is clipped or errors. |
| `npm run backup`                                    | Writes every character, snapshot and note to `backups/backup-<timestamp>.json`. No server needed.             |
| `npm run backup:moodboard -- [characterId] [label]` | Snapshot the current moodboard into SQLite (`characterId` defaults to `default`).                             |

`check:layout` drives the Microsoft Edge or Google Chrome already
installed (via `playwright-core`), so it downloads nothing. Pass
`-- --screenshots <dir>` to keep a screenshot of each view.

## Your data

Everything you enter lives in two gitignored folders: `data/state.db`
(one JSON document per character, plus moodboard snapshots) and `notes/`
(one `.md` file per journal note). Back them up with the ☰ menu's
**Export everything…** or `npm run backup`; restore from the same menu.
Restoring replaces the characters and notes that are in the file and
leaves anything else alone.

## Architecture at a glance

```
src/
  main.jsx          entry: global CSS + <App />
  app/              App, Router, AppLayout shell, TabBar, CharacterStateGate,
                    PersistenceIndicator
  features/         one folder per tab or tool: page, panels, hooks, tests,
                    <feature>.scss + styles/ partials
    overview/       HUD panels; actions/ (action grid, rolls, costs),
                    spellbook/, resource-pips/
    character-sidebar/  character-sheet/ (Level Up, Edit Sheet)
    character-menu/ (characters + backup)
    inventory/  background/ (moodboard/)  companions/  calculator/
    journal/  asset-manager/
  components/       popups/ (BG3-style hover popups), dialog/ (modal),
                    AnchoredCard (drop-down that panels can't clip)
  state/            the character store and everything built on it:
                    characterStore, slices, CharacterStatsContext,
                    ConditionsContext, useHealth, inventory, companions,
                    combat (settings + roll log)
  api/              HTTP clients for the local API
  data/             game catalogs: actions + manifest, conditions
    character/      the built-in character: sheet, features, skills,
                    inventory, companions, background, spellbook tabs
  lib/              rules/ (5e maths: classes, level-up, feats, fighting
                    styles, Metamagic, derived stats),
                    dice (parser, roller, exact odds), combat (attack
                    maths), avrae, formulas, images
  styles/           design tokens, global CSS, shared panel styles
  assets/           images (action icons resolve by path via the manifest)
  test/             setup + test-utils (renderWithProviders, stubFetch)
server/
  index.mjs         entrypoint: reads the environment, listens
  app.mjs           createApp() — the API over explicit paths (used by tests)
  state.mjs  journal.mjs  asset-manager.mjs  backup.mjs
  config.mjs  errors.mjs  utils.mjs  *.test.mjs
scripts/            CLI tools (backup, moodboard snapshot, layout check)
notes/              journal entries, one .md per note (gitignored)
data/               local SQLite database (gitignored)
references/         character sheet, original art, other reference material
```

The Vite dev server proxies `/api/*` to the API server.

### How saved state works

Each character is one JSON document; its top-level keys are **slices**
(`sheet`, `health`, `resources`, `inventory`, …). The document is loaded
once per page into `src/state/characterStore.js`, and every component
reads its slice from there, so two panels showing the same number cannot
disagree.

```js
// Define a slice once, next to the code that owns it…
export const notesSlice = defineSlice({
  key: "tableNotes",
  sanitize: (raw) => (typeof raw === "string" ? raw : ""), // also the default
});

// …and use it like state. Changes are saved as a debounced PATCH.
const [notes, setNotes] = useSlice(notesSlice);
```

The character's numbers all come from the `sheet` slice through
`deriveCharacter` (`src/lib/rules/sheet.js`) — modifiers, saves, skills,
spell DC, the calculator tokens. Don't hard-code a stat in a component;
read it from `useCharacterStats()`.

Switching character stores the new id and reloads the page, so nothing
has to juggle two characters in memory.

### API

| Route                                             | Purpose                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `GET/PUT/PATCH/DELETE /api/state/:id`             | A character's document. `GET` is `{}` when nothing saved; `PATCH` shallow-merges top-level keys. |
| `GET /api/characters`                             | Saved characters: `id`, `name`, `updatedAt`.                                                     |
| `…/api/state/:id/moodboard/snapshots[/:snapshot]` | Moodboard snapshots: create, list, read, delete.                                                 |
| `…/api/journal/notes[/:id]`                       | Journal CRUD.                                                                                    |
| `…/api/asset-manager/*`                           | Ability manifest and icon uploads.                                                               |
| `GET /api/backup`, `POST /api/backup/restore`     | Export and restore everything.                                                                   |

Errors are JSON `{ message }`; anything unexpected is a 500, bad input a 400.

### Conventions

- Import across top-level folders with the `@/` alias
  (`@/state/...`, `@/api/...`); use relative paths inside a feature.
- A new tab is a `src/features/<name>/` folder with a `<Name>Page.jsx`
  and `<name>.scss`, registered in `src/app/Router.jsx` and
  `src/app/TabBar.jsx`.
- Panels use the `.panel` / `.panel-header` card from
  `src/styles/panels.scss`; add the page's class to the palette selector
  there, or the card renders without its border and background.
- Persist with a slice (above). `useCharacterStateHydration` +
  `usePersistedDebounce` still exist for panels that keep a local copy.
- Size things to their panel, not the window: panels that have to adapt
  are CSS size containers (`container-type`), and their contents use
  container queries and `cq*` units. Run `npm run check:layout` after
  touching layout.
- A new item in the built-in inventory (`src/data/character/inventory.js`)
  gets `since: <n>` and `BUILT_IN_SEED` in `src/state/inventory.js` goes
  up to match, so inventories that are already saved receive it once.
- An ability's cost comes from its manifest entry: a levelled spell
  spends a slot of its tier unless `cost.slot` is `false`;
  `cost.resource` names a class resource to spend instead; `applies`
  names a condition to put on the character.

## Contributing

### Committing

Follow the [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/)
standard with a scoped prefix — e.g. `feat(journal): …`,
`refactor(overview): …`, `chore(character): …`. The git log reads as a
narrative this way.

CI (`.github/workflows/ci.yml`) runs lint, format check, tests and the
build on pushes to `main` and on pull requests.

### Versioning

The project uses [Semantic Versioning](https://semver.org/). Bump the
version in this README and `package.json` when shipping changes.
