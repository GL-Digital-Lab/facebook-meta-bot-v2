import axios from 'axios';
import { auth } from './store.js';

const api = axios.create({ baseURL: '' });

api.interceptors.request.use((cfg) => {
  if (auth.token) cfg.headers.Authorization = `Bearer ${auth.token}`;
  return cfg;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      auth.clear();
      if (!location.hash.startsWith('#/login')) location.hash = '#/login';
    }
    return Promise.reject(err);
  },
);

export default api;
