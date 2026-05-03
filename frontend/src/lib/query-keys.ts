export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
  },
  tenant: {
    current: ['tenant', 'current'] as const,
    usage: ['tenant', 'usage'] as const,
  },
  users: {
    all: ['users'] as const,
    list: (filters?: Record<string, unknown>) => [...queryKeys.users.all, 'list', filters] as const,
    detail: (id: string) => [...queryKeys.users.all, 'detail', id] as const,
    permissions: ['users', 'permissions'] as const,
    permissionMetadata: ['users', 'permission-metadata'] as const,
  },
  lenders: {
    all: ['lenders'] as const,
    list: (filters?: Record<string, unknown>) => [...queryKeys.lenders.all, 'list', filters] as const,
    detail: (id: string) => [...queryKeys.lenders.all, 'detail', id] as const,
    paymentMethods: (lenderId: string) => [...queryKeys.lenders.all, 'payment-methods', lenderId] as const,
    paymentInstruction: (lenderId: string) => [...queryKeys.lenders.all, 'payment-instruction', lenderId] as const,
    statusCounts: ['lenders', 'status-counts'] as const,
  },
  loans: {
    all: ['loans'] as const,
    list: (filters?: Record<string, unknown>) => [...queryKeys.loans.all, 'list', filters] as const,
    detail: (id: string) => [...queryKeys.loans.all, 'detail', id] as const,
    repayments: (id: string) => [...queryKeys.loans.all, id, 'repayments'] as const,
    approvals: (id: string) => [...queryKeys.loans.all, id, 'approvals'] as const,
    comments: (id: string) => [...queryKeys.loans.all, id, 'comments'] as const,
    statusCounts: ['loans', 'status-counts'] as const,
  },
  payments: {
    all: ['payments'] as const,
    list: (filters?: Record<string, unknown>) => [...queryKeys.payments.all, 'list', filters] as const,
    pending: ['payments', 'pending'] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    list: (page?: number) => [...queryKeys.notifications.all, 'list', page] as const,
    unreadCount: ['notifications', 'unread-count'] as const,
  },
  tasks: {
    all: ['tasks'] as const,
    list: (filters?: Record<string, unknown>) => [...queryKeys.tasks.all, 'list', filters] as const,
    subtasks: (taskId: string) => [...queryKeys.tasks.all, 'subtasks', taskId] as const,
    comments: (taskId: string) => [...queryKeys.tasks.all, 'comments', taskId] as const,
    attachments: (taskId: string) => [...queryKeys.tasks.all, 'attachments', taskId] as const,
    reminders: (taskId: string) => [...queryKeys.tasks.all, 'reminders', taskId] as const,
    activity: (taskId: string) => [...queryKeys.tasks.all, 'activity', taskId] as const,
  },
  staffGroups: {
    all: ['staff-groups'] as const,
    list: () => [...queryKeys.staffGroups.all, 'list'] as const,
    detail: (id: string) => [...queryKeys.staffGroups.all, 'detail', id] as const,
  },
  dashboard: {
    unified: ['dashboard', 'unified'] as const,
    admin: ['dashboard', 'admin'] as const,
    loanOfficer: ['dashboard', 'loan-officer'] as const,
    finance: ['dashboard', 'finance'] as const,
    staff: ['dashboard', 'staff'] as const,
  },
  auditLogs: {
    all: ['audit-logs'] as const,
    list: (filters?: Record<string, unknown>) => [...queryKeys.auditLogs.all, 'list', filters] as const,
  },
  documents: {
    kyc: (lenderId: string) => ['documents', 'kyc', lenderId] as const,
    loan: (loanId: string) => ['documents', 'loan', loanId] as const,
  },
  importExport: {
    sections: ['import-export', 'sections'] as const,
  },
  billing: {
    all: ['billing'] as const,
    plans: ['billing', 'plans'] as const,
    transactions: (page?: number) => ['billing', 'transactions', page] as const,
  },
  loanProducts: {
    all: ['loan-products'] as const,
    list: (portfolioId: string) => ['loan-products', 'list', portfolioId] as const,
    active: (portfolioId: string) => ['loan-products', 'active', portfolioId] as const,
  },
} as const
