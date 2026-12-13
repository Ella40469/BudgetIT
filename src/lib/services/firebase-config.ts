export function firebaseSettings(mode: string, values: Record<string, string | undefined>, hostname: string, host: string) {
  const emulator = values.VITE_USE_FIREBASE_EMULATORS === 'true'
  if (emulator && (mode !== 'emulator' || !['localhost', '127.0.0.1', '[::1]'].includes(hostname) || values.VITE_FIREBASE_PROJECT_ID !== 'demo-budgetit')) {
    throw new Error('Emulator mode requires a local preview and the demo-budgetit project. No Firebase connection was opened.')
  }
  if (!emulator && values.VITE_FIREBASE_PROJECT_ID?.startsWith('demo-')) throw new Error('A demo project requires explicit emulator mode.')
  const config = {
    apiKey: values.VITE_FIREBASE_API_KEY,
    authDomain: !emulator && (hostname.endsWith('.web.app') || hostname.endsWith('.firebaseapp.com')) ? host : values.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: values.VITE_FIREBASE_PROJECT_ID,
    appId: values.VITE_FIREBASE_APP_ID,
  }
  if (Object.values(config).some((value) => !value)) throw new Error('Firebase configuration is incomplete. See the setup guide for the required environment variables.')
  return { emulator, config }
}
