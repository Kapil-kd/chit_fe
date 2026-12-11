import axios from 'axios';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 60000 }); // a free server that has gone to sleep takes a while to answer

export function errorMessage(error) {
  return error.response?.data?.error || 'Cannot reach the server. Check that the API is running.';
}
