// Writes the Google sign-in + backend settings the desktop app reads at start.
import { writeFileSync } from 'node:fs';
const e = process.env;
writeFileSync('electron/oauth.json', JSON.stringify({
  client_id: e.OAUTH_CLIENT_ID || '',
  client_secret: e.OAUTH_CLIENT_SECRET || '',
  backend_url: e.BACKEND_URL || 'https://script.google.com/macros/s/AKfycbxFnmNBLoMFm_-UiZIjNmkv3OdDRuWVOrWbdoY8iAMojw4S4441aePxDviMbR_16GEYtA/exec',
}, null, 2));
