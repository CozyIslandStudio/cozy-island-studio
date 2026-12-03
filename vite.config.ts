import react from '@vitejs/plugin-react'
import { env } from 'node:process'
import { defineConfig } from 'vite'

// https://vite.dev/config/
const [repositoryOwner, repositoryName] =
  env.GITHUB_REPOSITORY?.split('/') ?? []
const base =
  env.GITHUB_ACTIONS === 'true' &&
  repositoryName &&
  repositoryName !== `${repositoryOwner}.github.io`
    ? `/${repositoryName}/`
    : '/'

export default defineConfig({
  base,
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
})
