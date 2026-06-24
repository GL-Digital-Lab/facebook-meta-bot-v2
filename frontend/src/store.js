import { reactive } from 'vue';

const saved = JSON.parse(localStorage.getItem('auth') || 'null');

export const auth = reactive({
  token: saved?.token || null,
  user: saved?.user || null,
  isAuthed() {
    return Boolean(this.token);
  },
  set(token, user) {
    this.token = token;
    this.user = user;
    localStorage.setItem('auth', JSON.stringify({ token, user }));
  },
  clear() {
    this.token = null;
    this.user = null;
    localStorage.removeItem('auth');
  },
});
