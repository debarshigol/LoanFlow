import { Printer, X } from 'lucide-react';
import type { Repayment } from '../types';

interface ReceiptModalProps {
  receipt: Repayment;
  borrowerName: string;
  loanNumber?: string;
  onClose: () => void;
}

export function ReceiptModal({ receipt, borrowerName, loanNumber, onClose }: ReceiptModalProps) {
  const formatMoney = (n: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(n || 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-900">Digital Receipt</span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-center pb-4 border-b border-dashed border-slate-200">
            <div className="text-xs text-slate-500">{receipt.receipt_number}</div>
            <div className="text-2xl font-semibold text-slate-900 mt-1">
              {formatMoney(receipt.amount)}
            </div>
            <div className="text-xs text-emerald-600 font-medium mt-1">Payment Recorded</div>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Borrower</span>
              <span className="font-medium text-slate-900">{borrowerName}</span>
            </div>
            {loanNumber && (
              <div className="flex justify-between">
                <span className="text-slate-500">Loan</span>
                <span className="font-medium text-slate-900">{loanNumber}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Date</span>
              <span className="font-medium text-slate-900">
                {new Date(receipt.payment_date).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Principal Paid</span>
              <span className="font-medium text-slate-900">
                {formatMoney(receipt.principal_component)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Interest Paid</span>
              <span className="font-medium text-slate-900">
                {formatMoney(receipt.interest_component)}
              </span>
            </div>
            <div className="flex justify-between pt-2.5 border-t border-slate-100">
              <span className="text-slate-500">Running Balance</span>
              <span className="font-semibold text-slate-900">
                {formatMoney(receipt.running_balance)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Collected By</span>
              <span className="font-medium text-slate-900">{receipt.collected_by}</span>
            </div>
            {receipt.notes && (
              <div className="pt-2 text-xs text-slate-500 bg-slate-50 p-2.5 rounded-xl">
                {receipt.notes}
              </div>
            )}
          </div>

          <button
            onClick={() => window.print()}
            className="w-full h-11 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium flex items-center justify-center gap-2 hover:bg-slate-50"
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
