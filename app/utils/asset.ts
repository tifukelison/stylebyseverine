import { joinURL } from 'ufo'

/**
 * URL of a file in /public, under the site's base path.
 * Locally the base is "/"; on GitHub Pages it is "/stylebyseverine/"
 * (NUXT_APP_BASE_URL, set in .github/workflows/deploy.yml).
 * Root-absolute paths like "/images/x.webp" would skip the base and 404 there.
 */
export const asset = (path: string) => joinURL(useRuntimeConfig().app.baseURL, path)
