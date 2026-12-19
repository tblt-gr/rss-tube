# Design system

> This document describes the design system **as implemented**. The application itself is the
> reference — there is no external model to reproduce any more.
>
> **`apps/web/src/styles/variables.css` is the single definition of every token.** This file
> _references_ tokens by name and explains how they are used; it deliberately does not restate their
> values, so the two cannot drift apart. Read the values in `variables.css`.
>
> Visual anchor: the screenshots in `.github/assets/screenshots/` (`feed`, `player`, `playlist`,
> `playlists`, `channel`, `history`, `markers`, `statistics`, `settings`, `categories`, `filters`,
> `account`, `login`, `mobile_mode`).

## 1. Structure of the stylesheets

| File                                | Role                                                               |
| ----------------------------------- | ------------------------------------------------------------------ |
| `styles/variables.css`              | All design tokens, their responsive overrides and every palette    |
| `styles/media.css`                  | `@custom-media` breakpoints, resolved at build time                |
| `styles/global.css`                 | Reset, base typography, link/button/list normalisation, scrollbars |
| `styles/responsive-feed-grid.css`   | Shared `.responsiveGrid` used by every video grid                  |
| `styles/grow-hover.css`             | Shared hover-grow effect                                           |
| `styles/forms.css` (module)         | Shared form primitives                                             |
| `styles/button-variants.module.css` | Shared button variant classes                                      |
| `*.module.css`                      | One CSS Module per component, colocated with it                    |

`global.css` imports `variables.css`, `responsive-feed-grid.css` and `grow-hover.css`.
`media.css` is injected globally by `@csstools/postcss-global-data`, so every module can use
`@media (--breakpoint-md)` without importing anything.

## 2. Theming

Appearance has two independent axes: a **mode** (dark or light) and a **palette** (the colour theme),
plus an optional **custom accent** layered on top of the palette.

- Dark is the default mode. The ThemeToggle switches it; `theme-store.ts` writes `data-theme` on
  `<html>` and keeps the choice in `localStorage` (`rsstube_theme`) through `safe-storage.ts`. The
  mode is per device.
- The palette is written as `data-palette` on `<html>`. Ember is the default, and `:root` carries it
  so the page is painted correctly before any attribute is set.
- Palette and custom accent are saved in the user settings, so they follow the user across devices,
  and cached in `localStorage` (`rsstube_appearance`) so they are applied before React mounts —
  there is no flash of the previous theme. How the cache and the server value meet is described in
  [architecture](./architecture.md#5-frontend-shape).

Only colour tokens are themed. Dimensions, typography, spacing, radii and transitions are shared by
every palette and both modes.

### Palettes

`variables.css` defines each palette as two blocks: `[data-palette='<name>']` for the dark mode and
`[data-palette='<name>'][data-theme='light']` for the light mode (Ember uses `:root` and
`[data-theme='light']`). Every block defines the **full** set of colour tokens below, not just the
ones that differ: the blocks also match nested elements, which is what lets a preview thumbnail be
painted in another palette than the page. A shared `:root, [data-palette]` block derives the hover
tints and `--progress-fill` from `--accent` and `--danger`; a palette may override them.

| Palette     | Character                                                                                 |
| ----------- | ----------------------------------------------------------------------------------------- |
| **Ember**   | Default. Accent from the logo tile (RSS orange), neutrals leaning slightly warm           |
| **Tide**    | Teal accent, cool green-grey neutrals                                                     |
| **Ink**     | Indigo accent, cool blue-grey neutrals                                                    |
| **Classic** | The palette RssTube used before its own identity: neutral greys and its red as the accent |

Classic reproduces colours only: it keeps the RssTube logo, and its name and UI never refer to
another product. Its pre-identity values are kept as they were, except where they failed WCAG AA in
the dark mode:

| Token (dark mode) | Original value | Why it was adjusted                                      |
| ----------------- | -------------- | -------------------------------------------------------- |
| `--danger`        | `#f03000`      | 3.6:1 as text on the surfaces                            |
| `--on-danger`     | white          | 4.1:1 on the danger fill, and lower once it is lightened |
| `--on-accent`     | white          | 4.1:1 on the accent fill                                 |

`--accent` is the one deliberate exception: Classic keeps the original red `#f03000` in the dark
mode, because any red light enough to reach 4.5:1 on its surfaces reads as orange. It reaches 3.6:1,
which meets the 3:1 bar for icons, toggles, focus and progress, but not the text bar: links and
accent-coloured text in Classic's dark mode are below AA. `styles/palettes.spec.ts` lists it in
`CONTRAST_EXCEPTIONS`, so any other shortfall still fails the test.

Classic's accent is the original red, so accent and destructive actions share a colour there, as
they did before; its logo tile is the light-mode red.

The progress bar keeps the original red gradient: it is a graphic, held to 3:1, which it meets.

**Adding a palette**: add its name to `THEME_PALETTES` (`packages/shared`), add its two blocks to
`variables.css` with every colour token, and add `themePicker.palette_<name>` to both locale files.
The palette test (`styles/palettes.spec.ts`) then checks it like the others; no migration is needed,
the column is a plain string.

### Custom accent

The user can pick their own accent colour in Settings. `lib/accent-color.ts` derives, from that one
colour and the surfaces of the selected palette (read from the palette's own tokens at runtime):

- `--accent` for each mode, adjusting only its HSL lightness — lighter in dark mode, darker in light
  mode — until it reaches 4.5:1 on every surface from `--bg-primary` to `--bg-elevated`. That also
  covers icons and focus indicators (3:1);
- `--on-accent` for each mode, black or white, whichever contrasts more;
- `--logo-tile`, darkened until the white glyph reaches 3:1.

These are set as inline custom properties on `<html>`, so they win over the palette while preview
thumbnails, which declare their own tokens, keep showing the presets. When a mode needs an adjusted
value, the settings page says so and shows it. Hover tints and the progress bar follow the custom
accent because they derive from `--accent`; Classic's progress bar stays red.

### What follows the theme

| Surface                                                                     | Follows | How                                                                                    |
| --------------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------------------- |
| In-app logo (header, login, setup, previews)                                | Yes     | Inline lockup whose tile is filled with `--logo-tile`                                  |
| Browser tab favicon                                                         | Yes     | SVG `data:` URL built from the master with that tile, where SVG favicons are supported |
| Browser UI colour (`theme-color` meta)                                      | Yes     | Set to the same tile colour                                                            |
| Installed PWA icons, maskable and apple-touch icons, manifest `theme_color` | No      | Fixed at build and captured at install: the Ember mark                                 |
| README logo                                                                 | No      | Static image                                                                           |

### Contrast

- **One brand colour.** `--accent` carries links, focus, toggles, progress bars and accent actions.
  `--danger` is reserved for destructive actions and errors, and never decorates.
- **Contrast.** In every palette and both modes, `--text-primary`, `--text-secondary`, `--accent`
  and `--danger` reach WCAG AA (4.5:1) on every surface from `--bg-primary` to `--bg-elevated`
  (except Classic's dark-mode accent, see Palettes above), `--on-accent` / `--on-danger` reach it on
  their fill, and the white logo glyph reaches 3:1 on `--logo-tile`. `styles/palettes.spec.ts`
  asserts these ratios for every predefined palette. Check any new colour pair against the same bar:
  4.5:1 for text, 3:1 for icons, control boundaries and focus indicators.
- **Fills.** Anything drawn on top of an `--accent` or `--danger` fill uses `--on-accent` or
  `--on-danger`, never a literal white: the accent is light in the dark mode and dark in the light
  one.

### Colour tokens

| Token                                            | Usage                                                                                |
| ------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `--bg-primary`                                   | Page background, header, sidebar, mobile nav                                         |
| `--bg-secondary`                                 | Player surface, elevated cards                                                       |
| `--bg-tertiary`                                  | Search button, empty thumbnails, toasts                                              |
| `--bg-elevated`                                  | Chips, list hover surfaces                                                           |
| `--bg-surface`                                   | Dialogs and context menus (aliases `--bg-tertiary` in dark, `--bg-primary` in light) |
| `--border-color`                                 | Separators, outlined controls                                                        |
| `--border-light`                                 | Search-bar borders                                                                   |
| `--text-primary` / `--text-secondary`            | Primary text / metadata, labels, muted text                                          |
| `--accent`                                       | Links, focus outline, toggles, progress bars, accent actions                         |
| `--on-accent`                                    | Text and icons on an `--accent` fill (checkbox tick, switch thumb)                   |
| `--danger`                                       | Destructive actions, error text, error toasts                                        |
| `--on-danger`                                    | Text on a `--danger` fill                                                            |
| `--hover-color`                                  | Generic hover surface, tinted by the palette                                         |
| `--hover-strong-color`                           | Hover of filled secondary controls (buttons, icon buttons), tinted by the palette    |
| `--hover-primary-color` / `--hover-danger-color` | Hover for accent and destructive controls                                            |
| `--overlay-dark` / `--overlay-button`            | Now-playing overlay / buttons over thumbnails                                        |
| `--scrollbar-color`                              | Scrollbar thumb on hover                                                             |
| `--progress-fill`                                | Progress bars (`components/ui/progress-bar/`); a colour or a gradient                |
| `--logo-tile`                                    | Tile of the in-app logo, the favicon and the `theme-color` meta                      |

`--box-shadow` carries the shared shadow.

## 3. Breakpoints

Defined once in `media.css` and mirrored in TypeScript in `lib/breakpoints.ts` (used by
`use-media-query`). Keep the two in sync — the values are asserted by `breakpoints.spec.ts`.

| Custom media                           | Meaning                                       |
| -------------------------------------- | --------------------------------------------- |
| `--breakpoint-xs` … `--breakpoint-xl`  | `max-width` queries, from smallest to largest |
| `--breakpoint-2xl`, `--breakpoint-3xl` | `min-width` queries for very wide displays    |
| `--pwa-touch`                          | Standalone display mode with a coarse pointer |

**Every `max-width` breakpoint also matches `--pwa-touch`.** Installed as a PWA on a touch device,
the app therefore renders its mobile presentation at any viewport width — this is deliberate, not a
side effect.

Two tokens shift responsively: `--container-margin` and `--font-size-4xl` at `--breakpoint-lg`,
`--player-mini-bottom` at `--breakpoint-md` (it makes room for the mobile nav and the safe-area
inset), and `--player-mini-width` at `--breakpoint-sm`.

## 4. Typography

`--font-family` is Roboto Variable, self-hosted through `@fontsource-variable/roboto`, with `Roboto`
and `Arial` as fallbacks. Base size is `--font-size-md` with a `1.5` line height, set on `body`.

The scale runs `--font-size-xs` → `--font-size-4xl`. Common usages: video card titles at
`--font-size-lg` / 700, channel and date metadata at `--font-size-md` / `--text-secondary`, dialog
titles at `--font-size-2xl` / 700, mobile nav labels at `--font-size-xs`.

## 5. Spacing, radii, sizes

- **Spacing**: `--spacing-xs` → `--spacing-3xl`. Component padding and gaps use these exclusively —
  no raw pixel values in new code.
- **Radii**: `--border-radius-xs` → `--border-radius-4xl`, plus `--border-radius-round` for circular
  controls. `--border-radius-4xl` is the pill radius used by the search bar.
- **Control sizes**: `--item-size-sm` / `--item-size-md` / `--item-size-lg` size chips, buttons and
  rows. Icons use `--icons-size-xs` → `--icons-size-2xl` (plus `--icons-size-big` for empty states),
  avatars `--avatar-size-xs` → `--avatar-size-giant`.
- **Transitions**: `--transition-fast` for state changes, `--transition-hover` for hover surfaces.
  Animations honour `prefers-reduced-motion`.

## 6. Layout

| Token                 | Role                                  |
| --------------------- | ------------------------------------- |
| `--header-height`     | Fixed top header                      |
| `--sidebar-width`     | Desktop sidebar                       |
| `--mobile-nav-height` | Fixed bottom navigation on mobile/PWA |
| `--container-margin`  | Horizontal page gutters               |

- **Header** (`components/layout/header/`): `position: fixed`, full width, `--header-height`,
  `z-index: 50`. A `.glass` variant adds a blurred translucent background. The search container is
  `45.75%` wide, capped by `--search-container-width`.
- **Sidebar** (`components/layout/sidebar/`): fixed under the header, `--sidebar-width` wide,
  `z-index: 2`, thin scrollbar that only becomes visible on hover.
- **Mobile bottom nav** (`components/layout/mobile-bottom-nav/`): fixed, full width,
  `--mobile-nav-height` plus `env(safe-area-inset-bottom)`, `z-index: 40`. Entries come from
  `MAIN_NAV_PATHS` in `lib/constants.ts`.
- **PageContainer** (`components/layout/page-container/`): the single wrapper for page content. It
  applies the gutters, offsets the fixed header, and adds `--sidebar-width` to the left margin when
  the sidebar is open — dropping that offset at `--breakpoint-lg`. Its `mobileFlushSides` and
  `mobileFlushTop` modifiers let a page go edge-to-edge on mobile.

### Stacking order

Z-indexes in use, low to high: content and thumbnail overlays (`1`–`4`), sidebar (`2`), mobile nav
(`40`), scroll-to-top (`45`), header (`50`), mini player (`51`), sidebar overlay (`55`), context
menu (`61`), dialog overlay (`101`), toasts (`200`), refresh progress bar (`1000`–`1001`).
Anything new must slot into this ladder rather than inventing a higher number.

## 7. Components

### Video grid

`.responsiveGrid` (`styles/responsive-feed-grid.css`) is the only grid definition, shared by the
feed, playlists, channel pages and search results. Column counts are driven by
`--feed-grid-columns-xs` … `--feed-grid-columns-2xl`, computed in `lib/responsive-feed-columns.ts`
from the user's `feedColumns` setting and cached by `lib/feed-columns-cache.ts`. Column gap is
`--spacing-sm`.

### Video card (`features/feed/video-card/`)

Padding `--mosaic-video-card-padding`; thumbnail area with overlay buttons revealed on hover or
focus (`hide`, `watch later`, `add to queue`), each fading in with `--transition-fast`. Title row is
a grid of avatar / text / menu button, title at `--font-size-lg` / 700 with a `--item-size-md`
minimum height, channel line underneath. A hidden video renders at `opacity: 0.45` and returns to
full opacity on hover or focus-within.

### Buttons

`components/ui/button/` — height `--item-size-md`, pill radius `--border-radius-3xl`, gap
`--spacing-sm`, hover transition `--transition-hover`. Two pseudo-elements provide the pressed
overlay and the `press-ring` animation, both disabled under `prefers-reduced-motion`. Variants:
`primary`, `secondary`, `secondary-outline`, `accent`, `danger`, `blurred`.

`components/ui/icon-button/` — the circular counterpart (`--border-radius-round`), same pressed and
ring treatment.

### Icons (`components/ui/icon/`)

Every icon is a [Material Symbols Rounded](https://fonts.google.com/icons) symbol (weight 400,
optical size 24), inlined as path data on the `0 -960 960 960` view box and licensed under
[Apache 2.0](../apps/web/public/licenses/material-symbols.txt). Add an icon by copying
the path from `@material-symbols/svg-400`; never take artwork from another set. Active or toggled
states use the filled variant of the symbol (`-fill`, or `_on-fill` for shuffle and repeat, whose
plain fill is identical to the outline). Playback transport controls are always filled.

### Chips (`components/ui/chip/`)

Height `--item-size-sm`, `--border-radius-md`, `--bg-elevated` background, `--font-size-md` / 500.
Active state inverts to `--text-primary` on `--bg-primary`; muted chips drop to `opacity: 0.5`;
removable chips gain a trailing button that turns `--danger` on hover.

### Search bar (`components/ui/search-bar/`)

Input and button share `--item-size-md`. The input is rounded on the left with
`--border-radius-4xl`, the button mirrors it on the right; both are outlined with `--border-light`,
and the input border turns `--accent` on focus. A clear button is absolutely positioned inside
the field.

### Dialogs (`components/ui/dialog/`)

Native `<dialog>` centred over a `rgba(0,0,0,0.3)` overlay at `z-index: 101`. Surface is
`--bg-surface` with `--box-shadow`, `--border-radius-lg`, `--spacing-xl` padding, width
`--popup-width` capped at `90vw`. Title at `--font-size-2xl` / 700. Actions sit in a bottom row of
equal-width buttons. Focus is trapped by `use-focus-trap.ts` and restored on close; `Escape` closes.

### Context menu (`components/ui/context-menu/`)

`position: fixed`, `--bg-surface`, `--border-radius-lg`, `--box-shadow`, `z-index: 61`, width fits
content. Items are `--item-size-md` tall with `--icons-size-md` icons; destructive items use
`--danger` with `--hover-danger-color` on hover; disabled items drop to `opacity: 0.5`.

### Toasts (`components/ui/toast/`)

Bottom-anchored container at `z-index: 200`. A toast is a grid of message and action, `37px` tall
(`52px` with a title), `width: min(420px, 90vw)`, `--bg-tertiary` background, fading in over 350 ms
and out over 355 ms. An optional thumbnail bleeds to the leading edge. Error toasts use
`--danger` with `--on-danger` text; the action button uses `--accent`.

### Player (`features/player/`)

One component, two states driven by `data-state`.

- **Mini**: fixed, `width: min(--player-mini-width, 100vw - 32px)`, height `--player-mini-height`,
  bottom offset `--player-mini-bottom`, `--border-radius-lg`, `z-index: 51`. Opening the queue
  expands it to `--player-mini-extended-height`, capped at `100vh - --header-height`. It is
  draggable (`use-draggable-corner.ts`) and snaps to a corner. Entry animation `popIn` over
  `--player-pop-in-duration`.
- **Fullscreen**: fixed under the header, video column plus a side column of
  `--player-queue-width` hosting the queue, chapters, markers, suggestions and description panels.

The playback speed has no button (`Shift + >` / `Shift + <`). A change is confirmed by a short-lived
pill centred at the top of the video, in a `status` region (`playback-rate/`).

Related tokens: `--mini-controls-height`, `--queue-thumnail-height`, `--large-thumbnail-width`.

### Playlists (`features/playlists/`)

`--playlist-side-panel-width` sizes the fixed detail panel of `PlaylistView`; the mosaic view uses
the shared `.responsiveGrid`.

### Skeletons (`components/skeleton/`)

Every list or grid that loads has a matching skeleton (feed, sidebar, carousel, channel header,
playlist, playlist mosaic, settings tabs, stats). A new loading surface gets a skeleton rather than
a spinner.

## 8. Scrollbars

`global.css` styles the WebKit scrollbar globally: 6 px, `--bg-secondary` track, `--border-color`
thumb turning `--text-secondary` on hover. `html` keeps `scrollbar-gutter: stable` so page content
does not shift when a scrollbar appears. Scrollable panels use `scrollbar-width: thin` with a
transparent thumb that becomes `--scrollbar-color` on hover.

## 9. Accessibility

The rules in [CONTRIBUTING.md](../CONTRIBUTING.md#accessibility) are binding for every component:
semantic HTML, ARIA on interactive elements and modals, `Escape` to close, focus trapped in open
modals and restored on close, contrast at least 4.5:1, `alt` on every image. Focus-visible outlines
use `--accent`.

## 10. Logo

The mark is the RSS glyph, white, on an orange rounded tile. The name is written `RssTube`.

| File                                         | Role                                                                                     |
| -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `apps/web/brand/logo.svg`                    | **Master.** The mark: tile (`#tile`) and glyph (`#glyph`)                                |
| `apps/web/brand/wordmark.svg`                | `RssTube` in Oswald Bold, tight tracking, converted to outlines, coloured `currentColor` |
| `apps/web/scripts/generate-brand-assets.mjs` | Builds every derivative from the two files above                                         |

`pnpm --filter web brand:assets` regenerates, and overwrites, every derivative: `favicon.svg`,
`favicon.png`, `apple-touch-icon.png`, `pwa-192x192.png`, `pwa-512x512.png` and
`maskable-icon-512x512.png` in `public/`; the in-app lockup `src/components/ui/logo/lockup.svg`; the
README lockups `.github/assets/logo-on-dark.png` and `logo-on-light.png`. Never edit a derivative by
hand: change the master and run the command. The README lockups take the wordmark colour from
`--text-primary` of Ember in each mode in `variables.css`.

The in-app lockup is themeable: `Logo` renders it inline, its tile filled with `--logo-tile` and its
wordmark with `currentColor` (`--text-primary`). The static derivatives keep the master's tile
colour, which is Ember's `--logo-tile`.

Usage:

- Edit the mark only in `logo.svg`. In the app, the tile colour comes from `--logo-tile`, which every
  palette and the custom accent define so that the white glyph reaches 3:1 (§2).
- Keep the mark at 16 px or larger, with clear space of at least a quarter of its size.
- Never outline, rotate or stretch the mark, never recolour its glyph, and never place it on an
  `--accent` fill.
- The maskable icon scales the glyph to 80% so that it survives the platform's crop; the
  apple-touch icon is full bleed because iOS rounds the corners itself.

## 11. Adding to the design system

1. If a value is used more than once, it belongs in `variables.css` as a token — not inlined.
2. Never restate a token's value in this document or in another stylesheet.
3. Reuse a `components/ui/` primitive before writing a new one.
4. New breakpoints go into `media.css` **and** `lib/breakpoints.ts`.
5. New stacking contexts slot into the z-index ladder in §6.
