import api from './api';

export const financeService = {
  // Categories
  listCategories: (params) => api.get('/categories/', { params: { page_size: 100, ...params } }).then((r) => r.data),
  createCategory: (payload) => api.post('/categories/', payload).then((r) => r.data),
  updateCategory: (id, payload) => api.patch(`/categories/${id}/`, payload).then((r) => r.data),
  deleteCategory: (id) => api.delete(`/categories/${id}/`).then((r) => r.data),

  // Transactions
  listTransactions: (params) => api.get('/transactions/', { params }).then((r) => r.data),
  createTransaction: (payload) => api.post('/transactions/', payload).then((r) => r.data),
  updateTransaction: (id, payload) => api.patch(`/transactions/${id}/`, payload).then((r) => r.data),
  deleteTransaction: (id) => api.delete(`/transactions/${id}/`).then((r) => r.data),
  exportTransactionsCsv: (params) =>
    api.get('/transactions/export-csv/', { params, responseType: 'blob' }).then((r) => r.data),

  // Dashboard & Analytics
  getDashboard: (params) => api.get('/analytics/dashboard/', { params }).then((r) => r.data),

  // Budgets
  listBudgets: (params) => api.get('/budgets/', { params }).then((r) => r.data),
  createBudget: (payload) => api.post('/budgets/', payload).then((r) => r.data),
  updateBudget: (id, payload) => api.patch(`/budgets/${id}/`, payload).then((r) => r.data),
  deleteBudget: (id) => api.delete(`/budgets/${id}/`).then((r) => r.data),
  getBudgetHistory: () => api.get('/budgets/history/').then((r) => r.data),

  // Savings Goals
  listSavingsGoals: (params) => api.get('/savings/', { params }).then((r) => r.data),
  createSavingsGoal: (payload) => api.post('/savings/', payload).then((r) => r.data),
  updateSavingsGoal: (id, payload) => api.patch(`/savings/${id}/`, payload).then((r) => r.data),
  deleteSavingsGoal: (id) => api.delete(`/savings/${id}/`).then((r) => r.data),
  contributeToGoal: (id, payload) => api.post(`/savings/${id}/contribute/`, payload).then((r) => r.data),

  // Recurring Transactions
  listRecurring: (params) => api.get('/recurring/', { params }).then((r) => r.data),
  createRecurring: (payload) => api.post('/recurring/', payload).then((r) => r.data),
  updateRecurring: (id, payload) => api.patch(`/recurring/${id}/`, payload).then((r) => r.data),
  deleteRecurring: (id) => api.delete(`/recurring/${id}/`).then((r) => r.data),
  pauseRecurring: (id) => api.post(`/recurring/${id}/pause/`).then((r) => r.data),
  resumeRecurring: (id) => api.post(`/recurring/${id}/resume/`).then((r) => r.data),
  runRecurringNow: (id) => api.post(`/recurring/${id}/run-now/`).then((r) => r.data),

  // Analytics Reports & Smart Insights
  getAnalyticsReport: (params) => api.get('/analytics/reports/', { params }).then((r) => r.data),
  getSmartInsights: (params) => api.get('/analytics/insights/', { params }).then((r) => r.data),
  getHealthScore: (params) => api.get('/analytics/health-score/', { params }).then((r) => r.data),
  askNila: (payload) => api.post('/analytics/nila/', payload).then((r) => r.data),

  // Notifications
  listNotifications: (params) => api.get('/notifications/', { params }).then((r) => r.data),
  getUnreadNotificationsCount: () =>
    api.get('/notifications/unread-count/').then((r) => r.data),
  markNotificationRead: (id) =>
    api.post(`/notifications/${id}/mark-read/`).then((r) => r.data),
  markAllNotificationsRead: () =>
    api.post('/notifications/mark-all-read/').then((r) => r.data),
  deleteNotification: (id) => api.delete(`/notifications/${id}/`).then((r) => r.data),
};
