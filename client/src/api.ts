import type {
  StaffUser,
  Borrower,
  Loan,
  Repayment,
  VaultDocument,
  Task,
  BorrowerPortalData
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data as T;
}

export const api = {
  staffLogin: (user_id: string, password: string) =>
    request<StaffUser>('/api/auth/staff-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id, password })
    }),

  borrowerLogin: (phone: string) =>
    request<BorrowerPortalData>('/api/auth/borrower-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone })
    }),

  getStaff: () => request<StaffUser[]>('/api/staff'),

  createStaff: (payload: { user_id: string; password: string; name: string; phone?: string }) =>
    request<StaffUser>('/api/staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }),

  getBorrowers: () => request<Borrower[]>('/api/borrowers'),

  onboardBorrower: async (formData: FormData) => {
    const res = await fetch('/api/borrowers/onboard', { method: 'POST', body: formData });
    const data = await res.json();
    if (!res.ok) {
      return {
        borrower: undefined,
        status: 'rejected' as const,
        errors: (data.errors as string[]) || [data.error || 'Validation failed']
      };
    }
    return data as {
      borrower: Borrower;
      status: 'approved' | 'pending_approval' | 'rejected';
      errors: string[];
    };
  },

  updateBorrowerStatus: (
    id: string,
    status: 'approved' | 'rejected',
    rejection_reason?: string
  ) =>
    request<Borrower>(`/api/borrowers/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, rejection_reason })
    }),

  getLoans: () => request<Loan[]>('/api/loans'),

  createLoan: (formData: FormData) =>
    request<Loan>('/api/loans', { method: 'POST', body: formData }),

  getVault: () => request<VaultDocument[]>('/api/vault'),

  saveToVault: (payload: {
    loan_id: string;
    borrower_id: string;
    title: string;
    signature_data: string;
    signed_by: string;
    pdf_base64: string;
  }) =>
    request<VaultDocument>('/api/vault', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }),

  getRepayments: () => request<Repayment[]>('/api/repayments'),

  recordRepayment: (payload: {
    loan_id: string;
    amount: number;
    collected_by: string;
    notes?: string;
  }) =>
    request<{ receipt: Repayment; loan: Loan }>('/api/repayments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }),

  getTasks: () => request<Task[]>('/api/tasks'),

  createTask: (payload: {
    title: string;
    borrower_id: string;
    loan_id?: string;
    assigned_to: string;
    assigned_by: string;
    due_date?: string;
    notes?: string;
  }) =>
    request<Task>('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }),

  updateTaskStatus: (id: string, status: 'pending' | 'completed') =>
    request<Task>(`/api/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    })
};
