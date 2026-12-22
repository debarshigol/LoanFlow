import { useState } from 'react';
import { Calendar, FileText, LogOut, Receipt, Wallet } from 'lucide-react';
import type { BorrowerPortalData, Repayment } from '../types';
import { ReceiptModal } from './ReceiptModal';

interface BorrowerPortalProps {
  data: BorrowerPortalData;
  onLogout: () => void;
}

export function BorrowerPortal({ data, onLogout }: BorrowerPortalProps) {
  const { borrower, loans, repayments, documents } = data;
  const [selectedReceipt, setSelectedReceipt] = useState<Repayment | null>(null);

  const activeLoansCount = loans.filter((l) => l.status === 'active').length;
  const cumulative = loans.reduce(
    (acc, l) => ({
      principal: acc.principal + Number(l.principal || 0),
      totalPayable: acc.totalPayable + Number(l.total_payable || 0),
      totalPaid: acc.totalPaid + Number(l.total_paid || 0),
      remaining: acc.remaining + Number(l.remaining_balance || 0)
    }),
    { principal: 0, totalPayable: 0, totalPaid: 0, remaining: 0 }
  );

  const formatMoney = (n: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(n || 0);

  return (
    <div className="min-h-screen bg-slate-50 pb-8">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-slate-900">{borrower.name}</div>
            <div className="text-xs text-slate-500">{borrower.phone}</div>
          </div>
          <button
            onClick={onLogout}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Logout"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-5 space-y-4">
        {loans.length > 0 ? (
          <>
            {/* Cumulative Smart Credit Balance Card */}
            <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium text-slate-300">
                  {loans.length === 1 ? loans[0].loan_number : `${loans.length} Total Loans`}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/15 text-white">
                  {activeLoansCount > 0 ? `${activeLoansCount} Active` : 'Closed'}
                </span>
              </div>

              <div className="text-xs text-slate-300">Total Pending Balance</div>
              <div className="text-3xl font-semibold tracking-tight mt-0.5 mb-5">
                {formatMoney(cumulative.remaining)}
              </div>

              <div className="w-full h-2 bg-white/15 rounded-full overflow-hidden mb-4">
                <div
                  className="h-full bg-emerald-400 rounded-full transition-all"
                  style={{
                    width: `${
                      cumulative.totalPayable > 0
                        ? Math.min(
                            100,
                            Math.round((cumulative.totalPaid / cumulative.totalPayable) * 100)
                          )
                        : 0
                    }%`
                  }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-xs">
                <div>
                  <div className="text-slate-400">Loan Amount</div>
                  <div className="font-medium mt-0.5">{formatMoney(cumulative.principal)}</div>
                </div>
                <div>
                  <div className="text-slate-400">Total Payable</div>
                  <div className="font-medium mt-0.5">{formatMoney(cumulative.totalPayable)}</div>
                </div>
                <div>
                  <div className="text-slate-400">Already Paid</div>
                  <div className="font-medium text-emerald-400 mt-0.5">
                    {formatMoney(cumulative.totalPaid)}
                  </div>
                </div>
              </div>
            </div>

            {/* Individual Loans & Repayment Schedules */}
            <div className="space-y-3">
              {loans.map((loan) => (
                <div
                  key={loan.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">{loan.loan_number}</span>
                    <span className="text-slate-500">
                      Pending: <strong className="text-slate-900">{formatMoney(loan.remaining_balance)}</strong>
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs text-slate-500 capitalize">
                          {loan.frequency} Installment ({loan.tenure}{' '}
                          {loan.frequency === 'monthly'
                            ? 'months'
                            : loan.frequency === 'weekly'
                            ? 'weeks'
                            : 'days'}
                          )
                        </div>
                        <div className="text-base font-semibold text-slate-900">
                          {formatMoney(loan.installment_amount)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-500 capitalize">
                        {loan.interest_type} Interest
                      </div>
                      <div className="text-sm font-medium text-slate-900">
                        {loan.interest_rate}%
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
            <Wallet className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            No active loans found.
          </div>
        )}

        {/* Payment Receipts / Ledger */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">Payment Receipts</span>
            <span className="text-xs text-slate-500">{repayments.length}</span>
          </div>
          {repayments.length === 0 ? (
            <div className="p-5 text-center text-xs text-slate-400">No payments recorded yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {repayments.map((rep) => (
                <button
                  key={rep.id}
                  onClick={() => setSelectedReceipt(rep)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                      <Receipt className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-slate-900">
                        {formatMoney(rep.amount)}
                      </div>
                      <div className="text-xs text-slate-500">
                        {rep.receipt_number} •{' '}
                        {new Date(rep.payment_date).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Balance</div>
                    <div className="text-xs font-medium text-slate-900">
                      {formatMoney(rep.running_balance)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Vault Documents */}
        {documents.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <span className="text-sm font-semibold text-slate-900">Loan Agreements</span>
            </div>
            <div className="divide-y divide-slate-100">
              {documents.map((doc) => (
                <a
                  key={doc.id}
                  href={doc.pdf_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-3 flex items-center justify-between hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="w-4 h-4 text-slate-500" />
                    <div>
                      <div className="text-sm font-medium text-slate-900">{doc.title}</div>
                      <div className="text-xs text-slate-500">
                        Signed {new Date(doc.signed_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-slate-900">View PDF</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </main>

      {selectedReceipt && (
        <ReceiptModal
          receipt={selectedReceipt}
          borrowerName={borrower.name}
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </div>
  );
}
