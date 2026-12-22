export interface StaffUser {
  id: string;
  user_id: string;
  name: string;
  role: 'admin' | 'worker';
  phone?: string;
}

export interface Borrower {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  photo_url?: string;
  gov_id_type: 'aadhar' | 'pan' | 'voter';
  gov_id_number: string;
  gov_id_url?: string;
  consent_given: boolean;
  status: 'approved' | 'pending_approval' | 'rejected';
  rejection_reason?: string | null;
  onboarded_by: string;
  created_at: string;
}

export interface Loan {
  id: string;
  loan_number: string;
  borrower_id: string;
  principal: number;
  interest_rate: number;
  interest_type: 'simple' | 'compound';
  start_date: string;
  tenure: number;
  frequency: 'daily' | 'weekly' | 'monthly';
  total_interest: number;
  total_payable: number;
  installment_amount: number;
  paid_principal: number;
  paid_interest: number;
  total_paid: number;
  remaining_balance: number;
  status: 'active' | 'closed';
  collateral_type?: string;
  collateral_description?: string;
  collateral_value?: number;
  collateral_photo_url?: string;
  created_by: string;
  created_at: string;
}

export interface Repayment {
  id: string;
  receipt_number: string;
  loan_id: string;
  borrower_id: string;
  amount: number;
  principal_component: number;
  interest_component: number;
  running_balance: number;
  payment_date: string;
  collected_by: string;
  notes?: string;
  created_at: string;
}

export interface VaultDocument {
  id: string;
  loan_id: string;
  borrower_id: string;
  title: string;
  document_type: string;
  signature_data: string;
  signed_by: string;
  signed_at: string;
  pdf_url: string;
  created_at: string;
}

export interface Task {
  id: string;
  title: string;
  borrower_id: string;
  loan_id?: string | null;
  assigned_to: string;
  assigned_by: string;
  due_date?: string | null;
  status: 'pending' | 'completed';
  notes?: string;
  created_at: string;
}

export interface BorrowerPortalData {
  borrower: Borrower;
  loans: Loan[];
  repayments: Repayment[];
  documents: VaultDocument[];
}
