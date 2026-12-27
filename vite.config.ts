import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// BASE_PATH is the URL path prefix the site is served under, without a
// trailing slash (for example "/translatr"). It is empty when the site is served
// from the root of a host.
const basePath = process.env.BASE_PATH ?? ''

// Git Bash on Windows rewrites a value like /translatr into a Windows path, so a
// malformed value must stop the build instead of producing broken asset URLs.
if (basePath !== '' && !/^\/[^/:\\]+(\/[^/:\\]+)*$/.test(basePath)) {
  throw new Error(
    `BASE_PATH must be empty or a URL path such as "/translatr" without a trailing slash; received "${basePath}".`,
  )
}

// https://vite.dev/config/
export default defineConfig({
  base: `${basePath}/`,
  plugins: [svelte()],
  server: {
    port: 16339,
    strictPort: true,
  },
  preview: {
    port: 29766,
    strictPort: true,
  },
})
