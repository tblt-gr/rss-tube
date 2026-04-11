# Settings Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `SettingsDialog` into a routed page at `/settings` with sub-routes `/settings/channels`, `/settings/categories`, `/settings/config`, keeping the header and sidebar visible.

**Architecture:** Nested React Router v6 routes — a `SettingsPage` parent component renders a tab nav (NavLinks) and `<Outlet>`. The three existing tab components become child routes. `SettingsDialog` and its CSS are deleted. The header button navigates to `/settings/channels` instead of opening a modal.

**Tech Stack:** React 19, React Router v6 (`NavLink`, `Outlet`, `Navigate`, `useNavigate`), CSS Modules, react-i18next, TypeScript.

---

## Files

| Action | Path |
|--------|------|
| Modify | `apps/web/src/components/Icon.tsx` |
| Create | `apps/web/src/features/settings/SettingsPage.tsx` |
| Create | `apps/web/src/features/settings/SettingsPage.module.css` |
| Modify | `apps/web/src/locales/fr.json` |
| Modify | `apps/web/src/App.tsx` |
| Modify | `apps/web/src/components/header.tsx` |
| Delete | `apps/web/src/features/settings/SettingsDialog.tsx` |
| Delete | `apps/web/src/features/settings/SettingsDialog.module.css` |

---

### Task 1: Add three tab icons to Icon component

**Files:**
- Modify: `apps/web/src/components/Icon.tsx`

The three new icon names: `'tune'` (Chaînes et filtres), `'category'` (Catégories — viewBox `0 0 27 24`), `'new-releases'` (Configuration).

- [ ] **Step 1: Add `'tune'`, `'category'`, `'new-releases'` to the `IconName` union type**

In `apps/web/src/components/Icon.tsx`, find the `IconName` type and add the three new names:

```ts
export type IconName =
  | 'menu'
  // ... existing names ...
  | 'skip-next'
  | 'tune'
  | 'category'
  | 'new-releases'
```

- [ ] **Step 2: Add the custom viewBox for `'category'`**

In the `VIEW_BOXES` object:

```ts
const VIEW_BOXES: Partial<Record<IconName, string>> = {
  minimize: '5 7 26 22',
  marker: '0 -960 960 960',
  category: '0 0 27 24',
}
```

- [ ] **Step 3: Add the three paths to `PATHS`**

Add at the end of the `PATHS` object (before the closing `}`):

```ts
  tune: 'M15,17h6v1h-6V17z M11,17H3v1h8v2h1v-2v-1v-2h-1V17z M14,8h1V6V5V3h-1v2H3v1h11V8z M18,5v1h3V5H18z M6,14h1v-2v-1V9H6v2H3v1 h3V14z M10,12h11v-1H10V12z',
  category:
    'M5.25 3h-4.5c-0.413 0-0.75 0.338-0.75 0.75v16.5c0 0.413 0.338 0.75 0.75 0.75h4.5c0.412 0 0.75-0.337 0.75-0.75v-16.5c0-0.412-0.338-0.75-0.75-0.75zM4.5 7.5h-3v-1.5h3v1.5z M12.75 3h-4.5c-0.413 0-0.75 0.338-0.75 0.75v16.5c0 0.413 0.337 0.75 0.75 0.75h4.5c0.413 0 0.75-0.337 0.75-0.75v-16.5c0-0.412-0.337-0.75-0.75-0.75zM12 7.5h-3v-1.5h3v1.5z M17.932 4.16l-4.019 2.025c-0.368 0.186-0.518 0.639-0.332 1.007l6.749 13.396c0.186 0.368 0.639 0.518 1.007 0.332l4.019-2.025c0.368-0.186 0.518-0.639 0.332-1.007l-6.749-13.396c-0.186-0.368-0.639-0.518-1.007-0.332z',
  'new-releases':
    'M10,8v8l6-4L10,8L10,8z M6.3,5L5.7,4.2C7.2,3,9,2.2,11,2l0.1,1C9.3,3.2,7.7,3.9,6.3,5z M5,6.3L4.2,5.7C3,7.2,2.2,9,2,11 l1,.1C3.2,9.3,3.9,7.7,5,6.3z M5,17.7c-1.1-1.4-1.8-3.1-2-4.8L2,13c0.2,2,1,3.8,2.2,5.4L5,17.7z M11.1,21c-1.8-0.2-3.4-0.9-4.8-2 l-0.6,.8C7.2,21,9,21.8,11,22L11.1,21z M22,12c0-5.2-3.9-9.4-9-10l-0.1,1c4.6,.5,8.1,4.3,8.1,9s-3.5,8.5-8.1,9l0.1,1 C18.2,21.5,22,17.2,22,12z',
```

- [ ] **Step 4: Verify TypeScript**

```bash
pnpm --filter web exec tsc --noEmit
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/Icon.tsx
git commit -m "feat: add tune, category, new-releases icons"
```

---

### Task 2: Create SettingsPage component and CSS

**Files:**
- Create: `apps/web/src/features/settings/SettingsPage.tsx`
- Create: `apps/web/src/features/settings/SettingsPage.module.css`

- [ ] **Step 1: Create `SettingsPage.module.css`**

```css
.container {
  margin-left: 8%;
  margin-right: 8%;
  padding-top: calc(var(--header-height) + var(--spacing-xl));
}

.containerWithMenu {
  margin-left: calc(8% + var(--sidebar-width));
  margin-right: 8%;
  padding-top: calc(var(--header-height) + var(--spacing-xl));
}

.tabBar {
  display: flex;
  height: 40px;
  border-bottom: 1px solid var(--border-color);
}

.tab {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 24px;
  height: 100%;
  color: var(--text-secondary);
  text-decoration: none;
  font-size: var(--font-size-base);
  border-bottom: 2px solid transparent;
  transition: background var(--transition-hover);
  white-space: nowrap;
}

.tab:hover {
  background: var(--hover-color);
}

.tabActive {
  color: var(--text-primary);
  border-bottom-color: var(--accent-blue);
}

.tabContent {
  padding-top: var(--spacing-lg);
}
```

- [ ] **Step 2: Create `SettingsPage.tsx`**

```tsx
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import styles from './SettingsPage.module.css'

interface SettingsPageProps {
  sidebarOpen?: boolean
}

export function SettingsPage({ sidebarOpen }: SettingsPageProps) {
  const { t } = useTranslation()

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? `${styles.tab} ${styles.tabActive}` : styles.tab

  return (
    <div className={sidebarOpen ? styles.containerWithMenu : styles.container}>
      <nav className={styles.tabBar} aria-label={t('settingsPage.ariaLabel')}>
        <NavLink to="/settings/channels" className={tabClass}>
          <Icon name="tune" aria-hidden />
          {t('settingsPage.tabChannels')}
        </NavLink>
        <NavLink to="/settings/categories" className={tabClass}>
          <Icon name="category" aria-hidden />
          {t('settingsPage.tabCategories')}
        </NavLink>
        <NavLink to="/settings/config" className={tabClass}>
          <Icon name="new-releases" aria-hidden />
          {t('settingsPage.tabConfig')}
        </NavLink>
      </nav>
      <div className={styles.tabContent}>
        <Outlet />
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Verify TypeScript**

```bash
pnpm --filter web exec tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/features/settings/SettingsPage.tsx apps/web/src/features/settings/SettingsPage.module.css
git commit -m "feat: add SettingsPage component with routed tab nav"
```

---

### Task 3: Add `settingsPage` i18n keys and remove `settingsDialog` keys

**Files:**
- Modify: `apps/web/src/locales/fr.json`

- [ ] **Step 1: Add `settingsPage` namespace and remove `settingsDialog` namespace**

In `apps/web/src/locales/fr.json`, find the `"settingsDialog"` block:

```json
"settingsDialog": {
  "title": "Paramètres",
  "tabChannels": "Chaînes et filtres",
  "tabCategories": "Catégories",
  "tabConfig": "Configuration"
},
```

Replace it with:

```json
"settingsPage": {
  "ariaLabel": "Navigation des paramètres",
  "tabChannels": "Chaînes et filtres",
  "tabCategories": "Catégories",
  "tabConfig": "Configuration"
},
```

- [ ] **Step 2: Verify TypeScript**

```bash
pnpm --filter web exec tsc --noEmit
```

Expected: no errors (SettingsDialog still exists and references `settingsDialog.*`, so TypeScript is fine; those errors will appear only after deletion in Task 6).

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/locales/fr.json
git commit -m "feat: add settingsPage i18n namespace"
```

---

### Task 4: Wire up nested routes in App.tsx

**Files:**
- Modify: `apps/web/src/App.tsx`

- [ ] **Step 1: Update `App.tsx`**

Replace the entire content of `apps/web/src/App.tsx` with:

```tsx
import { useCallback, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Header } from '@/components/header'
import { Sidebar } from '@/components/sidebar'
import { AddChannelDialog } from '@/features/feed/AddChannelDialog'
import { Feed } from '@/features/feed/Feed'
import { CreatePlaylistDialog } from '@/features/playlists/CreatePlaylistDialog'
import { PlaylistView } from '@/features/playlists/PlaylistView'
import { CategoriesTab } from '@/features/settings/CategoriesTab'
import { ChannelsTab } from '@/features/settings/ChannelsTab'
import { ConfigTab } from '@/features/settings/ConfigTab'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { ToastContainer } from '@/components/toast/ToastContainer'
import { Player } from '@/components/player/player'
import '@/styles/global.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60,
      retry: 1,
    },
  },
})

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showAddChannel, setShowAddChannel] = useState(false)
  const [showAddPlaylist, setShowAddPlaylist] = useState(false)

  const toggleSidebar = useCallback(() => setSidebarOpen((prev) => !prev), [])

  const openAddChannel = useCallback(() => setShowAddChannel(true), [])
  const openAddPlaylist = useCallback(() => setShowAddPlaylist(true), [])

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Header onMenuToggle={toggleSidebar} />
        <Sidebar
          isOpen={sidebarOpen}
          onAddChannel={openAddChannel}
          onAddPlaylist={openAddPlaylist}
        />
        <Routes>
          <Route path="/" element={<Feed sidebarOpen={sidebarOpen} />} />
          <Route
            path="/playlists/:id"
            element={<PlaylistView sidebarOpen={sidebarOpen} />}
          />
          <Route path="/settings" element={<SettingsPage sidebarOpen={sidebarOpen} />}>
            <Route index element={<Navigate to="channels" replace />} />
            <Route path="channels" element={<ChannelsTab />} />
            <Route path="categories" element={<CategoriesTab />} />
            <Route path="config" element={<ConfigTab />} />
          </Route>
        </Routes>
        {showAddChannel && <AddChannelDialog onClose={() => setShowAddChannel(false)} />}
        {showAddPlaylist && <CreatePlaylistDialog onClose={() => setShowAddPlaylist(false)} />}
      </BrowserRouter>
      <Player />
      <ToastContainer />
      {import.meta.env.DEV && <ReactQueryDevtools />}
    </QueryClientProvider>
  )
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
pnpm --filter web exec tsc --noEmit
```

Expected: TypeScript error on `Header` — `onSettingsOpen` prop is missing. This is expected; it will be fixed in Task 5.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/App.tsx
git commit -m "feat: add /settings nested routes in App"
```

---

### Task 5: Update Header to navigate instead of opening modal

**Files:**
- Modify: `apps/web/src/components/header.tsx`

- [ ] **Step 1: Remove `onSettingsOpen` prop, add `useNavigate`**

Replace the entire content of `apps/web/src/components/header.tsx` with:

```tsx
import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useRefresh } from '@/hooks/use-refresh'
import { Icon } from './Icon'
import styles from './header.module.css'

interface HeaderProps {
  onMenuToggle: () => void
}

export function Header({ onMenuToggle }: HeaderProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const { trigger, isRefreshing, progress, error, clearError } = useRefresh()
  useEffect(() => {
    if (!error) return
    const timer = setTimeout(clearError, 5000)
    return () => clearTimeout(timer)
  }, [error, clearError])

  const progressPercent =
    progress.total > 0 ? (progress.current / progress.total) * 100 : 0

  const handleSearch = useCallback(
    (e: FormEvent) => {
      e.preventDefault()
      const query = searchQuery.trim()
      if (!query) return
      window.open(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
        '_blank',
        'noopener,noreferrer',
      )
      setSearchQuery('')
    },
    [searchQuery],
  )

  return (
    <>
      <div
        className={`${styles.progressBar}${isRefreshing ? ` ${styles.visible}` : ''}`}
        style={{ width: `${progressPercent}%` }}
      />
      <header className={styles.header}>
        <div className={styles.leftGroup}>
          <button className={styles.iconButton} title="Menu" onClick={onMenuToggle}>
            <Icon name="menu" aria-hidden />
          </button>

          <a
            className={styles.logo}
            href="https://www.youtube.com"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img src="/icons/YouTube-logo.png" alt="YouTube" />
          </a>

          <button
            className={styles.iconButton}
            title={t('header.refreshButton')}
            onClick={trigger}
            disabled={isRefreshing}
          >
            <Icon name="refresh" spinning={isRefreshing} aria-hidden />
          </button>
        </div>

        <form className={styles.searchContainer} role="search" onSubmit={handleSearch}>
          <input
            className={styles.searchInput}
            type="text"
            placeholder={t('header.searchPlaceholder')}
            aria-label={t('header.searchAriaLabel')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button
            className={styles.searchButton}
            type="submit"
            aria-label={t('header.searchSubmitAriaLabel')}
          >
            <Icon name="search" aria-hidden />
          </button>
        </form>

        <div className={styles.rightGroup}>
          <button
            className={styles.iconButton}
            title={t('header.settingsButton')}
            aria-label={t('header.settingsButton')}
            onClick={() => navigate('/settings/channels')}
          >
            <Icon name="settings" aria-hidden />
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className={styles.errorToast}
          onClick={clearError}
          onKeyDown={(e) => e.key === 'Enter' && clearError()}
          tabIndex={0}
        >
          {error}
        </div>
      )}
    </>
  )
}
```

- [ ] **Step 2: Verify TypeScript — expect no errors now**

```bash
pnpm --filter web exec tsc --noEmit
```

Expected: TypeScript error on `settingsDialog.*` keys used inside `SettingsDialog.tsx`. That is fine — `SettingsDialog` will be deleted in the next task.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/header.tsx
git commit -m "feat: navigate to /settings/channels from header button"
```

---

### Task 6: Delete SettingsDialog and verify

**Files:**
- Delete: `apps/web/src/features/settings/SettingsDialog.tsx`
- Delete: `apps/web/src/features/settings/SettingsDialog.module.css`

- [ ] **Step 1: Delete both files**

```bash
rm apps/web/src/features/settings/SettingsDialog.tsx
rm apps/web/src/features/settings/SettingsDialog.module.css
```

- [ ] **Step 2: Verify TypeScript — must be clean**

```bash
pnpm --filter web exec tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Run tests**

```bash
pnpm --filter api test
pnpm --filter web test
```

Expected: all pass.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "refactor: replace SettingsDialog with routed /settings page"
```

- [ ] **Step 5: Push**

```bash
git push
```
