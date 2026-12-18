// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  future: {
    compatibilityVersion: 4,
  },
  devtools: { enabled: true },

  typescript: {
    strict: true,
  },

  nitro: {
    preset: 'vercel',
  },

  modules: [
    '@nuxt/ui',
    '@pinia/nuxt',
    'pinia-plugin-persistedstate/nuxt',
    'nuxt-gtag',
  ],

  gtag: {
    enabled: Boolean(process.env.NUXT_PUBLIC_GTAG_ID),
    id: process.env.NUXT_PUBLIC_GTAG_ID || '',
  },

  css: [
    '@fontsource/be-vietnam-pro/400.css',
    '@fontsource/be-vietnam-pro/600.css',
    '@fontsource/be-vietnam-pro/700.css',
    '@fontsource/be-vietnam-pro/800.css',
    '~/assets/css/main.css',
  ],

  runtimeConfig: {
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
    groqApiKey: process.env.GROQ_API_KEY || '',
    openrouterApiKey: process.env.OPENROUTER_API_KEY || '',
    firebaseClientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
    firebasePrivateKey: process.env.FIREBASE_PRIVATE_KEY || '',
    turnstileSecretKey: process.env.NUXT_TURNSTILE_SECRET_KEY || '',
    hmacSecretKey: process.env.HMAC_SECRET_KEY || '',
    public: {
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'http://localhost:3000',
      firebaseApiKey: process.env.NUXT_PUBLIC_FIREBASE_API_KEY || '',
      firebaseAuthDomain: process.env.NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
      firebaseProjectId: process.env.NUXT_PUBLIC_FIREBASE_PROJECT_ID || '',
      firebaseAppId: process.env.NUXT_PUBLIC_FIREBASE_APP_ID || '',
      turnstileSiteKey: process.env.NUXT_PUBLIC_TURNSTILE_SITE_KEY || '',
      gtagId: process.env.NUXT_PUBLIC_GTAG_ID || '',
    },
  },

  app: {
    head: {
      htmlAttrs: {
        lang: 'vi',
        class: 'dark',
      },
      title: 'LẬT KÈO — Lật bài là tới, Không lối thoát!',
      meta: [
        {
          name: 'viewport',
          content:
            'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover',
        },
        {
          name: 'theme-color',
          content: '#09090B',
        },
        {
          name: 'description',
          content:
            "LẬT KÈO — Web game bài uống nước & party card 3D tiếng Việt với 320+ lá bài độc bản, King's Cup 52 lá, chơi 1 máy offline hoặc nhiều máy realtime.",
        },
      ],
    },
  },

  vite: {
    optimizeDeps: {
      include: ['gsap', 'howler'],
    },
  },
})
