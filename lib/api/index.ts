/**
 * Basic fetch utility for API requests
 */
export async function fetcher<T = any>(url: string): Promise<T> {
  const response = await fetch(url);
  
  if (!response.ok) {
    const error = new Error('An error occurred while fetching the data.');
    throw error;
  }
  
  return response.json();
}

/**
 * Handles HTTP errors and converts them to human-readable messages
 */
export function httpErrorToMessage(error: unknown): string {
  if (typeof error === 'string') {
    return error;
  }
  
  if (error instanceof Error) {
    return error.message;
  }
  
  return 'An unknown error occurred';
} 