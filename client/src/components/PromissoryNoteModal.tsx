import { useEffect, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Check, Eraser, Printer, X } from 'lucide-react';
import { api } from '../api';
import type { Borrower, Loan, VaultDocument } from '../types';

interface PromissoryNoteModalProps {
  loan: Loan;
  borrower: Borrower;
  onClose: () => void;
  onSaved: (doc: VaultDocument) => void;
}

export function PromissoryNoteModal({
  loan,
  borrower,
  onClose,
  onSaved
}: PromissoryNoteModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
  }, []);

  function getPoint(e: React.MouseEvent | React.TouchEvent) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height
    };
  }

  function startDraw(e: React.MouseEvent | React.TouchEvent) {
    e.preventDefault();
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasSignature(true);
  }

  function draw(e: React.MouseEvent | React.TouchEvent) {
    if (!isDrawing) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function endDraw() {
    setIsDrawing(false);
  }

  function clearSignature() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  }

  async function handleSaveToVault() {
    if (!hasSignature || !canvasRef.current) {
      setError('Please draw e-signature before saving to vault');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const signatureData = canvasRef.current.toDataURL('image/png');
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });

      // Leave top space suitable for stamp duty paper
      let y = 120;
      doc.setFontSize(16);
      doc.text('PROMISSORY NOTE & LOAN AGREEMENT', 40, y);
      y += 28;

      doc.setFontSize(10);
      const lines = [
        `Loan Number: ${loan.loan_number}`,
        `Date: ${loan.start_date}`,
        `Borrower Name: ${borrower.name}`,
        `Mobile: ${borrower.phone}   |   Gov ID (${borrower.gov_id_type.toUpperCase()}): ${borrower.gov_id_number}`,
        `Address: ${borrower.address}`,
        '',
        `Principal Amount: INR ${loan.principal.toLocaleString('en-IN')}`,
        `Interest: ${loan.interest_rate}% (${loan.interest_type.toUpperCase()})`,
        `Total Interest: INR ${loan.total_interest.toLocaleString('en-IN')}`,
        `Total Payable: INR ${loan.total_payable.toLocaleString('en-IN')}`,
        `Repayment Schedule: ${loan.tenure} ${loan.frequency} installments of INR ${loan.installment_amount.toLocaleString('en-IN')}`,
        '',
        `Collateral: ${loan.collateral_type || 'None'} - ${loan.collateral_description || 'N/A'} (Est. Value: INR ${Number(loan.collateral_value || 0).toLocaleString('en-IN')})`,
        '',
        `I, ${borrower.name}, unconditionally promise to pay the Lender the sum of INR ${loan.total_payable.toLocaleString('en-IN')}`,
        `according to the ${loan.frequency} repayment schedule stated above.`
      ];

      lines.forEach((line) => {
        const split = doc.splitTextToSize(line, 515);
        doc.text(split, 40, y);
        y += split.length * 15;
      });

      y += 20;
      doc.text('Borrower E-Signature:', 40, y);
      doc.addImage(signatureData, 'PNG', 40, y + 10, 180, 60);
      doc.text(`Signed on: ${new Date().toLocaleString()}`, 40, y + 85);

      const pdfBase64 = doc.output('datauristring');
      const saved = await api.saveToVault({
        loan_id: loan.id,
        borrower_id: borrower.id,
        title: `Promissory Note - ${loan.loan_number}`,
        signature_data: signatureData,
        signed_by: borrower.name,
        pdf_base64: pdfBase64
      });

      onSaved(saved);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save PDF to vault');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl max-h-[92vh] bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-900">
            Promissory Note — {loan.loan_number}
          </span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Printable Stamp Duty Paper Layout */}
          <div
            id="stamp-paper-print"
            className="border border-slate-200 rounded-xl p-5 bg-slate-50/50 text-xs text-slate-800 space-y-3 leading-relaxed"
          >
            <div className="text-center font-semibold text-sm text-slate-900">
              PROMISSORY NOTE & LOAN AGREEMENT
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200">
              <div>
                <span className="text-slate-500">Loan No:</span> {loan.loan_number}
              </div>
              <div>
                <span className="text-slate-500">Start Date:</span> {loan.start_date}
              </div>
              <div>
                <span className="text-slate-500">Borrower:</span> {borrower.name}
              </div>
              <div>
                <span className="text-slate-500">Phone:</span> {borrower.phone}
              </div>
              <div className="col-span-2">
                <span className="text-slate-500">
                  Gov ID ({borrower.gov_id_type.toUpperCase()}):
                </span>{' '}
                {borrower.gov_id_number}
              </div>
              <div className="col-span-2">
                <span className="text-slate-500">Address:</span> {borrower.address}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200">
              <div>
                <span className="text-slate-500">Principal:</span> ₹{loan.principal.toLocaleString('en-IN')}
              </div>
              <div>
                <span className="text-slate-500">Interest:</span> {loan.interest_rate}% ({loan.interest_type})
              </div>
              <div>
                <span className="text-slate-500">Total Payable:</span> ₹{loan.total_payable.toLocaleString('en-IN')}
              </div>
              <div>
                <span className="text-slate-500">Installment:</span> ₹{loan.installment_amount.toLocaleString('en-IN')} / {loan.frequency}
              </div>
              <div className="col-span-2">
                <span className="text-slate-500">Collateral:</span>{' '}
                {loan.collateral_type || 'None'} — {loan.collateral_description || 'N/A'} (₹
                {Number(loan.collateral_value || 0).toLocaleString('en-IN')})
              </div>
            </div>

            <p className="pt-2 border-t border-slate-200">
              I, <strong>{borrower.name}</strong>, unconditionally promise to pay the Lender the
              total sum of <strong>₹{loan.total_payable.toLocaleString('en-IN')}</strong> in{' '}
              {loan.tenure} {loan.frequency} installments of ₹
              {loan.installment_amount.toLocaleString('en-IN')} each, starting {loan.start_date}.
            </p>
          </div>

          {/* E-Sign Pad */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-700">Borrower E-Signature</label>
              <button
                type="button"
                onClick={clearSignature}
                className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1"
              >
                <Eraser className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={560}
              height={140}
              onMouseDown={startDraw}
              onMouseMove={draw}
              onMouseUp={endDraw}
              onMouseLeave={endDraw}
              onTouchStart={startDraw}
              onTouchMove={draw}
              onTouchEnd={endDraw}
              className="w-full h-32 border border-slate-300 rounded-xl bg-white touch-none cursor-crosshair"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-11 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium flex items-center justify-center gap-2 hover:bg-slate-50"
            >
              <Printer className="w-4 h-4" />
              Print on Stamp Paper
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveToVault}
              className="h-11 rounded-xl bg-slate-900 text-white text-sm font-medium flex items-center justify-center gap-2 hover:bg-slate-800 disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Saving PDF...' : 'E-Sign & Save to Vault'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
