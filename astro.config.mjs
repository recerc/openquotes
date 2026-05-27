// @ts-check

import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "astro/config"
import react from "@astrojs/react"

function quoteFallbackPlugin() {
  return {
    name: "openquotes-quote-fallback",
    /**
     * @param {{ middlewares: { use: (handler: (req: import("node:http").IncomingMessage, res: import("node:http").ServerResponse, next: () => void) => void) => void } }} server
     */
    configureServer(server) {
      server.middlewares.use(
        /**
         * @param {import("node:http").IncomingMessage} req
         * @param {import("node:http").ServerResponse} _res
         * @param {() => void} next
         */
        (req, _res, next) => {
          const url = req.url ?? ""
          const [pathname, search = ""] = url.split("?")

          if (pathname?.startsWith("/quote/") && pathname !== "/quote/new") {
            req.url = `/quote${search ? `?${search}` : ""}`
          }

          next()
        }
      )
    },
  }
}

// https://astro.build/config
export default defineConfig({
  vite: {
    plugins: [tailwindcss(), quoteFallbackPlugin()],
  },
  integrations: [react()],
})
