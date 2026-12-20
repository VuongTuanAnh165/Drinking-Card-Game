import { signInAnonymously, type Auth, type User } from 'firebase/auth'

/** Silent Auth: 0 forms. The anonymous uid persists in browserLocal storage across F5. */
export async function signInSilently(auth: Auth): Promise<User> {
  await auth.authStateReady()
  return auth.currentUser ?? (await signInAnonymously(auth)).user
}
