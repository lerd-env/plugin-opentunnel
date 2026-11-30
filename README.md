# OpenTunnel for Lerd

> Share a [Lerd](https://lerd.sh) site with anyone over an end-to-end
> encrypted public URL, straight from the share menu. TLS ends on your
> machine, so the relay in between never sees your traffic.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Lerd plugin](https://img.shields.io/badge/lerd-plugin-ff2d20)](https://plugins.lerd.sh)
[![Lerd 1.41+](https://img.shields.io/badge/lerd-1.41%2B-ff2d20)](https://lerd.sh)
[![Reddit](https://img.shields.io/badge/Reddit-r%2Flerd-ff2d20?logo=reddit)](https://reddit.com/r/lerd)
[![Discord](https://img.shields.io/badge/Discord-Join-5865F2?logo=discord&logoColor=white)](https://discord.gg/5JK54s7xCC)

![Lerd's share menu with OpenTunnel listed next to the built-in tunnel tools](docs/menu.png)

Most tunnels hand your traffic to a relay that decrypts it on the way through. [OpenTunnel](https://opentunnel.xyz), from the team behind OpenCode, gives every machine its own certificate and ends TLS locally, so a client demo, a webhook or a test on your phone reaches your site without anyone in the middle reading it. This plugin puts it in Lerd's share menu next to ngrok and Cloudflare Tunnel: one click shares the site, another takes it down, and the route goes away with it.

## Install

Install the OpenTunnel CLI, bring your tunnel up once, then add the plugin:

```bash
curl -fsSL https://opentunnel.xyz/install | sh
opentunnel up
lerd plugin install opentunnel
```

`opentunnel up` creates your tunnel and waits for its certificate, which can take a few minutes the first time. After that a share starts in well under a second.

## Use

Hover a site's share button in the dashboard and pick **OpenTunnel**. The public URL shows in the menu, with a QR code in the site's header for your phone, and **Stop** takes it down. From a terminal:

```bash
lerd share --tool opentunnel:tunnel           # share the site in this folder
lerd share:tool opentunnel:tunnel             # make OpenTunnel the default for lerd share
```

Every share gets a random name nobody can guess, like `https://4aa24e46fdbdff84.<you>.opentunnel.xyz`. For a URL you can read out loud, set a route name from the cog beside OpenTunnel in the share menu, or:

```bash
lerd share:option opentunnel:tunnel route_name '{site}-demo'
```

`{site}` stands for the site's name, so `shop.test` is shared as `https://shop-demo.<you>.opentunnel.xyz` and every site keeps a URL of its own. A readable name can be guessed, so while the site is shared anyone who knows it can reach it.

![The OpenTunnel settings form with the route name field](docs/settings.png)

## What it adds to Lerd

One share tool, **OpenTunnel**, in the dashboard's share menu, `lerd share --tool` and `lerd share:tool`, with one setting, the route name. No commands, hooks, MCP tools, pages, page scripts, notifications, services or frameworks.

## What it does

- Adds a route to your OpenTunnel pointing at the local proxy Lerd puts in front of the site, so the site is served under its own domain, worktrees included.
- Stays running for as long as the share does, and removes the route when Lerd stops it, from the dashboard, `lerd share` or Ctrl+C.
- Remembers the route it added in its data folder, so if Lerd was killed before it could stop the share, the next share removes the leftover route first.
- Fails the share with OpenTunnel's own message when the route cannot be added, and leaves nothing behind.

## What it reads, changes and sends

It reads the port, site name and domain Lerd hands it, and the route name you set. It changes only your OpenTunnel routes, adding one while a site is shared and removing it after, and keeps the current route's name in its data folder. While you share a site, and only after you pick OpenTunnel yourself, the site's traffic goes through OpenTunnel's relay at opentunnel.xyz, which passes it on without being able to read it. The plugin itself sends nothing anywhere.

## Requirements

- Lerd 1.41 or newer, on Linux or macOS
- The [OpenTunnel CLI](https://github.com/anomalyco/opentunnel), with `opentunnel up` run once

## Development

```bash
node --test test/
lerd plugin install .
```

The tests run `bin/share` against a fake `opentunnel` that logs its calls, so they need no network and no account.

## License

MIT
