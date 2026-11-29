import { ENV } from './env.config.js';

/**
 * Alamat klien API AI (layanan Python/FastAPI), diambil dari .env via src/config/env.generated.js.
 * Kosongkan AI_API_URL di .env (lalu jalankan npm run env) untuk mematikan API dan memakai mode lokal browser.
 */
export const AI_API_URL = ENV.AI_API_URL;
