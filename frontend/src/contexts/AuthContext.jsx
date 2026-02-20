import { create } from 'zustand';

export const useAuthStore = create((set, get) => ({
  user: null,
  role: null,
  isAuthenticated: false,
  isLoading: true,

  init: () => {
    const token = localStorage.getItem('access_token');
    const role = localStorage.getItem('role');
    const userId = localStorage.getItem('user_id');
    if (token && role) {
      set({ isAuthenticated: true, role, user: { id: userId }, isLoading: false });
    } else {
      set({ isLoading: false });
    }
  },

  login: ({ access_token, refresh_token, role, user_id }) => {
    localStorage.setItem('access_token', access_token);
    localStorage.setItem('refresh_token', refresh_token);
    localStorage.setItem('role', role);
    localStorage.setItem('user_id', user_id);
    set({ isAuthenticated: true, role, user: { id: user_id } });
  },

  logout: () => {
    localStorage.clear();
    set({ isAuthenticated: false, role: null, user: null });
  },
}));
