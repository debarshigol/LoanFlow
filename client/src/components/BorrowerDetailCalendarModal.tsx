import { useMemo, useState } from 'react';
import { Calendar, Check, FileText, Users, X } from 'lucide-react';
import { api } from '../api';
import type { Borrower, Loan, Repayment, StaffUser, VaultDocument } from '../types';

interface BorrowerDetailCalendarModalProps {
  borrower: Borrower;
  loans: Loan[];
  documents?: VaultDocument[];
  user: StaffUser;
  onClose: () => void;
  onPaymentRecorded: (receipt: Repayment, loan: Loan) => Promise<void>;
}

interface InstallmentSlot {
  index: number;
  label: string;
  subLabel: string;
  paid: boolean;
}

export function BorrowerDetailCalendarModal({
  borrower,
  loans,
  documents = [],
  user,
  onClose,
  onPaymentRecorded
}: BorrowerDetailCalendarModalProps) {
  const [selectedLoanId, setSelectedLoanId] = useState<string>(
    () => (loans.find((l) => l.status === 'active') || loans[0])?.id || ''
  );
  const [confirmSlot, setConfirmSlot] = useState<InstallmentSlot | null>(null);
  const [showFullDetails, setShowFullDetails] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const activeLoan = useMemo(
    () => loans.find((l) => l.id === selectedLoanId) || loans[0] || null,
    [loans, selectedLoanId]
  );

  const slots = useMemo<InstallmentSlot[]>(() => {
    if (!activeLoan) return [];
    const start = new Date(`${activeLoan.start_date}T00:00:00`);
    const paidCount =
      activeLoan.status === 'closed'
        ? activeLoan.tenure
        : activeLoan.installment_amount > 0
        ? Math.floor((activeLoan.total_paid + 0.01) / activeLoan.installment_amount)
        : 0;

    return Array.from({ length: activeLoan.tenure }, (_, i) => {
      const d = new Date(start);
      if (activeLoan.frequency === 'daily') {
        d.setDate(start.getDate() + i);
        return {
          index: i,
          label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
          subLabel: d.toLocaleDateString('en-IN', { weekday: 'short' }),
          paid: i < paidCount
        };
      }
      if (activeLoan.frequency === 'weekly') {
        d.setDate(start.getDate() + i * 7);
        return {
          index: i,
          label: `Week ${i + 1}`,
          subLabel: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
          paid: i < paidCount
        };
      }
      // Monthly
      d.setMonth(start.getMonth() + i);
      return {
        index: i,
        label: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
        subLabel: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        paid: i < paidCount
      };
    });
  }, [activeLoan]);

  const formatMoney = (n: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(n || 0);

  async function handleConfirmMarkDone() {
    if (!activeLoan || !confirmSlot) return;
    setError('');
    setSubmitting(true);
    try {
      const payAmt = Math.min(activeLoan.installment_amount, activeLoan.remaining_balance);
      const { receipt, loan } = await api.recordRepayment({
        loan_id: activeLoan.id,
        amount: payAmt,
        collected_by: user.user_id,
        notes: `Installment: ${confirmSlot.label}`
      });
      setConfirmSlot(null);
      await onPaymentRecorded(receipt, loan);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to mark installment');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-xl max-h-[92vh] bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-900">Borrower Details</span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Borrower Profile Header */}
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3 min-w-0">
              {borrower.photo_url ? (
                <img
                  src={borrower.photo_url}
                  alt={borrower.name}
                  className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                  <Users className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {borrower.name}
                </div>
                <div className="text-xs text-slate-500">
                  {borrower.phone} • {borrower.email}
                </div>
                <div className="text-xs text-slate-400 truncate">
                  {borrower.gov_id_type.toUpperCase()}: {borrower.gov_id_number} •{' '}
                  {borrower.address}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowFullDetails(true)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                View Details
              </button>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${
                  borrower.status === 'approved'
                    ? 'bg-emerald-50 text-emerald-700'
                    : borrower.status === 'pending_approval'
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                {borrower.status === 'pending_approval' ? 'Pending' : borrower.status}
              </span>
            </div>
          </div>

          {loans.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
              No loans found for this borrower.
            </div>
          ) : (
            activeLoan && (
              <div className="space-y-4">
                {loans.length > 1 && (
                  <select
                    value={activeLoan.id}
                    onChange={(e) => setSelectedLoanId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    {loans.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.loan_number} — {formatMoney(l.principal)} ({l.frequency})
                      </option>
                    ))}
                  </select>
                )}

                {/* Loan Summary */}
                <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div>
                    <div className="text-slate-500">Total Payable</div>
                    <div className="font-semibold text-slate-900">
                      {formatMoney(activeLoan.total_payable)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Paid</div>
                    <div className="font-semibold text-emerald-600">
                      {formatMoney(activeLoan.total_paid)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Pending</div>
                    <div className="font-semibold text-slate-900">
                      {formatMoney(activeLoan.remaining_balance)}
                    </div>
                  </div>
                </div>

                {/* Installment Calendar / Month-wise View */}
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 capitalize">
                      <Calendar className="w-4 h-4 text-slate-500" />
                      {activeLoan.frequency} Installment Calendar (
                      {formatMoney(activeLoan.installment_amount)})
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Tap unpaid to mark done
                    </span>
                  </div>

                  <div
                    className={
                      activeLoan.frequency === 'daily'
                        ? 'grid grid-cols-4 sm:grid-cols-7 gap-2'
                        : 'grid grid-cols-2 sm:grid-cols-3 gap-2.5'
                    }
                  >
                    {slots.map((slot) => (
                      <button
                        key={slot.index}
                        type="button"
                        disabled={slot.paid || activeLoan.status === 'closed'}
                        onClick={() => {
                          setError('');
                          setConfirmSlot(slot);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-colors ${
                          slot.paid
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-white border-slate-200 hover:border-slate-900 text-slate-900'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-medium truncate">{slot.label}</span>
                          {slot.paid && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {slot.paid ? 'Done' : slot.subLabel}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      </div>

      {/* Broader Full Details Modal */}
      {showFullDetails && (
        <div className="fixed inset-0 z-60 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-3xl max-h-[92vh] bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">
                {borrower.name} — Full Profile & Files
              </span>
              <button
                onClick={() => setShowFullDetails(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-6">
              {/* Onboarding Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs">
                  <div className="text-xs font-semibold text-slate-900 pb-2 border-b border-slate-100">
                    Onboarding Details
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Full Name</span>
                    <span className="font-medium text-slate-900">{borrower.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Phone</span>
                    <span className="font-medium text-slate-900">{borrower.phone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Email</span>
                    <span className="font-medium text-slate-900">{borrower.email}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500 shrink-0">Address</span>
                    <span className="font-medium text-slate-900 text-right">{borrower.address}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">
                      Gov ID ({borrower.gov_id_type.toUpperCase()})
                    </span>
                    <span className="font-medium text-slate-900">{borrower.gov_id_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Data Consent</span>
                    <span className="font-medium text-slate-900">
                      {borrower.consent_given ? 'Accepted' : 'Not Accepted'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Onboarded By</span>
                    <span className="font-medium text-slate-900">{borrower.onboarded_by}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Status</span>
                    <span className="font-medium text-slate-900 capitalize">
                      {borrower.status.replace('_', ' ')}
                    </span>
                  </div>
                  {borrower.rejection_reason && (
                    <div className="p-2 rounded-lg bg-red-50 text-red-700 text-[11px]">
                      {borrower.rejection_reason}
                    </div>
                  )}
                </div>

                {/* Uploaded Onboarding Files & Images */}
                <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-900 pb-2 border-b border-slate-100">
                    Submitted Photos & Documents
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="border border-slate-200 rounded-xl p-2.5 space-y-2">
                      <div className="text-[11px] font-medium text-slate-500">Borrower Photo</div>
                      {borrower.photo_url ? (
                        <>
                          <img
                            src={borrower.photo_url}
                            alt={borrower.name}
                            className="w-full h-28 object-cover rounded-lg border border-slate-100"
                          />
                          <a
                            href={borrower.photo_url}
                            target="_blank"
                            rel="noreferrer"
                            className="block text-[11px] font-medium text-slate-900 underline"
                          >
                            Open Full Image
                          </a>
                        </>
                      ) : (
                        <div className="h-28 rounded-lg bg-slate-50 flex items-center justify-center text-[11px] text-slate-400">
                          No photo
                        </div>
                      )}
                    </div>

                    <div className="border border-slate-200 rounded-xl p-2.5 space-y-2">
                      <div className="text-[11px] font-medium text-slate-500">
                        {borrower.gov_id_type.toUpperCase()} Document
                      </div>
                      {borrower.gov_id_url ? (
                        <>
                          {borrower.gov_id_url.toLowerCase().endsWith('.pdf') ? (
                            <div className="h-28 rounded-lg bg-slate-50 flex flex-col items-center justify-center text-slate-500">
                              <FileText className="w-6 h-6 mb-1" />
                              <span className="text-[11px]">PDF File</span>
                            </div>
                          ) : (
                            <img
                              src={borrower.gov_id_url}
                              alt="Government ID"
                              className="w-full h-28 object-cover rounded-lg border border-slate-100"
                            />
                          )}
                          <a
                            href={borrower.gov_id_url}
                            target="_blank"
                            rel="noreferrer"
                            className="block text-[11px] font-medium text-slate-900 underline"
                          >
                            Open Document
                          </a>
                        </>
                      ) : (
                        <div className="h-28 rounded-lg bg-slate-50 flex items-center justify-center text-[11px] text-slate-400">
                          No file
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Borrowing & Loan Details */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">
                    Borrowing & Loan Details
                  </span>
                  <span className="text-xs text-slate-500">{loans.length}</span>
                </div>
                {loans.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-400">
                    No loans created for this borrower yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {loans.map((l) => (
                      <div key={l.id} className="p-4 space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900">
                            {l.loan_number} • Start: {l.start_date}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                              l.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {l.status}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100">
                          <div>
                            <div className="text-slate-500">Borrowing Amount</div>
                            <div className="font-semibold text-slate-900">
                              {formatMoney(l.principal)}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Interest ({l.interest_rate}%)</div>
                            <div className="font-semibold text-slate-900 capitalize">
                              {formatMoney(l.total_interest)} ({l.interest_type})
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Total Payable</div>
                            <div className="font-semibold text-slate-900">
                              {formatMoney(l.total_payable)}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Remaining Balance</div>
                            <div className="font-semibold text-slate-900">
                              {formatMoney(l.remaining_balance)}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                          <span className="capitalize">
                            Schedule: {l.tenure} {l.frequency} installments of{' '}
                            {formatMoney(l.installment_amount)}
                          </span>
                          <span>
                            Collateral: {l.collateral_type || 'None'}{' '}
                            {l.collateral_description ? `(${l.collateral_description})` : ''} —{' '}
                            {formatMoney(l.collateral_value || 0)}
                          </span>
                        </div>
                        {l.collateral_photo_url && (
                          <div className="flex items-center gap-3 pt-1">
                            <img
                              src={l.collateral_photo_url}
                              alt="Collateral"
                              className="w-16 h-16 rounded-lg object-cover border border-slate-200"
                            />
                            <a
                              href={l.collateral_photo_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] font-medium text-slate-900 underline"
                            >
                              View Collateral Photo
                            </a>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Vault Documents */}
              {documents.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100">
                    <span className="text-xs font-semibold text-slate-900">
                      Signed Agreements (Vault)
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {documents.map((d) => (
                      <a
                        key={d.id}
                        href={d.pdf_url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-3.5 flex items-center justify-between text-xs hover:bg-slate-50"
                      >
                        <div>
                          <div className="font-medium text-slate-900">{d.title}</div>
                          <div className="text-slate-500">
                            Signed by {d.signed_by} • {new Date(d.signed_at).toLocaleDateString()}
                          </div>
                        </div>
                        <span className="font-medium text-slate-900 underline">Open PDF</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog: "Are you sure?" */}
      {confirmSlot && activeLoan && (
        <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="text-sm font-semibold text-slate-900">Are you sure?</div>
            <div className="text-xs text-slate-600">
              Mark <strong>{confirmSlot.label}</strong> installment (
              <strong>
                {formatMoney(Math.min(activeLoan.installment_amount, activeLoan.remaining_balance))}
              </strong>
              ) as done for {borrower.name}?
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmSlot(null)}
                disabled={submitting}
                className="h-10 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmMarkDone}
                disabled={submitting}
                className="h-10 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Yes, Mark Done'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
