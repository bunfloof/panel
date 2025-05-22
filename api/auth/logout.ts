import http from '@/api/http'

/**
 * Logs the user out of the application by calling the server's logout endpoint.
 * Returns a promise that resolves when the logout is complete.
 */
export default async function logout(): Promise<void> {
  try {
    await http.post('/auth/logout')
    return Promise.resolve()
  } catch (error) {
    console.error('Logout error:', error)
    throw error
  }
}
