import { env } from '../../config/env.js'
import * as realApi from './real.js'
import * as demoApi from '../demo/demoApi.js'

/**
 * Titik akses data tunggal.
 * Produksi memakai Supabase; mode demo (VITE_DEMO_MODE) memakai penyimpanan lokal.
 */
export const api = env.demoMode ? demoApi : realApi
export const isDemo = env.demoMode
