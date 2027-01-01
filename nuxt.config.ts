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
    // A full AI director screenplay may run 15.5s, above the 10s default of older Vercel projects
    vercel: { functions: { maxDuration: 30 } },
  },

  // Same headers as vercel.json, emitted into .vercel/output/config.json so they apply with any preset.
  // /_nuxt/* immutable caching is already added by Nitro (and must not cover /_nuxt/builds/latest.json).
  routeRules: {
    '/**': {
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'X-Frame-Options': 'SAMEORIGIN',
        // SPA routing (/ -> /setup -> /room/[code]) keeps the initial document's Permissions-Policy header,
        // so camera/microphone must allow (self) at the root while still blocking all third-party iframes.
        'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()',
      },
    },
    '/sw.js': { headers: { 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/' } },
    '/manifest.webmanifest': {
      headers: { 'Cache-Control': 'no-cache', 'Content-Type': 'application/manifest+json' },
    },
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
    geminiTtsModel: process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts',
    groqApiKey: process.env.GROQ_API_KEY || '',
    openrouterApiKey: process.env.OPENROUTER_API_KEY || '',
    elevenlabsApiKey: process.env.ELEVENLABS_API_KEY || '',
    elevenlabsVoiceId: process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM',
    livekitApiKey: process.env.LIVEKIT_API_KEY || '',
    livekitApiSecret: process.env.LIVEKIT_API_SECRET || '',
    meteredAppName: process.env.METERED_APP_NAME || '',
    meteredApiKey: process.env.METERED_API_KEY || '',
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
      livekitUrl: process.env.NUXT_PUBLIC_LIVEKIT_URL || process.env.LIVEKIT_URL || '',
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
        { name: 'application-name', content: 'LẬT KÈO' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: 'LẬT KÈO' },
        // Dark page draws under the status bar; headers pad with safe-area-inset-top
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'format-detection', content: 'telephone=no' },
      ],
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },

  vite: {
    optimizeDeps: {
      include: ['gsap', 'howler'],
    },
  },
})
