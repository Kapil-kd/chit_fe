import axios from 'axios';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 15000 });

export function errorMessage(error) {
  return error.response?.data?.error || 'Cannot reach the server. Check that the API is running.';
}
