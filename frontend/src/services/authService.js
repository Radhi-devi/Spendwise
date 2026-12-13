import api from './api';

export const authService = {
  register: (payload) => api.post('/auth/register/', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login/', payload).then((r) => r.data),
  logout: (refresh) => api.post('/auth/logout/', { refresh }).then((r) => r.data),
  getMe: () => api.get('/auth/me/').then((r) => r.data),
  updateMe: (payload) => api.patch('/auth/me/', payload).then((r) => r.data),
  changePassword: (payload) => api.post('/auth/change-password/', payload).then((r) => r.data),
  requestPasswordReset: (email) =>
    api.post('/auth/password-reset/', { email }).then((r) => r.data),
  confirmPasswordReset: (payload) =>
    api.post('/auth/password-reset/confirm/', payload).then((r) => r.data),

  listAccounts: (params) => api.get('/accounts/', { params }).then((r) => r.data),
  createAccount: (payload) => api.post('/accounts/', payload).then((r) => r.data),
  updateAccount: (id, payload) => api.patch(`/accounts/${id}/`, payload).then((r) => r.data),
  deleteAccount: (id) => api.delete(`/accounts/${id}/`).then((r) => r.data),
};
