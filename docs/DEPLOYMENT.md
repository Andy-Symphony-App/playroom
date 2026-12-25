# Deployment

## Mac HDMI setup

1. Connect the Mac to the television with HDMI.
2. Open System Settings → Displays.
3. Choose extended display, not mirroring, if the Mac screen should stay usable.
4. Start Playroom.
5. Open the operator dashboard on the Mac display.
6. Launch the television display and drag that window onto the TV.
7. Use the television Full screen button.

The television window is a browser view of `/screen`. The host phone controls what that view shows.

## Local network

- Bind address defaults to `0.0.0.0`.
- Port defaults to `7420` in production and `5173` for the development UI. Port `3000` is avoided because other local tools often occupy it.
- QR codes use the advertised base URL, not the operator browser origin.
- Automatic selection is the default. Playroom prefers a suitable active LAN interface and does not assume `en0` is Wi-Fi.
- Loopback, link-local, VPN, tunnel, and unsuitable virtual interfaces are excluded from automatic selection.
- The operator dashboard lists alternatives when more than one suitable interface exists.
- Manual interface selection, a custom advertised URL, and intentional local-only mode remain available.
- A valid manual override is kept even if automatic selection would choose another address.
- If the network changes, automatic mode updates the advertised URL and QR codes. Existing phone browsers may need to reopen the new address.
- `/connect-test` lets a phone confirm it reached Playroom without joining a game.

Do not configure port forwarding, public DNS for the game server, or external tunnels.

## macOS firewall

The first LAN bind may trigger a firewall prompt. Allow incoming connections for Node so phones can reach the Mac.

If phones cannot connect:

- confirm the Mac and phones share the same Wi-Fi
- confirm the advertised address matches that Wi-Fi interface
- confirm the firewall allows Node
- disable client isolation on the access point if guests cannot reach the Mac

## Client isolation

Some guest networks prevent devices from talking to each other. Playroom cannot work on an isolated guest SSID. Use a trusted LAN where phones can reach the Mac.

## HTTPS later

Trusted HTTPS will need a real domain, DNS-validated certificates, and local DNS. Guests should not install certificates. The game server must remain unreachable from the public internet.

## Raspberry Pi

Pi deployment is out of scope for this phase. The production start path is a single Node process and should transfer later without a cloud dependency.
