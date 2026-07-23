# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Conventional Commits](https://www.conventionalcommits.org/).

## [Unreleased]

### Features

- Generate versioned CHANGELOG from conventional commits
- Model search_vector tsvector column in schema (#473)
- Add loading skeletons for the settings tabs, and refactor channelHeader skeleton (#471)
- Refresh only the active category from the header button (#464)
- Add YouTube-like press feedback on buttons (#458)
- Scope channel strip to category and add desktop channel filter (#449)
- Show refresh button on home and channel pages (#448)
- Add glass effect (#446)
- Improve component navigation (#444)
- Allow cancelling channel and video metadata jobs (#443)
- Filter player suggestions by source via chips (#438)
- Show current channel name during metadata refresh (#435)
- Backfill external video metadata via YouTube API (#434)
- Collapse video description with expand/collapse toggle (#432)
- Add grow hover animation and align feed cards with chips (#431)
- Add /watch route to play a video by youtube id (#429)
- Add mobile navigation redesign (#427)
- Unify breakpoints and force the mobile layout in an installed PWA (#426)
- Allow showing hidden videos back in the feed (#425)
- Back up the database and env file before clearing the stack (#421)
- Make the auth-disabled banner dismissable (#419)
- Make the web app installable as a PWA (#414)
- Bulk refresh all channel metadata (#411)
- Display app version and copyright in settings (#410)
- Revamp channel and global filter management UX (#398)
- Show clickable next timecode on collapsed chapters and markers (#397)
- Preview next video and dominant color on collapsed queue (#394)
- Add logo above card on login and setup pages (#393)
- Add border and fill config to Card and reuse it across pages (#390)
- Add shuffle and repeat controls to playlist queue (#389)
- Add open-in-youtube, subscribe and mute actions to channel row (#385)
- Disable and highlight watch later button when already added (#377)
- Switch to manual sort on move-to-first/last and fix default thumbnail (#372)
- Add docker:build, dev:down scripts and docker-down.sh (#366)
- Make rankings and categories clickable with URL-based category routing (#364)
- Add ChannelAvatarLink and display channel avatar in video cards (#363)
- Make entire video item clickable to play (#362)
- Dual action layouts, add-all-to feature, and PlaylistSidePanel extraction (#346)
- Add sort filter chips to channel page (#341)
- Scrape and display channel banner (#339)
- Add "save to playlist" button and enhance styles and actions (#337)
- Add /logout route (#326)
- Sort markers by creation date + UI tweaks (#322)
- Tint mosaic card stack layers with thumbnail dominant color (#321)
- Use responsive column count for mosaic grid (#318)
- Highlight the active channel in the channel list (#317)
- Redesign data section layout in config tab (#316)
- Use context menu for filter row actions (#315)
- Preselect current category when adding a channel (#313)
- Add 404 not found page for unknown routes (#312)
- Scroll queue to active video on play and fullscreen (#307)
- Widen suggestions panel with larger responsive thumbnails (#306)
- Improve clear button history (#305)
- Sort playlists by last updated by default (#299)
- Add undo action to deletion toasts (#300)
- Show thumbnail and title in video action toasts (#297)
- Make settings tab bar sticky on scroll (#296)
- Display item counts on markers, playlists, categories and channels pages (#295)
- Add TOTP-based two-factor authentication (2FA) (#279)
- Per-step progress bar and incremental toasts during import (#278)
- Show thumbnail and title in hide-video toast with longer undo window (#276)
- Add account settings page for username and password management (#275)
- Add JWT-based authentication with first-run setup and session management (#272)

### Bug Fixes

- Run web nginx as non-root and lock down container filesystems (#472)
- Align loading skeletons with their rendered components (#469)
- Add COOP and CORP headers to nginx responses (#463)
- Redact axios error details in metadata logs (#460)
- Bump fast-uri override to 3.1.4 (#461)
- Update padding and margins for consistent spacing (#456)
- Restrict .env file permissions to 600 (#453)
- Refuse boot with AUTH_ENABLED=false in production (#452)
- Restrict metadata redirects to trusted hosts (#451)
- Pin JWT verification algorithm to HS256 (#450)
- Adjust layout button and fixed sideColumn in playlistView (#447)
- Adjust sideColumn padding in fullscreen mode
- Cap visible toasts at 5 and align top-right on mobile (#442)
- Cap dump collection cardinality to bound import cost (#441)
- Log username fingerprint instead of cleartext on failed login (#439)
- Enable service worker in dev for install prompt (#437)
- Sort channels using locale-aware comparison (#433)
- Prevent clipped third line on clamped video titles (#424)
- Unify empty state styling and default PageContainer to main (#423)
- Disable auth routes when AUTH_ENABLED is false (#418)
- Restore infinite scroll in feed, history and markers (#417)
- Prevent watch-session churn from corrupting stats (#408)
- Update sidebar active item hover styling (#401)
- Scope feed search to videos attached to a channel (#400)
- Sync playlist skeleton with current side panel layout (#396)
- Load full playlist into queue when sorted (#395)
- Make select options readable in dark mode (#392)
- Correct thumbnail z-index in playlist selector dialog (#391)
- Set correct HTML page title for category, login and setup pages (#386)
- Allow digits in hashtag parsing (#384)
- Optimistically remove hidden video from cached video lists (#383)
- Replace video instead of building queue with no active queue (#381)
- Pass full video data when playing from stats page (#380)
- Show distinct toast when adding a video already in queue (#379)
- Keep skeleton visible while stats data is loading on error (#378)
- Use most recently added video for default thumbnail (#374)
- Replace undefined variable with existing (#370)
- Hide channel avatar in VideoCard when showChannelName is false (#365)
- Replace hardcoded playlist slug with LIKES_SLUG constant (#352)
- Close dialogs on Escape/overlay over reduced player (#351)
- Update SVG paths and add optional `fill` prop (#347)
- Improve padding and spacing for dropdown and context menu styles, adjust sort label translation (#345)
- Add mute toggle button and improve skeleton UI (#343)
- Add title attributes for accessibility and improved hover tooltips (#336)
- Replace video hiding with deletion in delete method (#335)
- Remove white-space: nowrap from ChaptersPanel and MarkersPanel styles (#334)
- Use last added video as default thumbnail (#327)
- Patch dependency vulnerabilities from pnpm audit (#310)
- Add pointer cursor on clickable queue item (#308)
- Side-panel overflow glitch (#304)
- Play queue follows current sort order (#302)
- Sort playlist selector dialogs by localized display name (#301)
- Upgrade tsx to 4.22.4 to patch esbuild CVEs (#298)
- Pass TOTP_ENCRYPTION_KEY and TOTP_RESET to api container (#294)
- Harden CSP with base-uri, object-src, frame-ancestors (#287)
- Enforce tokenVersion check on websocket connections (#284)
- Align skeleton grid breakpoints with feed grid columns (#277)

### Performance

- Memoize LIKES playlist id and merge playlist-item lookups (#404)
- Only update existing videos when metadata changed (#403)
- Add index on PlaylistItem.videoId (#402)
- Debounce at source and isolate playlist search re-renders (#368)
- Batch import inserts with createMany (#293)

### Refactor

- Move ProgressBar to progress-bar directory and update imports (#445)
- Rename otpauth identifiers to camelCase and extract totp guard (#436)
- Factor channel select and playlist mappers (#407)
- Extract playback hooks from Player.tsx (#406)
- Extract pure helpers from playlists.service (#405)
- Dedupe playlist cleanup logic between DataService and DataImportService (#388)
- Dedupe resolveLikedVideoIds across services (#387)
- Use Checkbox component in DeleteChannelDialog (#373)
- Drop .js extensions from imports and fix production build (#371)
- Replace relative imports with path aliases (#369)
- Extract reusable ProgressBar component (#367)
- Decompose create method and mutualize RSS video upsert (#361)
- Extract service helpers and consolidate item management (#360)
- Extract use-drag-reorder shared hook from 3 components (#359)
- Extract use-watch-session and use-player-keyboard hooks (#358)
- Extract use-channel-actions-menu hook and fix inline debounce (#357)
- Extract CollapsibleSidebarSection and memoize computed values (#356)
- Consolidate duplicate timecode formatters into format-duration (#355)
- Extract shared downloadBlob utility (#354)
- Extract shared User-Agent constant to lib/http-constants (#353)
- Relocate channel dialogs to features/channel (#349)
- Extract reusable Card component (#348)
- Extract dialog search input into shared SearchInput UI component (#340)
- Update button variants and styles for consistency and clarity (#338)
- Extract shared form styles into forms.module.css (#333)
- Redesign playlist selector dialog items with thumbnail and save icon (#330)
- Restructure UI components and reorganize features (#328)
- Extract Button component for primary/danger/secondary variants (#325)
- Extract DropdownSelect component (#324)
- Extract Chip component to reduce duplication (#323)
- Split importAll monolith into per-entity importers (B1) (#292)
- Tighten CurrentUser type and add @Cookies() decorator (#290)
- Add @CurrentUser() decorator to replace request.user casts (#289)
- Extract scheduleRefresh to dedupe interval setup (#288)
- Register JwtAuthGuard globally with @Public() opt-out (#285)
- Expose totpEnabled via /me instead of /status (#280)

### Documentation

- Update player screenshot
- Update screenshots in documentation (#399)
- Update README screenshots (#309)
- Document TRUST_PROXY reverse-proxy security requirement
- Update README features and config for 2FA, account settings and import (#281)

## [2.3.0] - 2026-06-10

### Features

- Add edit marker functionality (#273)
- Allow multiple category selection (#271)
- Allow a channel to belong to multiple categories (#270)
- Add import options dialog with selective import and merge mode (#269)
- Add search bar in settings/channels header (#268)
- Show loading state in import/export buttons (#267)
- Auto-save settings on change (#266)
- Add optional category selector in add/edit channel dialogs (#264)
- Add delete button for unavailable videos in player (#256)
- Add xl/2xl breakpoints to responsive feed grid columns (#255)
- Add statistics page (#254)
- Add watch history page (#252)
- Filter YouTube Shorts imports (#237)

### Bug Fixes

- Import-all and reset failing to refresh UI, false import error toast (#274)
- Marker page play correctly timecode
- Constrain ConfigTab checkbox and label width with max-width
- Clear search button alignment
- Allow YouTube thumbnail hosts in CSP
- Bump hono and react-router-dom to patched versions (#253)
- Align text to the left in PlaylistSelectorDialog items
- Validate persisted player state migration
- Share nginx security headers across locations
- Map RSS entries from validated fields
- Stop cleanup when batch deletion stalls
- Security, reliability, and performance findings (#238)
- Streamline docker environment workflow (#239)
- Reorder action buttons and add refresh metadata functionality
- Correct mute button icon toggle logic on ChannelPage
- Keep skeletons visible on API errors
- Redirect after deleting current channel

### Documentation

- Update README screenshots and table formatting
- Add pnpm install step to development quick start
- Update README and scripts to rename dev to dev:db for clarity
- Add `dev:clear` script to README and package.json
- Update README screenshots and remove unused settings image

## [2.2.2] - 2026-06-01

### Bug Fixes

- Patch vitest ui vulnerability
- Patch axios vulnerabilities
- Hide channel name on channel video cards
- Reset scroll position on route changes

## [2.2.1] - 2026-05-25

### Features

- Add draggable mini player corner functionality
- Add undo action for hidden videos and enhance toast functionality (#234)
- Add search in the playlist selector and category channel management dialogs (#233)

### Bug Fixes

- Replace `removeQueries` and `invalidateQueries` with `resetQueries` in data hooks and tests
- Refresh dependent web caches after data mutations
- Preserve queue when playing next video
- Add missing translation key
- Include prev/next buttons in controlsVisible styles and tests
- Add missing "moreOptions" translation key
- Handle infinite list cache in patchLikedInCache
- Show all videos on channel page (#232)
- Handle RSS feed 404 gracefully in channel metadata refresh
- Delete channel tone in context menu
- Wrap category chip in feed
- Improve data import reliability and UX (#231)

### Documentation

- Update README screenshots layout and add new views

## [2.2.0] - 2026-05-23

### Features

- Add shared Dialog component and migrate all dialogs (#230)
- Enhance unlike video functionality to handle 404 errors gracefully
- Add hint for hiding watched videos and corresponding test
- Refine video caching and global hide watched setting behavior
- Add drag preview styling for category channel avatars in drag-and-drop functionality
- Use dominant color from active video thumbnail for item background in queue panel
- Add configurable feed columns (#226)
- Implement alphabetical sorting for paginated playlists without accents or case sensitivity
- Update sort button aria label and add unit tests for PlaylistsMosaicView
- Enhance playlist side panel styling (#225)
- Add border between carousel sections
- Add mini player queue toggle (#222)
- Add infinite scroll pagination and improve skeletons (#221)
- Show playlist name in queue panel and mini controls (#220)
- Highlight active video chapter (#219)
- Improve CollapsibleSection and QueuePanel styles (#218)
- Add new font size variables and update PlaylistsMosaicView title style
- Add playlists mosaic view (#216)
- Mobile search icon with full-width overlay (#215)
- Enhance CategoriesTab with channel count display and improved layout
- Add keyboard navigation for category movement in CategoriesTab
- Display channel avatars in categories with total count
- Add dynamic page title handling
- Add option to keep videos in feed when deleting a channel (#206)
- Improve suggestion card (#203)
- Add channel metadata refresh action (#196)
- Show avatars in category channel modal (#195)
- Play videos from card titles (#194)
- Share youtube metadata service (#183)
- Adaptive search placeholders (#180)
- Track and display video watch progress (#178)
- Use ChannelAvatar component in Sidebar and ChannelsTab (#176)
- Video suggestions in fullscreen player sidebar (#173)
- Markers page (#172)
- Drag and drop reorder in playlist view (#165)
- Drag and drop reorder in the play queue (#164)
- Now playing overlay in playlist views (#161)
- Add home video carousels (#160)
- In-app video search (#158)
- Channel page (#146)
- Settings page — add structured sections and export/import data (#134)

### Bug Fixes

- Load root env for prisma dev
- Update mockedAxios usage to mockedAxiosGet for consistency in tests
- Confirm filter deletion (#229)
- Replace useEffect with useLayoutEffect for better performance in CarouselSection
- Refresh channel filter previews
- Light mode UI adjustments for logo, player controls, and playlist overlays (#228)
- Remove stored thumbnail URLs (#224)
- Block YouTube embedded panel info panel in custom style
- Hide watched videos from feed (#223)
- Redirect to the home page instead of YouTube from the header logo
- Update app title to "RSSTube" in layout and page title hook
- Update page title hook to handle fullscreen player state
- Remove border radius from Player component for improved layout
- Update input background color in PlaylistDialog for consistency
- Update avatar size and font size for consistency across tabs
- Increase channel avatar size and add link to channel name in settings channel tab
- Enhance thumbnail button with overlay and accessibility features
- Add category skeleton loading state to Feed component
- Update progressBar background to use a gradient for improved visual
- Add sort button skeleton in playlist view
- Replace static card width with CSS variable for responsive design
- Update CarouselSection styles and improve card width calculation
- Remove section titles and adjust sidebar layout
- Replace static margins with CSS variables + reduce container margin
- Increase backdrop blur effect for ghost button style
- Update progress fill background to use a gradient
- Enhance drag-and-drop functionality and animation (#210)
- Enhance markers page items (#209)
- Improve player style and display (#208)
- Update feed videos query to remove default sort by creation date (#207)
- Remove rss urls from channel contracts (#205)
- Adjust button positioning and remove background color for improv… (#202)
- Hover effect to items in MarkersPanel
- Improving stylistic consistency   (#199)
- Apply filters to feed subscriptions (#193)
- Resolve dependabot security alerts (#191)
- Support youtube handle channel urls (#185)
- Address accessibility issues (#179)
- Prevent implicit channel creation on external video add (#177)
- Video card info flex direction
- Homepage hide button visibility and empty section display (#171)
- Keep playlist add video menu above items (#170)
- Replace static drag-handle icon with accessible Icon component
- Resolve hono dependabot alerts (#162)
- Update .gitignore to include additional AI-related files
- Set envDir to support shared environment configuration
- Update envFilePath to support multiple .env locations
- Active chips style

### Performance

- Tune TanStack Query cache strategy (#181)

### Refactor

- Replace hardcoded px values with CSS variables (#227)
- Replace CollapsibleSection with simple sections in ConfigTab (#217)
- Move category actions into context menu (#214)
- Move channel actions into context menu (#211)
- Shared video list items across views (#204)
- Create component context menu (#201)
- Extract ChannelNameLink and ChannelAvatar to shared components (#174)
- Replace videos.channel_youtube_url with channels.youtube_id (#166)

### Documentation

- Document optional google api key (#184)

## [2.1.2] - 2026-04-30

### Bug Fixes

- Add CORS_ORIGIN support to .env and docker-compose for API configuration

## [2.1.1] - 2026-04-27

### Features

- Filter sidebar channels by active feed category (#133)

### Bug Fixes

- Some improvements (#131)

## [2.1.0] - 2026-04-26

### Features

- Improve responsive layout (#129)
- Automatic cleanup of expired videos (#128)
- Theme management (dark/light mode) (#127)
- Likes playlist (#126)
- Use slugs for playlist URLs (#124)
- Change Watch Later playlist icon (#123)
- Add English language support and language selector (#121)
- Show new video count in refresh toast and clean up redundant WebSocket event (#102)
- Settings UX, feed video count, player minimize on nav, and file reorganization (#101)
- Category management with drag-and-drop reorder and mute (#98)
- Add global keyword filters for video exclusion (#96)
- Add per-channel video filters (#95)

### Bug Fixes

- Migrate playlist dialogs to useFocusTrap hook and cap youtubeUrl length (#125)
- Improve chip hover and active state styles
- Route API calls through Nginx and fix Prisma migrate config (#120)
- Replace raw backend error strings with typed error codes for i18n (#119)
- Improve chips spacing in feed
- Add React Router v7 future flags to test MemoryRouters (#100)
- Reorder settings tabs and add responsive icon-only mobile nav (#97)
- Add initial Prisma migration for fresh database setup (#94)
- Fix channel avatar fallback text color in player

### Documentation

- Add screenshots to README (#122)

## [2.0.0] - 2026-04-12

### Features

- Close sidebar on fullscreen and restore on minimize (#93)
- Subscription management (channels) (#82)
- Auto-retry on video load error and YouTube fallback link (#80)
- Save and resume video playback position (#81)
- Playlists — play all, shuffle, play from position (#79)
- Video queue (#78)
- Timecodes — save and delete markers (#73)
- Description rendering with links, timecodes and chapters panel (#72)
- Sync player playback rate with settings default speed (#70)
- Integrated video player with mini and fullscreen modes (#69)
- Add position-based sort order as default in playlist view
- Extend error handling pattern to sidebar and playlist view
- Keep feed skeletons on error and show toast notification
- Add settings page with general configuration tab
- Add skeleton loaders and fix coding convention violations (#62)
- Add client-side sorting to playlist view (#59)
- Improve feed video cards with queue actions and view count (#60)
- Hide rename button for Watch Later playlist
- Hide move-first/move-last in context menu when playlist has only one video
- Add reset playlist thumbnail option to options menu
- Expand video context menu with playlist and queue controls
- Replace PNG/SVG assets with Icon component (#56)
- Add toast notification system (#54)
- Migrate remaining components to i18n
- Migrate utility and feed components to i18n
- Add i18n infrastructure (i18next, fr.json, setup mock)
- Toggle playlist membership from playlist selector dialog
- Use YouTube Data API v3 as primary source for external video metadata
- Make channel name clickable in playlist view
- Replace add-to-queue hover button with add-to-playlist
- Redesign playlist action bar with shuffle, menu, and rename buttons
- Show pre-existing playlist memberships in playlist selector dialog
- Add and remove videos from playlists
- Playlist management (#41)
- Toggle playlist membership from playlist selector dialog
- Use YouTube Data API v3 as primary source for external video metadata
- Make channel name clickable in playlist view
- Replace add-to-queue hover button with add-to-playlist
- Redesign playlist action bar with shuffle, menu, and rename buttons
- Show pre-existing playlist memberships in playlist selector dialog
- Add and remove videos from playlists
- Playlist management (#41)
- Add left sidebar menu (#39)
- Force refresh when manually triggered, use WebSocket for progress
- Add YouTube search to header (#37)
- Wire header into app layout, move add channel to header
- Add header component with search bar, refresh and progress bar
- Add useRefresh hook with WebSocket progress
- Add socket.io client singleton
- Add channel subscription management (CRUD)
- Wire hide video action to backend endpoint
- Add context menu on video cards
- Add hover action buttons on video thumbnails
- Add empty state when no videos are available
- Add feed pagination with previous/next buttons
- Add feed grid with video cards and relative dates
- Add GET /videos and PATCH /videos/:id/hide endpoints
- Wire hide video action to backend endpoint
- Add context menu on video cards
- Add hover action buttons on video thumbnails
- Add empty state when no videos are available
- Add feed pagination with previous/next buttons
- Add feed grid with video cards and relative dates
- Add GET /videos and PATCH /videos/:id/hide endpoints
- Add automatic RSS feed fetching with WebSocket progress (issue #1)

### Bug Fixes

- Add hover color on channel name links
- Apply global audit corrections (#86)
- Use relative path for shared schema import in settings controller
- Resolve TypeScript type errors in sidebar.spec.tsx mock setup
- Resolve TypeScript type errors in Feed.spec.tsx mock setup
- Address final code review on settings configuration
- Stabilize useSettings mock data reference in ConfigTab spec to prevent infinite render loop
- Use fireEvent.change for number inputs in ConfigTab spec to avoid jsdom crash
- Move actions back inside form for jsdom compatibility, use fields wrapper for max-width
- Add settings mock in feed service spec
- Add missing onSettingsOpen prop in header spec
- Stable dialog height and full-width actions border in settings modal
- Disable incremental TS compilation and clean dist on dev start to prevent stale module resolution
- Full-width equal tabs and bottom-right save button in settings dialog
- Read feedPeriodDays from DB in FeedService and add missing settings table migration
- Increase playlist options menu width to prevent text wrapping
- Normalize playlist positions, preserve thumbnail on remove, memoize menu, drop isDefault
- Remove obsolete PlaylistView and fix header spec MockInstance type
- Use empty string instead of UCunknown for unresolved oEmbed channel IDs
- Add focus traps to modals and make playlist video items keyboard accessible
- Rename queueButton class to saveToPlaylistButton, use span for channel fallback
- Catch P2002 race condition, fix axios security, generic error messages, fix author data bug
- Hide externally added videos from feed
- Prevent external videos from appearing in feed
- Create default "À regarder plus tard" playlist on startup
- Center playlist dialogs on full page and enforce unique playlist names
- Remove obsolete PlaylistView and fix header spec MockInstance type
- Use empty string instead of UCunknown for unresolved oEmbed channel IDs
- Add focus traps to modals and make playlist video items keyboard accessible
- Rename queueButton class to saveToPlaylistButton, use span for channel fallback
- Catch P2002 race condition, fix axios security, generic error messages, fix author data bug
- Hide externally added videos from feed
- Prevent external videos from appearing in feed
- Create default "À regarder plus tard" playlist on startup
- Center playlist dialogs on full page and enforce unique playlist names
- Replace polling with WebSocket for refresh progress
- Resolve infinite polling and progress bar not showing
- Add favicon to web app
- Ignore docs in gitignore
- Keep three-dot icon visible while context menu is open
- Remove invert filter on search icon
- Address review findings in refresh hook and header styles
- Rewrite useRefresh to avoid render-time setState loops
- Force immediate status fetch after triggering refresh
- Fire-and-forget refresh POST so polling tracks progress in real time
- Reorder header elements - menu before logo, refresh after
- Address review findings in header
- Context menu misaligned when opening from three-dot button
- Address code review findings
- Resolve review issues in feed implementation
- Resolve build errors from shared import and missing updatedAt
- Harden feed module (auth, CORS, upsert, concurrency, CI cache)
- Fix lint, test, and build jobs

### Performance

- Reduce RSS concurrency to 1 and increase refresh interval to 30min
- Reduce RSS concurrency to 1 and increase refresh interval to 30min
- Add concurrent RSS fetch with pLimit and lastFetchedAt cache

### Refactor

- Use PlaylistType enum as stable Watch Later identifier (#90)
- Extract markers into dedicated module (#84)
- Remove unnecessary code comments (#85)
- Reorganize web app directory structure and file naming (#83)
- Extract container padding as scoped CSS var in ConfigTab
- Replace socket.io with TanStack Query polling for refresh progress


