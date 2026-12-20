import type { Auth } from 'firebase/auth'
import type { Firestore } from 'firebase/firestore'

export interface FirebaseClient {
  auth: Auth
  db: Firestore
}

/**
 * Firebase is loaded on demand (dynamic import) so 1-device offline play never downloads or initialises it.
 * `load()` resolves null when the public config is missing instead of crashing the app.
 */
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig().public
  let pending: Promise<FirebaseClient | null> | null = null

  async function init(): Promise<FirebaseClient | null> {
    if (!config.firebaseApiKey || !config.firebaseProjectId || !config.firebaseAppId) return null

    const [{ getApps, initializeApp }, { getAuth }, { initializeFirestore, getFirestore }] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/firestore'),
    ])

    const existing = getApps()[0]
    const app =
      existing ??
      initializeApp({
        apiKey: config.firebaseApiKey,
        authDomain: config.firebaseAuthDomain,
        projectId: config.firebaseProjectId,
        appId: config.firebaseAppId,
      })

    // getAuth() defaults to browserLocal persistence: the anonymous uid survives F5 and tab restarts
    return {
      auth: getAuth(app),
      db: existing ? getFirestore(app) : initializeFirestore(app, { ignoreUndefinedProperties: true }),
    }
  }

  return {
    provide: {
      firebase: {
        load: (): Promise<FirebaseClient | null> => {
          // A failed load (e.g. chunk fetch offline) is not cached, so the next attempt retries
          pending ??= init().catch((error: unknown) => {
            pending = null
            throw error
          })
          return pending
        },
      },
    },
  }
})
