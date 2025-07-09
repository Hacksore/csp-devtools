import { defineConfig } from 'wxt';
import tailwindcss from "@tailwindcss/vite";

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  webExt: {
    startUrls: ['https://wxt.dev'],
  },
  manifest: {
    permissions: [
      'tabs',
      'activeTab',
      'webRequest'
    ],
    host_permissions: [
      '<all_urls>'
    ]
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
