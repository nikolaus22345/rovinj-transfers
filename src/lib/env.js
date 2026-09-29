// The live address used for canonical links, hreflang, the sitemap and social previews.
//   1. SITE_URL (e.g. Vercel → Settings → Environment Variables) always wins.
//   2. While config.js still holds the placeholder domain, a Vercel build uses the
//      project's production domain (VERCEL_PROJECT_PRODUCTION_URL, set by Vercel).
//   3. Otherwise brand.url from config.js.
import { isTodo } from './util.js';

export function applyEnv(cfg, env = process.env) {
  let url = (env.SITE_URL || '').trim();
  if (!url && isTodo(cfg.brand.url) && env.VERCEL_PROJECT_PRODUCTION_URL) url = env.VERCEL_PROJECT_PRODUCTION_URL.trim();
  if (url) {
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    cfg.brand.url = url.replace(/\/+$/, '');
  }
  return cfg;
}
