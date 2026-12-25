import { startPlayroomServer } from './app.js';
import { listLanAddresses } from './network.js';

const server = await startPlayroomServer({
  isProduction: process.env.NODE_ENV === 'production' || process.env.PLAYROOM_SERVE_WEB === '1',
});

const addresses = listLanAddresses();
const publicPort = server.config.publicPort;

console.log('Playroom is running on the local network only.');
console.log(`Bind: http://${server.config.host}:${server.config.port}`);
console.log(`Advertised URL: ${server.session.getAdvertisedBaseUrl()}`);
console.log(`Operator dashboard: http://127.0.0.1:${publicPort}/`);
console.log(`Television display: http://127.0.0.1:${publicPort}/screen`);
console.log(`Player controller: ${server.session.getPlayerJoinUrl()}`);
console.log(`Connection test: ${server.session.getAdvertisedBaseUrl()}/connect-test`);
console.log(`Operator token (LAN operator access): ${server.operatorToken}`);
if (addresses.length === 0) {
  console.log('No LAN IPv4 addresses detected. Select or override the advertised URL.');
} else {
  console.log('Detected addresses:');
  for (const address of addresses) {
    console.log(`  - ${address.iface}: ${address.address}`);
  }
}
console.log('Sensor APIs on iPhone/iPad require trusted HTTPS in a later phase.');
