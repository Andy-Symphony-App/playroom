export function connectTestPage(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Playroom connection test</title>
    <style>
      body { font-family: Outfit, sans-serif; background: #0b0c10; color: #f3eee4; margin: 0; padding: 24px; }
      main { max-width: 36rem; margin: 0 auto; }
      .ok { color: #34d399; }
      .bad { color: #ff6b6b; }
      a { color: #f0c14b; }
    </style>
  </head>
  <body>
    <main>
      <h1>Playroom connection test</h1>
      <p>This page checks that this device reached the Playroom server.</p>
      <p>Server address: <strong id="origin"></strong></p>
      <p>HTTP: <span id="http">Checking…</span></p>
      <p>Socket.IO: <span id="socket">Checking…</span></p>
      <p><a href="/play">Join as a player</a></p>
    </main>
    <script src="/socket.io/socket.io.js"></script>
    <script>
      document.getElementById('origin').textContent = location.origin;
      fetch('/api/connect-test').then(function (response) {
        document.getElementById('http').textContent = response.ok ? 'Reached Playroom' : 'Health check failed';
        document.getElementById('http').className = response.ok ? 'ok' : 'bad';
      }).catch(function () {
        document.getElementById('http').textContent = 'Could not reach Playroom';
        document.getElementById('http').className = 'bad';
      });
      try {
        var socket = io({ transports: ['websocket', 'polling'] });
        socket.on('connect', function () {
          document.getElementById('socket').textContent = 'Connected';
          document.getElementById('socket').className = 'ok';
        });
        socket.on('connect_error', function () {
          document.getElementById('socket').textContent = 'Socket.IO failed';
          document.getElementById('socket').className = 'bad';
        });
      } catch (error) {
        document.getElementById('socket').textContent = 'Socket.IO unavailable';
        document.getElementById('socket').className = 'bad';
      }
    </script>
  </body>
</html>`;
}
