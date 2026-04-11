# Settings Page — Design Spec

Date: 2026-04-11

## Goal

Refactor the settings modal (`SettingsDialog`) into a dedicated page at `/settings`, replacing the central content area while keeping the header and sidebar. Each tab becomes a sub-route.

## Routes

| URL | Content |
|-----|---------|
| `/settings` | Redirect to `/settings/channels` |
| `/settings/channels` | Channel management (subscribe, mute, edit, delete) |
| `/settings/categories` | Category management |
| `/settings/config` | App configuration (refresh interval, feed period, etc.) |

## Architecture

### React Router v6 nested routes

`App.tsx` uses nested `<Route>` with a `<SettingsPage>` parent that renders `<Outlet>`. The three tabs are child routes.

```
<Route path="/settings" element={<SettingsPage sidebarOpen={sidebarOpen} />}>
  <Route index element={<Navigate to="channels" replace />} />
  <Route path="channels" element={<ChannelsTab />} />
  <Route path="categories" element={<CategoriesTab />} />
  <Route path="config" element={<ConfigTab />} />
</Route>
```

### SettingsPage component

New file: `apps/web/src/features/settings/SettingsPage.tsx`

- Receives `sidebarOpen: boolean` prop (same pattern as `Feed` and `PlaylistView`)
- Renders a tab bar with three `<NavLink>` components (React Router, active class via `isActive`)
- Renders `<Outlet>` below the tab bar for the active tab content
- CSS: `apps/web/src/features/settings/SettingsPage.module.css`

The tab bar replaces the `<div role="tablist">` / `<button role="tab">` pattern from the old modal. Since navigation is now via URL, tabs use `<NavLink>` instead of state.

### Header

The settings button (`header.tsx`) currently calls `onSettingsOpen()`. Replace with `useNavigate()` navigating to `/settings/channels`. The `onSettingsOpen` prop and `showSettings` state in `App.tsx` are removed.

### App.tsx cleanup

- Remove `showSettings` state
- Remove `onSettingsOpen` prop drilling to Header
- Remove `<SettingsDialog>` from the JSX
- Add the nested `/settings` route

### Deleted files

- `apps/web/src/features/settings/SettingsDialog.tsx`
- `apps/web/src/features/settings/SettingsDialog.module.css`

### Kept files (unchanged)

- `apps/web/src/features/settings/ChannelsTab.tsx`
- `apps/web/src/features/settings/CategoriesTab.tsx`
- `apps/web/src/features/settings/ConfigTab.tsx`
- All nested dialog components (`EditChannelDialog`, `DeleteChannelDialog`, etc.)

## Navigation

- Navigating to `/settings/*` highlights the correct item in the sidebar (if the sidebar has a settings entry) or nothing (settings is currently accessed via header button only).
- The browser back button returns to the previous page.
- No explicit "back" button needed in the settings page — the sidebar/header provide navigation.

## i18n

Add tab label keys under a `settingsPage` namespace in `fr.json`:
- `settingsPage.tabChannels`
- `settingsPage.tabCategories`
- `settingsPage.tabConfig`

The existing tab label keys inside `SettingsDialog` (if any) can be reused or renamed accordingly.

## Accessibility

- Tab bar uses `<nav>` with `aria-label`
- `<NavLink>` elements are `<a>` tags — natively keyboard navigable
- No focus trap needed (it's a page, not a modal)
- Remove all modal-specific ARIA attributes (`role="dialog"`, `aria-modal`, etc.)

## No backend changes

This is a pure frontend refactor.
