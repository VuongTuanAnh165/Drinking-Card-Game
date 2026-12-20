import { cert, getApps, initializeApp, type App } from 'firebase-admin/app'
import { getAuth, type Auth } from 'firebase-admin/auth'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'

/** Lazy singleton: missing credentials only fail the request that needs Firebase, never import/build. */
function getAdminApp(): App {
  const existing = getApps()[0]
  if (existing) return existing

  const config = useRuntimeConfig()
  const projectId = config.public.firebaseProjectId
  const clientEmail = config.firebaseClientEmail
  // Vercel/.env store the PEM on one line with literal "\n"
  const privateKey = config.firebasePrivateKey.replace(/\\n/g, '\n')

  if (!projectId || !clientEmail || !privateKey) {
    throw createError({
      statusCode: 503,
      message: 'Máy chủ phòng chơi chưa được cấu hình. Bạn vẫn có thể chơi 1 máy offline nhé!',
    })
  }

  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId })
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp())
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp())
}
