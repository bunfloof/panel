import http from '@/api/http'

export interface LoginResponse {
  complete: boolean
  intended?: string
  confirmationToken?: string
}

export interface LoginData {
  username: string
  password: string
  recaptchaData?: string | null
}

export default async function login({
  username,
  password,
  recaptchaData,
}: LoginData): Promise<LoginResponse> {
  try {
    // First fetch CSRF cookie
    await http.get('/sanctum/csrf-cookie')

    const response = await http.post('/auth/login', {
      user: username,
      password,
      'g-recaptcha-response': recaptchaData,
    })

    if (!(response.data instanceof Object)) {
      throw new Error('An error occurred while processing the login request.')
    }

    return {
      complete: response.data.data.complete,
      intended: response.data.data.intended || undefined,
      confirmationToken: response.data.data.confirmation_token || undefined,
    }
  } catch (error) {
    console.error('Login API error:', error)
    throw error
  }
}
