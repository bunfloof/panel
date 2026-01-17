import http from '@/api/http'

/**
 * Clears all client-side storage that we can access.
 * Note: HttpOnly cookies like pterodactyl_session cannot be cleared from JS.
 */
function clearClientStorage(): void {
  // Clear localStorage
  try {
    localStorage.clear()
  } catch (e) {
    // Ignore errors (e.g., if localStorage is disabled)
  }

  // Clear sessionStorage
  try {
    sessionStorage.clear()
  } catch (e) {
    // Ignore errors
  }

  // Clear any non-HttpOnly cookies we can access
  const cookies = document.cookie.split(';')
  for (const cookie of cookies) {
    const cookieName = cookie.split('=')[0].trim()
    document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`
    document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/app`
  }
}

/**
 * Logs the user out by calling the server's logout endpoint.
 * Also clears client-side storage to help ensure clean logout.
 */
export default async function logout(): Promise<void> {
  try {
    await http.post('/auth/logout')
  } catch (error) {
    console.error('Logout request error:', error)
  }

  // Clear client storage after the API call
  clearClientStorage()
}
