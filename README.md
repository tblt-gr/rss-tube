<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-on-dark.png">
<img src=".github/assets/logo-on-light.png" alt="RssTube" height="80">
</picture>
</p>
<h4 align="center">A self-hosted YouTube channel tracker powered by RSS feeds.</h4>

<p align="center">
<a href="https://github.com/tblt-gr/rss-tube/actions/workflows/ci.yml"><img src="https://github.com/tblt-gr/rss-tube/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
<a href="https://github.com/tblt-gr/rss-tube/releases/latest"><img src="https://img.shields.io/github/v/release/tblt-gr/rss-tube?sort=semver&amp;display_name=tag" alt="Latest release"></a>
<a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6.0"></a>
<a href="https://nestjs.com/"><img src="https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white" alt="NestJS 12"></a>
<a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19"></a>
<a href="https://www.prisma.io/"><img src="https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white" alt="Prisma 7"></a>
<a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-18-336791?logo=postgresql&logoColor=white" alt="PostgreSQL 18"></a>
<a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite 8"></a>
<a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-26-5FA04E?logo=nodedotjs&logoColor=white" alt="Node.js 26"></a>
<a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License"></a>
</p>

<hr>
<p align="center">
<a href="#features">Features</a> &bull;
<a href="#stack">Stack</a> &bull;
<a href="#quick-start">Quick Start</a> &bull;
<a href="#documentation">Documentation</a> &bull;
<a href="#contributing">Contributing</a>
</p>
<hr>

Subscribe to YouTube channels through their public RSS feeds — **no Google account, no API key
required**. Organize them into categories, filter out what you don't want to see, and watch
everything from one interface, on your own server. Self-hosted, single-user, one `docker compose`
away.

https://github.com/user-attachments/assets/7c8084c9-312c-427c-b563-60cd75f5678c

Browse every screen, grouped by feature, in the [screenshot gallery](./docs/screenshots.md).

## Status

RssTube is stable and actively maintained. The latest supported release is available from
[GitHub Releases](https://github.com/tblt-gr/rss-tube/releases/latest); unreleased commits on `main`
are not supported for production deployments.

## Features

- **Channel subscriptions** via public RSS — no Google account
- **Categories** with reorder, mute and multi-category membership per channel
- **Filters**: whitelist/blacklist on title/description, per-channel and global
- **Playlists, Watch Later and Liked Videos** with thumbnails and ordering
- **Integrated player**: saved position, editable markers, playback speed (`Shift + >` / `Shift + <`),
  and YouTube video and channel links from descriptions opened in-app
- **Channel page** with sorting, search and a toggle to hide watched videos
- **Import/export** with selective import, merge mode and per-step progress
- **Settings**: auto-save on change and channel search
- **Themes**: Ember, Tide, Ink and Classic palettes with live previews, in dark and light mode,
  plus a custom accent colour kept readable (WCAG AA) automatically
- **Real-time** WebSocket updates on refresh
- **JWT authentication** with first-run setup, session management and refresh token rotation
- **Two-factor authentication (2FA)** via TOTP with recovery codes
- **Account settings**: change username and password

## Stack

| Layer    | Technology                                             |
| -------- | ------------------------------------------------------ |
| API      | NestJS · Fastify · Prisma · PostgreSQL · Socket.IO     |
| Frontend | React · Vite · TanStack Query · Zustand · React Router |
| Shared   | Zod schemas (API ↔ web)                                |
| Infra    | Docker Compose · Nginx · Node.js                       |

<a name="quick-start-with-docker"></a>

## Quick Start

You need Docker Engine with the Compose v2 plugin.

```bash
git clone https://github.com/tblt-gr/rss-tube.git
cd rss-tube
./scripts/docker-up.sh
```

The script generates every secret, builds the images and starts the stack in the foreground. Then
open **`http://localhost:8080`** and create your account on the setup page. The
[installation guide](./docs/installation.md) covers each step, stack management and
troubleshooting.

<a name="configuration"></a><a name="backups"></a><a name="development"></a><a name="troubleshooting"></a><a name="endpoints"></a>

## Documentation

**Using RssTube**

| Guide                                              | Content                                                                 |
| -------------------------------------------------- | ----------------------------------------------------------------------- |
| [`docs/installation.md`](./docs/installation.md)   | Docker install step by step, stack commands, endpoints, troubleshooting |
| [`docs/configuration.md`](./docs/configuration.md) | Environment variables, their defaults and security notes                |
| [`docs/backups.md`](./docs/backups.md)             | Automatic and manual backups, restoring a backup                        |
| [`docs/screenshots.md`](./docs/screenshots.md)     | Screenshot gallery of every screen, grouped by feature                  |
| [`docs/tips.md`](./docs/tips.md)                   | Browser extensions and filters that improve the player                  |

**Operating and contributing**

| Document                                         | Content                                                                                              |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| [`docs/runbook.md`](./docs/runbook.md)           | Deploy, upgrade, secret rotation, 2FA reset, TLS, logs, common situations                            |
| [`docs/security.md`](./docs/security.md)         | Threat model, sessions, rate limits, secrets, HTTP headers, supply chain                             |
| [`docs/architecture.md`](./docs/architecture.md) | Runtime topology, modules, refresh and auth flows, realtime events, data model, accepted constraints |
| [`docs/design.md`](docs/design.md)               | Design system: themes, tokens, breakpoints, layout, shared components                                |
| [`docs/adr/`](./docs/adr/)                       | Architecture Decision Records                                                                        |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md)           | Development setup, repository layout, path aliases, SPA routes, code and git conventions             |

## Contributing

Contributions are welcome. Read the [contributing guidelines](./CONTRIBUTING.md) and the
[Code of Conduct](./CODE_OF_CONDUCT.md) before participating. Report suspected vulnerabilities
privately by following the [Security Policy](./SECURITY.md).

## License

[MIT](./LICENSE) © 2026 tblt-gr.

Interface icons are [Material Symbols](https://github.com/google/material-design-icons) by Google,
licensed under [Apache 2.0](./apps/web/public/licenses/material-symbols.txt).

RssTube is not affiliated with, endorsed by or sponsored by YouTube or Google. YouTube is a
trademark of Google LLC.
