// IDs do Google Cloud (todos no MESMO projeto "Total Controle", para o escopo drive.file
// enxergar os mesmos dados em qualquer plataforma). Preencha o ficheiro .env — ver .env.example.
const env = import.meta.env || {};

export const GOOGLE = {
  webClientId: env.VITE_GOOGLE_WEB_CLIENT_ID || '',
  iosClientId: env.VITE_GOOGLE_IOS_CLIENT_ID || '',
  desktopClientId: env.VITE_GOOGLE_DESKTOP_CLIENT_ID || '',
  // Cliente do tipo "App para computador": o Google não trata esse segredo como confidencial.
  desktopClientSecret: env.VITE_GOOGLE_DESKTOP_CLIENT_SECRET || '',
  // Google Picker: para abrir os dados que outra pessoa partilhou consigo.
  apiKey: env.VITE_GOOGLE_API_KEY || '',
  appId: env.VITE_GOOGLE_APP_ID || '',
};

// drive.file: a app só vê os ficheiros que ela própria criou ou que a pessoa escolheu no seletor.
export const SCOPES = ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/drive.file'];
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const REPO = 'marloon-dev/total-controle';
