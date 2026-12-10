// Fill these two after deploying the backend (see apps-script/README in the main README).
// While API_URL is empty the app runs on demo numbers and shows a "Demo numbers" tag.
export const CONFIG = {
  // Web build (GitHub Pages) gets these at build time; the desktop app reads its backend from the main process.
  API_URL: (import.meta.env && import.meta.env.VITE_API_URL) || '',                   // Apps Script web-app URL (…/exec)
  GOOGLE_CLIENT_ID: (import.meta.env && import.meta.env.VITE_GOOGLE_CLIENT_ID) || '', // OAuth client id (Web)
  ALLOWED_DOMAINS: ['gie.xyz', 'gie.ae']
};
