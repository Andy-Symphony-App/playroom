# Phase 3.1 — Network reliability and portability

## Root cause

The production server was started with `PLAYROOM_ADVERTISED_URL=http://127.0.0.1:7420`. Advertised URL selection treated any override as authoritative and never consulted the available LAN interfaces. The dashboard could therefore show Wi-Fi `en0` at a LAN address while QR codes still used localhost.

Two related defects made that worse:

- Detected addresses were captured once at startup.
- Television joining QR codes were fetched once and not refreshed after an advertised URL change.

A clean `pnpm start` or `pnpm playroom` does not set that override. Phase 3.1 makes automatic LAN selection the default for normal operation.

## Network selection

Playroom now discovers IPv4 interfaces with Node.js and classifies them with macOS hardware-port names when available. Automatic selection:

- prefers the default-route interface when it is a suitable LAN candidate
- supports Wi-Fi, Ethernet, and hotspot-style interfaces
- excludes loopback, link-local, VPN, tunnel, and unsuitable virtual interfaces
- does not assume `en0` is Wi-Fi
- does not hardcode a subnet, SSID, or current IP address

If several suitable interfaces exist, the operator dashboard lists them. If none exist, Playroom keeps local operator use and warns that phones cannot join.

## Manual configuration

The operator can choose:

- automatic selection
- an explicit interface
- a custom advertised URL
- intentional local-only mode

Valid manual overrides are kept. Localhost, loopback, and unavailable local addresses produce warnings. LAN QR codes are withheld when automatic selection has no suitable address.

## Network changes

The server re-evaluates interfaces while running. Automatic mode updates the advertised URL and regenerates player, host, and connection-test QR codes. Manual mode warns if the configured address disappears. Address changes do not reset the game or player identities. Existing browser tabs may still need to reopen the updated URL.

## QR codes

Player QR codes target `/play`. Host QR codes target `/host` with the pairing credential. QR payloads are generated from the advertised URL, not from the operator browser origin. Automated tests decode the generated PNG images.

## Diagnostics

The operator dashboard reports bind address, listening port, selected interface, discovered interfaces, advertised URL, selection mode, player URL, last network change, local HTTP health, remote client observation, and warnings. A local health check is not treated as proof that a phone can connect. Client isolation is not claimed unless a physical test shows it.

`/connect-test` is a public HTTP page that checks HTTP and Socket.IO reachability and links to `/play`.

## Active session

The dashboard now separates registered, connected, and disconnected players, host controllers, television displays, operator dashboards, and unregistered browsers. Raw socket identifiers remain in an expandable technical view. Player reconnect keeps the same identity.

## Offline operation

Startup, LAN discovery, QR generation, and gameplay use local interfaces and local content. Question imports may still need internet access.

## Automated results

- Unit tests: 54 passed
- Integration tests: 13 passed
- Playwright: 10 passed
- Lint, typecheck, and production build: passed
- QR PNG decoding confirmed the player URL payload

## Known limitations

- Physical iPhone, hotspot, HDMI, and firewall tests remain outstanding.
- Shared Wi-Fi client isolation has not been confirmed.
- Existing browser connections may need to reopen the updated address after a network change.
- HTTPS, motion controls, and additional games are still out of scope.
