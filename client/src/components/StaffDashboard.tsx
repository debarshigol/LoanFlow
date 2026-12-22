import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  FileCheck,
  FileText,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Receipt,
  Search,
  UserPlus,
  Users,
  Wallet,
  XCircle
} from 'lucide-react';
import { api } from '../api';
import type {
  Borrower,
  Loan,
  Repayment,
  StaffUser,
  Task,
  VaultDocument
} from '../types';
import { BorrowerDetailCalendarModal } from './BorrowerDetailCalendarModal';
import { PromissoryNoteModal } from './PromissoryNoteModal';
import { ReceiptModal } from './ReceiptModal';

interface StaffDashboardProps {
  user: StaffUser;
  onLogout: () => void;
}

type TabKey = 'overview' | 'onboarding' | 'borrowers' | 'loans' | 'docs' | 'collect' | 'repayments' | 'tasks';

export function StaffDashboard({ user, onLogout }: StaffDashboardProps) {
  const [tab, setTab] = useState<TabKey>('overview');
  const [borrowers, setBorrowers] = useState<Borrower[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [repayments, setRepayments] = useState<Repayment[]>([]);
  const [vaultDocs, setVaultDocs] = useState<VaultDocument[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [staffList, setStaffList] = useState<StaffUser[]>([]);

  // Modals
  const [noteModal, setNoteModal] = useState<{ loan: Loan; borrower: Borrower } | null>(null);
  const [receiptModal, setReceiptModal] = useState<{
    receipt: Repayment;
    borrowerName: string;
    loanNumber?: string;
  } | null>(null);
  const [selectedBorrower, setSelectedBorrower] = useState<Borrower | null>(null);
  const [borrowerPhoneSearch, setBorrowerPhoneSearch] = useState('');
  const [borrowerSearchError, setBorrowerSearchError] = useState('');
  const [ledgerPhoneSearch, setLedgerPhoneSearch] = useState('');
  const [ledgerBorrowerId, setLedgerBorrowerId] = useState('');
  const [ledgerSearchError, setLedgerSearchError] = useState('');
  const [collectPhoneSearch, setCollectPhoneSearch] = useState('');
  const [collectBorrowerId, setCollectBorrowerId] = useState('');
  const [collectSearchError, setCollectSearchError] = useState('');
  const [collectSelectedSlot, setCollectSelectedSlot] = useState<string>('');
  const [showPendingModal, setShowPendingModal] = useState(false);
  const [chartPeriod, setChartPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [selectedCollectionDate, setSelectedCollectionDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  });
  const [approvalConfirm, setApprovalConfirm] = useState<{
    borrower: Borrower;
    action: 'approved' | 'rejected';
  } | null>(null);
  const [approvalLoading, setApprovalLoading] = useState(false);

  // Onboarding form state
  const [obName, setObName] = useState('');
  const [obPhone, setObPhone] = useState('');
  const [obEmail, setObEmail] = useState('');
  const [obAddress, setObAddress] = useState('');
  const [obGovType, setObGovType] = useState<'aadhar' | 'pan' | 'voter'>('aadhar');
  const [obGovNumber, setObGovNumber] = useState('');
  const [obPhoto, setObPhoto] = useState<File | null>(null);
  const [obGovFile, setObGovFile] = useState<File | null>(null);
  const [obPhotoProgress, setObPhotoProgress] = useState(0);
  const [obGovProgress, setObGovProgress] = useState(0);
  const [obConsent, setObConsent] = useState(false);
  const [obResult, setObResult] = useState<{
    status: 'approved' | 'pending_approval' | 'rejected';
    errors: string[];
    borrower?: Borrower;
  } | null>(null);
  const [obLoading, setObLoading] = useState(false);

  // Loan form state
  const [lnBorrowerId, setLnBorrowerId] = useState('');
  const [lnPhoneSearch, setLnPhoneSearch] = useState('');
  const [lnBorrowerLookupError, setLnBorrowerLookupError] = useState('');
  const [lnPrincipal, setLnPrincipal] = useState('');
  const [lnRate, setLnRate] = useState('');
  const [lnInterestType, setLnInterestType] = useState<'simple' | 'compound'>('simple');
  const [lnStartDate, setLnStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [lnTenure, setLnTenure] = useState('');
  const [lnFrequency, setLnFrequency] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [lnColType, setLnColType] = useState('No Collateral');
  const [lnColDesc, setLnColDesc] = useState('');
  const [lnColValue, setLnColValue] = useState('');
  const [lnColPhoto, setLnColPhoto] = useState<File | null>(null);
  const [lnColPhotoProgress, setLnColPhotoProgress] = useState(0);
  const [lnLoading, setLnLoading] = useState(false);
  const [lnError, setLnError] = useState('');
  const [loanConfirmOpen, setLoanConfirmOpen] = useState(false);
  const [loanSuccessScreen, setLoanSuccessScreen] = useState(false);
  const [onboardSuccessScreen, setOnboardSuccessScreen] = useState<
    'approved' | 'pending_approval' | null
  >(null);

  // Repayment form state
  const [repLoanId, setRepLoanId] = useState('');
  const [repAmount, setRepAmount] = useState('');
  const [repNotes, setRepNotes] = useState('');
  const [repLoading, setRepLoading] = useState(false);
  const [repError, setRepError] = useState('');

  // Worker form state
  const [newWorkerId, setNewWorkerId] = useState('');
  const [newWorkerName, setNewWorkerName] = useState('');
  const [newWorkerPass, setNewWorkerPass] = useState('');
  const [newWorkerPhone, setNewWorkerPhone] = useState('');
  const [workerError, setWorkerError] = useState('');
  const [workerSuccess, setWorkerSuccess] = useState('');

  async function loadAll() {
    const [b, l, r, v, t, s] = await Promise.all([
      api.getBorrowers(),
      api.getLoans(),
      api.getRepayments(),
      api.getVault(),
      api.getTasks(),
      api.getStaff()
    ]);
    setBorrowers(b);
    setLoans(l);
    setRepayments(r);
    setVaultDocs(v);
    setTasks(t);
    setStaffList(s);
  }

  useEffect(() => {
    loadAll();
  }, []);

  const borrowerMap = useMemo(() => {
    const map = new Map<string, Borrower>();
    borrowers.forEach((b) => map.set(b.id, b));
    return map;
  }, [borrowers]);

  const loanMap = useMemo(() => {
    const map = new Map<string, Loan>();
    loans.forEach((l) => map.set(l.id, l));
    return map;
  }, [loans]);

  const scopedBorrowerIds = useMemo(() => {
    if (user.role === 'admin') return null;
    const ids = new Set<string>();
    borrowers.forEach((b) => {
      if (b.onboarded_by === user.user_id) ids.add(b.id);
    });
    tasks.forEach((t) => {
      if (t.assigned_to === user.user_id && t.borrower_id) ids.add(t.borrower_id);
    });
    loans.forEach((l) => {
      if (l.created_by === user.user_id) ids.add(l.borrower_id);
    });
    return ids;
  }, [user.role, user.user_id, borrowers, tasks, loans]);

  const scopedBorrowers = useMemo(
    () =>
      scopedBorrowerIds
        ? borrowers.filter((b) => scopedBorrowerIds.has(b.id))
        : borrowers,
    [borrowers, scopedBorrowerIds]
  );

  const scopedLoans = useMemo(
    () =>
      scopedBorrowerIds
        ? loans.filter((l) => scopedBorrowerIds.has(l.borrower_id))
        : loans,
    [loans, scopedBorrowerIds]
  );

  const scopedRepayments = useMemo(
    () =>
      scopedBorrowerIds
        ? repayments.filter((r) => scopedBorrowerIds.has(r.borrower_id))
        : repayments,
    [repayments, scopedBorrowerIds]
  );

  const scopedVaultDocs = useMemo(
    () =>
      scopedBorrowerIds
        ? vaultDocs.filter((d) => scopedBorrowerIds.has(d.borrower_id))
        : vaultDocs,
    [vaultDocs, scopedBorrowerIds]
  );

  const approvedBorrowers = useMemo(
    () => scopedBorrowers.filter((b) => b.status === 'approved'),
    [scopedBorrowers]
  );

  const activeLoans = useMemo(() => scopedLoans.filter((l) => l.status === 'active'), [scopedLoans]);
  const workers = useMemo(() => staffList.filter((s) => s.role === 'worker'), [staffList]);

  const pendingApprovalBorrowers = useMemo(
    () => borrowers.filter((b) => b.status === 'pending_approval'),
    [borrowers]
  );

  const onboardingStats = useMemo(() => {
    const mine =
      user.role === 'admin'
        ? borrowers
        : borrowers.filter((b) => b.onboarded_by === user.user_id);
    const totalOnboarded = mine.filter((b) => b.status !== 'rejected').length;
    const pendingList = mine.filter((b) => b.status === 'pending_approval');
    return { totalOnboarded, pendingList };
  }, [borrowers, user.role, user.user_id]);

  const kpis = useMemo(() => {
    const disbursed = scopedLoans.reduce((acc, l) => acc + Number(l.principal), 0);
    const collected = scopedLoans.reduce((acc, l) => acc + Number(l.total_paid), 0);
    const pending = scopedLoans.reduce((acc, l) => acc + Number(l.remaining_balance), 0);
    return { disbursed, collected, pending, activeCount: activeLoans.length };
  }, [scopedLoans, activeLoans]);

  const staffNameMap = useMemo(() => {
    const map = new Map<string, string>();
    staffList.forEach((s) => map.set(s.user_id, s.name));
    return map;
  }, [staffList]);

  const adminDailyWorkerCollections = useMemo(() => {
    const workerIds = new Set(workers.map((w) => w.user_id));
    const groups = new Map<
      string,
      { dateKey: string; workerId: string; workerName: string; count: number; total: number }
    >();

    repayments.forEach((r) => {
      if (!workerIds.has(r.collected_by)) return;
      const d = new Date(r.payment_date);
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      if (dateKey !== selectedCollectionDate) return;
      const existing = groups.get(r.collected_by);
      if (existing) {
        existing.count += 1;
        existing.total = Math.round((existing.total + Number(r.amount)) * 100) / 100;
      } else {
        groups.set(r.collected_by, {
          dateKey,
          workerId: r.collected_by,
          workerName: staffNameMap.get(r.collected_by) || r.collected_by,
          count: 1,
          total: Math.round(Number(r.amount) * 100) / 100
        });
      }
    });

    return Array.from(groups.values()).sort((a, b) => b.total - a.total);
  }, [repayments, workers, staffNameMap, selectedCollectionDate]);

  const workerCollectionStats = useMemo(() => {
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    weekAgo.setHours(0, 0, 0, 0);

    let todayTotal = 0;
    let weekTotal = 0;
    const byDay = new Map<string, { dateKey: string; count: number; total: number }>();

    repayments
      .filter((r) => r.collected_by === user.user_id)
      .forEach((r) => {
        const d = new Date(r.payment_date);
        const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
        const amt = Number(r.amount);
        if (dateKey === todayKey) todayTotal += amt;
        if (d >= weekAgo) weekTotal += amt;

        const prev = byDay.get(dateKey);
        if (prev) {
          prev.count += 1;
          prev.total = Math.round((prev.total + amt) * 100) / 100;
        } else {
          byDay.set(dateKey, { dateKey, count: 1, total: Math.round(amt * 100) / 100 });
        }
      });

    return {
      todayTotal: Math.round(todayTotal * 100) / 100,
      weekTotal: Math.round(weekTotal * 100) / 100,
      dailyList: Array.from(byDay.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    };
  }, [repayments, user.user_id]);

  const adminChartData = useMemo(() => {
    const now = new Date();
    const buckets: { key: string; label: string; total: number }[] = [];

    if (chartPeriod === 'daily') {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
        buckets.push({
          key,
          label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
          total: 0
        });
      }
      const map = new Map(buckets.map((b) => [b.key, b]));
      repayments.forEach((r) => {
        const d = new Date(r.payment_date);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
        const bucket = map.get(key);
        if (bucket) bucket.total = Math.round((bucket.total + Number(r.amount)) * 100) / 100;
      });
    } else if (chartPeriod === 'weekly') {
      for (let i = 5; i >= 0; i--) {
        const start = new Date(now);
        start.setDate(now.getDate() - i * 7 - 6);
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        end.setHours(23, 59, 59, 999);
        const total = repayments.reduce((sum, r) => {
          const d = new Date(r.payment_date);
          return d >= start && d <= end ? sum + Number(r.amount) : sum;
        }, 0);
        buckets.push({
          key: start.toISOString(),
          label: start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
          total: Math.round(total * 100) / 100
        });
      }
    } else {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        buckets.push({
          key,
          label: d.toLocaleDateString('en-IN', { month: 'short' }),
          total: 0
        });
      }
      const map = new Map(buckets.map((b) => [b.key, b]));
      repayments.forEach((r) => {
        const d = new Date(r.payment_date);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const bucket = map.get(key);
        if (bucket) bucket.total = Math.round((bucket.total + Number(r.amount)) * 100) / 100;
      });
    }

    const max = Math.max(1, ...buckets.map((b) => b.total));
    const periodTotal = Math.round(buckets.reduce((s, b) => s + b.total, 0) * 100) / 100;
    return { buckets, max, periodTotal };
  }, [repayments, chartPeriod]);

  // Live loan preview
  const loanPreview = useMemo(() => {
    const P = Number(lnPrincipal.replace(/,/g, '')) || 0;
    const r = (Number(lnRate) || 0) / 100;
    const n = Number(lnTenure) || 0;
    if (P <= 0 || n <= 0) {
      return { totalInterest: 0, totalPayable: P, installment: 0 };
    }
    const periodsPerYear = lnFrequency === 'monthly' ? 12 : lnFrequency === 'weekly' ? 52 : 365;
    let totalInterest = 0;
    if (lnInterestType === 'compound') {
      totalInterest = P * (Math.pow(1 + r / periodsPerYear, n) - 1);
    } else {
      totalInterest = P * r * (n / periodsPerYear);
    }
    totalInterest = Math.round(totalInterest * 100) / 100;
    const totalPayable = Math.round((P + totalInterest) * 100) / 100;
    const installment = Math.round((totalPayable / n) * 100) / 100;
    return { totalInterest, totalPayable, installment };
  }, [lnPrincipal, lnRate, lnInterestType, lnTenure, lnFrequency]);

  const formatMoney = (n: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(n || 0);

  function formatPhoneInput(val: string) {
    const digits = val.replace(/\D/g, '').slice(0, 10);
    return digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;
  }

  function formatAadharInput(val: string) {
    const digits = val.replace(/\D/g, '').slice(0, 12);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  }

  function formatCommaNumber(val: string) {
    const clean = val.replace(/[^0-9.]/g, '');
    if (!clean) return '';
    const [intPart, decPart] = clean.split('.');
    const formattedInt = intPart ? Number(intPart).toLocaleString('en-IN') : '';
    return decPart !== undefined ? `${formattedInt}.${decPart.slice(0, 2)}` : formattedInt;
  }

  function handleOnboardFileSelect(
    file: File | null,
    setFile: (f: File | null) => void,
    setProgress: (p: number) => void
  ) {
    setFile(file);
    if (!file) {
      setProgress(0);
      return;
    }
    setProgress(35);
    setTimeout(() => setProgress(100), 180);
  }

  async function handleOnboardSubmit(e: React.FormEvent) {
    e.preventDefault();
    setObResult(null);

    const errors: string[] = [];
    const cleanPhone = obPhone.replace(/\D/g, '');
    const cleanId = obGovNumber.trim().toUpperCase().replace(/\s/g, '');

    if (obName.trim().length < 2) errors.push('Full name is required (min 2 characters)');
    if (!/^\d{10}$/.test(cleanPhone)) {
      errors.push('Phone number must be 10 digits');
    } else if (borrowers.some((b) => b.phone.replace(/\D/g, '') === cleanPhone)) {
      errors.push('Phone number is already registered with the system');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(obEmail.trim())) errors.push('Valid email address is required');
    if (obAddress.trim().length < 5) errors.push('Complete address is required');
    if (obGovType === 'aadhar' && !/^\d{12}$/.test(cleanId)) {
      errors.push('Aadhar number must be exactly 12 digits');
    }
    if (obGovType === 'pan' && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(cleanId)) {
      errors.push('PAN number must follow format ABCDE1234F');
    }
    if (obGovType === 'voter' && !/^[A-Z]{3}[0-9]{7}$/.test(cleanId)) {
      errors.push('Voter ID must follow format ABC1234567');
    }
    if (
      cleanId &&
      borrowers.some(
        (b) =>
          b.gov_id_type === obGovType &&
          b.gov_id_number.replace(/\s/g, '').toUpperCase() === cleanId
      )
    ) {
      errors.push('Government ID is already registered with the system');
    }
    if (!obPhoto) errors.push('Borrower photo is required');
    if (!obGovFile) errors.push('Government ID document is required');
    if (!obConsent) errors.push('Consent for data use must be accepted');

    if (errors.length > 0) {
      setObResult({ status: 'rejected', errors });
      return;
    }

    setObLoading(true);
    try {
      const fd = new FormData();
      fd.append('name', obName);
      fd.append('phone', cleanPhone);
      fd.append('email', obEmail);
      fd.append('address', obAddress);
      fd.append('gov_id_type', obGovType);
      fd.append('gov_id_number', obGovType === 'aadhar' ? cleanId.replace(/\s/g, '') : cleanId);
      fd.append('consent_given', String(obConsent));
      fd.append('onboarded_by', user.user_id);
      if (obPhoto) fd.append('photo', obPhoto);
      if (obGovFile) fd.append('gov_id_file', obGovFile);

      const res = await api.onboardBorrower(fd);
      setObResult({ status: res.status, errors: res.errors, borrower: res.borrower });
      if (res.status === 'approved' || res.status === 'pending_approval') {
        await loadAll();
        setObName('');
        setObPhone('');
        setObEmail('');
        setObAddress('');
        setObGovNumber('');
        setObPhoto(null);
        setObGovFile(null);
        setObPhotoProgress(0);
        setObGovProgress(0);
        setObConsent(false);
        setOnboardSuccessScreen(res.status);
        setTimeout(() => {
          setOnboardSuccessScreen(null);
          setObResult(null);
          setTab('overview');
        }, 1600);
      }
    } finally {
      setObLoading(false);
    }
  }

  function handleLoanBorrowerSearch() {
    setLnBorrowerLookupError('');
    setLnError('');
    const clean = lnPhoneSearch.replace(/\D/g, '').slice(-10);
    if (!clean) {
      setLnBorrowerLookupError('Enter a 10-digit mobile number');
      setLnBorrowerId('');
      return;
    }
    const found =
      borrowers.find((b) => b.phone.includes(clean) && b.status === 'approved') ||
      borrowers.find((b) => b.phone.includes(clean));
    if (!found) {
      setLnBorrowerLookupError('No borrower found with this mobile number');
      setLnBorrowerId('');
      return;
    }
    if (found.status === 'pending_approval') {
      setLnBorrowerLookupError(`${found.name} is pending admin approval`);
      setLnBorrowerId('');
      return;
    }
    if (found.status === 'rejected') {
      setLnBorrowerLookupError(`${found.name} application was rejected`);
      setLnBorrowerId('');
      return;
    }
    setLnBorrowerId(found.id);
  }

  function handleCreateLoan(e: React.FormEvent) {
    e.preventDefault();
    setLnError('');
    if (!lnBorrowerId) {
      setLnError('Please search and select an approved borrower');
      return;
    }
    const principalNum = Number(lnPrincipal.replace(/,/g, ''));
    if (!principalNum || principalNum <= 0 || !lnRate || !lnTenure || Number(lnTenure) <= 0) {
      setLnError('Please enter valid principal, interest rate, and tenure');
      return;
    }
    setLoanConfirmOpen(true);
  }

  async function submitCreateLoan() {
    setLnError('');
    setLnLoading(true);
    try {
      const fd = new FormData();
      fd.append('borrower_id', lnBorrowerId);
      fd.append('principal', lnPrincipal.replace(/,/g, ''));
      fd.append('interest_rate', lnRate);
      fd.append('interest_type', lnInterestType);
      fd.append('start_date', lnStartDate);
      fd.append('tenure', lnTenure);
      fd.append('frequency', lnFrequency);
      fd.append('collateral_type', lnColType);
      fd.append('collateral_description', lnColType === 'No Collateral' ? '' : lnColDesc);
      fd.append(
        'collateral_value',
        lnColType === 'No Collateral' ? '0' : lnColValue.replace(/,/g, '') || '0'
      );
      fd.append('created_by', user.user_id);
      if (lnColType !== 'No Collateral' && lnColPhoto) {
        fd.append('collateral_photo', lnColPhoto);
      }

      const created = await api.createLoan(fd);
      await loadAll();
      setLoanConfirmOpen(false);
      const borrower = borrowerMap.get(created.borrower_id);
      if (borrower) {
        setNoteModal({ loan: created, borrower });
      }
      setLnBorrowerId('');
      setLnPhoneSearch('');
      setLnPrincipal('');
      setLnRate('');
      setLnTenure('');
      setLnColDesc('');
      setLnColValue('');
      setLnColPhoto(null);
      setLnColPhotoProgress(0);
    } catch (err: unknown) {
      setLoanConfirmOpen(false);
      setLnError(err instanceof Error ? err.message : 'Failed to create loan');
    } finally {
      setLnLoading(false);
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    setRepError('');
    setRepLoading(true);
    try {
      const { receipt } = await api.recordRepayment({
        loan_id: repLoanId,
        amount: Number(repAmount),
        collected_by: user.user_id,
        notes: repNotes
      });
      await loadAll();
      const loan = loanMap.get(receipt.loan_id);
      const borrower = borrowerMap.get(receipt.borrower_id);
      setReceiptModal({
        receipt,
        borrowerName: borrower?.name || 'Borrower',
        loanNumber: loan?.loan_number
      });
      setRepAmount('');
      setRepNotes('');
    } catch (err: unknown) {
      setRepError(err instanceof Error ? err.message : 'Failed to record payment');
    } finally {
      setRepLoading(false);
    }
  }

  async function handleCreateWorker(e: React.FormEvent) {
    e.preventDefault();
    setWorkerError('');
    setWorkerSuccess('');
    try {
      await api.createStaff({
        user_id: newWorkerId,
        name: newWorkerName,
        password: newWorkerPass,
        phone: newWorkerPhone
      });
      setNewWorkerId('');
      setNewWorkerName('');
      setNewWorkerPass('');
      setNewWorkerPhone('');
      setWorkerSuccess('Worker account created');
      await loadAll();
    } catch (err: unknown) {
      setWorkerError(err instanceof Error ? err.message : 'Failed to create worker');
    }
  }

  const visibleTasks =
    user.role === 'admin' ? tasks : tasks.filter((t) => t.assigned_to === user.user_id);

  const filteredRepayments = ledgerBorrowerId
    ? scopedRepayments.filter((r) => r.borrower_id === ledgerBorrowerId)
    : scopedRepayments;

  const ledgerBorrower = ledgerBorrowerId ? borrowerMap.get(ledgerBorrowerId) : null;
  const ledgerBorrowerLoans = useMemo(
    () => (ledgerBorrowerId ? loans.filter((l) => l.borrower_id === ledgerBorrowerId) : []),
    [loans, ledgerBorrowerId]
  );

  function handleBorrowerSearch(e: React.FormEvent) {
    e.preventDefault();
    setBorrowerSearchError('');
    const clean = borrowerPhoneSearch.replace(/\D/g, '').slice(-10);
    if (!clean) {
      setBorrowerSearchError('Enter a mobile number to search');
      return;
    }
    const found =
      borrowers.find((b) => b.phone.includes(clean) && b.status === 'approved') ||
      borrowers.find((b) => b.phone.includes(clean));
    if (!found) {
      setBorrowerSearchError('No borrower found with this mobile number');
      return;
    }
    setSelectedBorrower(found);
  }

  function handleLedgerSearch(e: React.FormEvent) {
    e.preventDefault();
    setLedgerSearchError('');
    const clean = ledgerPhoneSearch.replace(/\D/g, '').slice(-10);
    if (!clean) {
      setLedgerBorrowerId('');
      return;
    }
    const found =
      borrowers.find((b) => b.phone.includes(clean) && b.status === 'approved') ||
      borrowers.find((b) => b.phone.includes(clean));
    if (!found) {
      setLedgerSearchError('No borrower found with this mobile number');
      setLedgerBorrowerId('');
      return;
    }
    setLedgerBorrowerId(found.id);
  }

  const collectBorrower = collectBorrowerId ? borrowerMap.get(collectBorrowerId) : null;
  const collectLoans = useMemo(
    () => (collectBorrowerId ? loans.filter((l) => l.borrower_id === collectBorrowerId && l.status === 'active') : []),
    [loans, collectBorrowerId]
  );
  const collectLoan = useMemo(
    () => collectLoans.find((l) => l.id === repLoanId) || collectLoans[0] || null,
    [collectLoans, repLoanId]
  );
  const collectSlots = useMemo(() => {
    if (!collectLoan) return [];
    const start = new Date(`${collectLoan.start_date}T00:00:00`);
    const paidCount =
      collectLoan.status === 'closed'
        ? collectLoan.tenure
        : collectLoan.installment_amount > 0
        ? Math.floor((collectLoan.total_paid + 0.01) / collectLoan.installment_amount)
        : 0;

    return Array.from({ length: collectLoan.tenure }, (_, i) => {
      const d = new Date(start);
      if (collectLoan.frequency === 'daily') {
        d.setDate(start.getDate() + i);
        return {
          index: i,
          label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
          subLabel: d.toLocaleDateString('en-IN', { weekday: 'short' }),
          paid: i < paidCount
        };
      }
      if (collectLoan.frequency === 'weekly') {
        d.setDate(start.getDate() + i * 7);
        return {
          index: i,
          label: `Week ${i + 1}`,
          subLabel: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
          paid: i < paidCount
        };
      }
      d.setMonth(start.getMonth() + i);
      return {
        index: i,
        label: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
        subLabel: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        paid: i < paidCount
      };
    });
  }, [collectLoan]);

  function handleCollectSearch(e: React.FormEvent) {
    e.preventDefault();
    setCollectSearchError('');
    setCollectSelectedSlot('');
    const clean = collectPhoneSearch.replace(/\D/g, '').slice(-10);
    if (!clean) {
      setCollectSearchError('Enter a mobile number to search');
      setCollectBorrowerId('');
      return;
    }
    const found =
      borrowers.find((b) => b.phone.includes(clean) && b.status === 'approved') ||
      borrowers.find((b) => b.phone.includes(clean));
    if (!found) {
      setCollectSearchError('No borrower found with this mobile number');
      setCollectBorrowerId('');
      return;
    }
    setCollectBorrowerId(found.id);
    const firstActive = loans.find((l) => l.borrower_id === found.id && l.status === 'active');
    if (firstActive) {
      setRepLoanId(firstActive.id);
      setRepAmount(String(Math.min(firstActive.installment_amount, firstActive.remaining_balance)));
    } else {
      setRepLoanId('');
      setRepAmount('');
    }
  }

  const allNavItems: { key: TabKey; label: string; icon: typeof LayoutDashboard }[] = [
    { key: 'overview', label: 'Home', icon: LayoutDashboard },
    { key: 'onboarding', label: 'Onboard', icon: UserPlus },
    { key: 'borrowers', label: 'Borrowers', icon: Users },
    { key: 'loans', label: 'Loans', icon: FileText },
    { key: 'collect', label: 'Collect', icon: Wallet },
    { key: 'repayments', label: 'Ledger', icon: IndianRupee },
    { key: 'tasks', label: 'Team', icon: ClipboardList },
    { key: 'docs', label: 'Docs', icon: FileCheck }
  ];
  const navItems =
    user.role === 'admin'
      ? allNavItems
      : allNavItems.filter((item) => item.key !== 'tasks');

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-8 md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-14 px-5 flex items-center justify-between border-b border-slate-100">
          <span className="font-semibold text-slate-900">LoanFlow</span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 capitalize">
            {user.role}
          </span>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setTab(item.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t border-slate-100 flex items-center justify-between">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-900 truncate">{user.name}</div>
            <div className="text-[11px] text-slate-500">{user.user_id}</div>
          </div>
          <button
            onClick={onLogout}
            className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 md:pl-60">
        {/* Mobile Top Bar */}
        <header className="md:hidden bg-white border-b border-slate-200 sticky top-0 z-20 px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900 text-sm">LoanFlow</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 capitalize">
              {user.role}
            </span>
          </div>
          <button
            onClick={onLogout}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </header>

        <main className="max-w-5xl mx-auto p-4 md:p-6 space-y-5">
          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-xs text-slate-500">Total Disbursed</div>
                  <div className="text-lg font-semibold text-slate-900 mt-1">
                    {formatMoney(kpis.disbursed)}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-xs text-slate-500">Total Collected</div>
                  <div className="text-lg font-semibold text-emerald-600 mt-1">
                    {formatMoney(kpis.collected)}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-xs text-slate-500">Pending Balance</div>
                  <div className="text-lg font-semibold text-slate-900 mt-1">
                    {formatMoney(kpis.pending)}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-xs text-slate-500">Active Loans</div>
                  <div className="text-lg font-semibold text-slate-900 mt-1">
                    {kpis.activeCount}
                  </div>
                </div>
              </div>

              {user.role === 'admin' ? (
                <>
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* Left Column: Total Onboarded & Pending Approval */}
                    <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
                      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between">
                        <div className="text-xs font-medium text-slate-500">Total Onboarded</div>
                        <div className="text-2xl font-semibold text-slate-900 mt-2">
                          {onboardingStats.totalOnboarded}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPendingModal(true)}
                        className="bg-white rounded-2xl border border-slate-200 p-5 text-left hover:border-slate-900 transition-colors flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-xs font-medium text-slate-500">
                            Pending Approval
                          </span>
                          <span className="text-[11px] font-medium text-slate-600">View</span>
                        </div>
                        <div className="text-2xl font-semibold text-amber-600 mt-2">
                          {onboardingStats.pendingList.length}
                        </div>
                      </button>
                    </div>

                    {/* Right Column: Collections Overview Graph */}
                    <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            Collections Overview
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Total ({chartPeriod}):{' '}
                            <span className="font-semibold text-emerald-600">
                              {formatMoney(adminChartData.periodTotal)}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-1 p-1 bg-slate-100 rounded-xl">
                          {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setChartPeriod(p)}
                              className={`px-3 py-1 rounded-lg text-xs font-medium capitalize transition-colors ${
                                chartPeriod === p
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {p}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="relative h-44 pt-5">
                        <div className="absolute inset-x-0 top-5 bottom-6 flex flex-col justify-between pointer-events-none">
                          <div className="border-b border-dashed border-slate-100" />
                          <div className="border-b border-dashed border-slate-100" />
                          <div className="border-b border-slate-200" />
                        </div>
                        <div className="relative h-full flex items-end gap-2">
                          {adminChartData.buckets.map((b) => {
                            const pct =
                              b.total > 0
                                ? Math.max(10, Math.round((b.total / adminChartData.max) * 100))
                                : 0;
                            return (
                              <div
                                key={b.key}
                                className="flex-1 flex flex-col items-center justify-end h-full min-w-0"
                              >
                                <div className="w-full flex-1 flex flex-col items-center justify-end">
                                  {b.total > 0 && (
                                    <div className="text-[10px] font-semibold text-slate-700 mb-1 truncate max-w-full">
                                      ₹{Math.round(b.total).toLocaleString('en-IN')}
                                    </div>
                                  )}
                                  {b.total > 0 ? (
                                    <div
                                      className="w-6 sm:w-8 rounded-t-md bg-emerald-600 transition-all"
                                      style={{ height: `${pct}%` }}
                                    />
                                  ) : (
                                    <div className="w-6 sm:w-8 h-1 rounded-full bg-slate-200" />
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-500 mt-2 truncate max-w-full">
                                  {b.label}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      Worker Daily Collections
                    </span>
                    <input
                      type="date"
                      value={selectedCollectionDate}
                      onChange={(e) => setSelectedCollectionDate(e.target.value)}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white"
                    />
                  </div>
                  {adminDailyWorkerCollections.length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-400">
                      No worker collections for this day.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                      {adminDailyWorkerCollections.map((item) => (
                        <div
                          key={`${item.dateKey}-${item.workerId}`}
                          className="p-4 flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="text-sm font-medium text-slate-900">
                              {item.workerName}
                              <span className="text-xs text-slate-400 ml-1.5">
                                ({item.workerId})
                              </span>
                            </div>
                            <div className="text-xs text-slate-500">
                              {new Date(`${item.dateKey}T00:00:00`).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric'
                              })}{' '}
                              • {item.count} {item.count === 1 ? 'payment' : 'payments'}
                            </div>
                          </div>
                          <div className="text-sm font-semibold text-emerald-600 shrink-0">
                            {formatMoney(item.total)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white rounded-2xl border border-slate-200 p-4">
                      <div className="text-xs text-slate-500">Total Onboarded</div>
                      <div className="text-lg font-semibold text-slate-900 mt-1">
                        {onboardingStats.totalOnboarded}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPendingModal(true)}
                      className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-slate-900 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500">Pending Approval</span>
                        <span className="text-[11px] font-medium text-slate-600">View</span>
                      </div>
                      <div className="text-lg font-semibold text-amber-600 mt-1">
                        {onboardingStats.pendingList.length}
                      </div>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white rounded-2xl border border-slate-200 p-4">
                      <div className="text-xs text-slate-500">Collected Today</div>
                      <div className="text-lg font-semibold text-emerald-600 mt-1">
                        {formatMoney(workerCollectionStats.todayTotal)}
                      </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200 p-4">
                      <div className="text-xs text-slate-500">Collected This Week</div>
                      <div className="text-lg font-semibold text-slate-900 mt-1">
                        {formatMoney(workerCollectionStats.weekTotal)}
                      </div>
                    </div>
                  </div>
                  {workerCollectionStats.dailyList.length > 0 && (
                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-100">
                        <span className="text-sm font-semibold text-slate-900">
                          Daily Collection Summary
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                        {workerCollectionStats.dailyList.map((day) => (
                          <div
                            key={day.dateKey}
                            className="px-4 py-3 flex items-center justify-between text-xs"
                          >
                            <span className="text-slate-600">
                              {new Date(`${day.dateKey}T00:00:00`).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric'
                              })}{' '}
                              ({day.count} {day.count === 1 ? 'payment' : 'payments'})
                            </span>
                            <span className="font-semibold text-emerald-600">
                              {formatMoney(day.total)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {user.role === 'admin' && (
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">
                      Pending for Approval
                    </span>
                    <span className="text-xs font-medium text-amber-700">
                      {pendingApprovalBorrowers.length}
                    </span>
                  </div>
                  {pendingApprovalBorrowers.length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-400">
                      No borrowers pending approval.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {pendingApprovalBorrowers.map((b) => (
                        <div
                          key={b.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedBorrower(b)}
                            className="flex items-center gap-3 text-left min-w-0"
                          >
                            {b.photo_url ? (
                              <img
                                src={b.photo_url}
                                alt={b.name}
                                className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                                <Users className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-slate-900 truncate">
                                {b.name}
                              </div>
                              <div className="text-xs text-slate-500">
                                {b.phone} • {b.gov_id_type.toUpperCase()}: {b.gov_id_number} • By{' '}
                                {b.onboarded_by}
                              </div>
                            </div>
                          </button>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => setApprovalConfirm({ borrower: b, action: 'approved' })}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => setApprovalConfirm({ borrower: b, action: 'rejected' })}
                              className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 text-xs font-medium hover:bg-red-50"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">
                    {user.role === 'admin' ? 'Assigned Collection Tasks' : 'My Assigned Tasks'}
                  </span>
                  <button
                    onClick={() => setTab('tasks')}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    View all
                  </button>
                </div>
                {visibleTasks.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-400">No tasks assigned.</div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {visibleTasks.slice(0, 5).map((t) => {
                      const b = borrowerMap.get(t.borrower_id);
                      return (
                        <div
                          key={t.id}
                          className="p-4 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">
                              {t.title}
                            </div>
                            <div className="text-xs text-slate-500">
                              {b?.name} • Worker: {t.assigned_to}
                              {t.due_date ? ` • Due ${t.due_date}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {t.loan_id && t.status === 'pending' && (
                              <button
                                onClick={() => {
                                  const l = loanMap.get(t.loan_id!);
                                  if (b) {
                                    setCollectPhoneSearch(b.phone);
                                    setCollectBorrowerId(b.id);
                                  }
                                  setRepLoanId(t.loan_id!);
                                  if (l) setRepAmount(String(l.installment_amount));
                                  setTab('collect');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium"
                              >
                                Collect
                              </button>
                            )}
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-medium capitalize ${
                                t.status === 'completed'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {t.status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ONBOARDING TAB */}
          {tab === 'onboarding' && (
            <div className="max-w-lg">
              <form
                onSubmit={handleOnboardSubmit}
                noValidate
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5"
              >
                <div className="text-sm font-semibold text-slate-900">Borrower Onboarding</div>

                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={obName}
                    onChange={(e) => setObName(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      Phone Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="98765 43210"
                      value={obPhone}
                      onChange={(e) => setObPhone(formatPhoneInput(e.target.value))}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      Email Address <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="Email Address"
                      value={obEmail}
                      onChange={(e) => setObEmail(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Complete Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Complete Address"
                    value={obAddress}
                    onChange={(e) => setObAddress(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      ID Proof Type <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={obGovType}
                      onChange={(e) => {
                        const next = e.target.value as 'aadhar' | 'pan' | 'voter';
                        setObGovType(next);
                        setObGovNumber('');
                      }}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="aadhar">Aadhar Card</option>
                      <option value="pan">PAN Card</option>
                      <option value="voter">Voter ID</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      ID Proof Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={
                        obGovType === 'aadhar'
                          ? '1234 5678 9012'
                          : obGovType === 'pan'
                          ? 'PAN (e.g. ABCDE1234F)'
                          : 'Voter ID (e.g. ABC1234567)'
                      }
                      value={obGovNumber}
                      onChange={(e) =>
                        setObGovNumber(
                          obGovType === 'aadhar'
                            ? formatAadharInput(e.target.value)
                            : e.target.value.toUpperCase()
                        )
                      }
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      Borrower Photo <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={(e) =>
                        handleOnboardFileSelect(
                          e.target.files?.[0] || null,
                          setObPhoto,
                          setObPhotoProgress
                        )
                      }
                      className="w-full text-xs text-slate-600 file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700"
                    />
                    {obPhoto && (
                      <div className="mt-2 space-y-1">
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 transition-all duration-200"
                            style={{ width: `${obPhotoProgress}%` }}
                          />
                        </div>
                        {obPhotoProgress === 100 && (
                          <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Uploaded successfully</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      Gov ID Document <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) =>
                        handleOnboardFileSelect(
                          e.target.files?.[0] || null,
                          setObGovFile,
                          setObGovProgress
                        )
                      }
                      className="w-full text-xs text-slate-600 file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700"
                    />
                    {obGovFile && (
                      <div className="mt-2 space-y-1">
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 transition-all duration-200"
                            style={{ width: `${obGovProgress}%` }}
                          />
                        </div>
                        {obGovProgress === 100 && (
                          <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Uploaded successfully</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <label className="flex items-start gap-2.5 pt-1 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={obConsent}
                    onChange={(e) => setObConsent(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300"
                  />
                  <span>
                    Borrower gives consent for data verification and loan record storage.{' '}
                    <span className="text-red-500">*</span>
                  </span>
                </label>

                {obResult && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                      obResult.status === 'rejected'
                        ? 'bg-red-50 border-red-200 text-red-700'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    {obResult.status === 'rejected' ? (
                      <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold">
                        {obResult.status === 'approved'
                          ? 'Onboarding Successful'
                          : obResult.status === 'pending_approval'
                          ? 'Onboarding Successful — Sent for Admin Approval'
                          : 'Please fix the following details:'}
                      </div>
                      {obResult.errors.length > 0 && (
                        <ul className="list-disc pl-4 mt-1 space-y-0.5">
                          {obResult.errors.map((err, i) => (
                            <li key={i}>{err}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={obLoading}
                  className="w-full h-11 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
                >
                  {obLoading ? 'Verifying...' : 'Verify & Onboard Borrower'}
                </button>
              </form>

              {obResult && obResult.status !== 'rejected' && obResult.borrower && (
                <div className="mt-4 bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {obResult.borrower.photo_url ? (
                      <img
                        src={obResult.borrower.photo_url}
                        alt={obResult.borrower.name}
                        className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {obResult.borrower.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {obResult.borrower.phone} • {obResult.borrower.gov_id_type.toUpperCase()}:{' '}
                        {obResult.borrower.gov_id_number}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ${
                      obResult.status === 'approved'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {obResult.status === 'approved' ? 'Approved' : 'Pending for Approval'}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* BORROWERS SEARCH & RECENT LOANS TAB */}
          {tab === 'borrowers' && (
            <div className="space-y-5">
              {/* Phone Number Search Bar */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <form onSubmit={handleBorrowerSearch} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={borrowerPhoneSearch}
                      onChange={(e) => {
                        setBorrowerPhoneSearch(e.target.value);
                        setBorrowerSearchError('');
                      }}
                      placeholder="Search borrower by phone number"
                      className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-11 px-4 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 shrink-0"
                  >
                    Search
                  </button>
                </form>
                {borrowerSearchError && (
                  <div className="mt-2.5 text-xs text-red-600">{borrowerSearchError}</div>
                )}
              </div>

              {/* All Borrowers List */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">Borrowers</span>
                  <span className="text-xs text-slate-500">{scopedBorrowers.length}</span>
                </div>
                <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
                  {scopedBorrowers.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBorrower(b)}
                      className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {b.photo_url ? (
                          <img
                            src={b.photo_url}
                            alt={b.name}
                            className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                            <Users className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {b.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {b.phone} • {b.gov_id_type.toUpperCase()}
                          </div>
                          {b.rejection_reason && (
                            <div className="text-[11px] text-red-600 truncate">
                              {b.rejection_reason}
                            </div>
                          )}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ${
                          b.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : b.status === 'pending_approval'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {b.status === 'pending_approval' ? 'Pending Approval' : b.status}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* LOANS TAB */}
          {tab === 'loans' && (
            <div className="max-w-lg">
              <form
                onSubmit={handleCreateLoan}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5"
              >
                  <div className="text-sm font-semibold text-slate-900">Create Loan</div>

                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      Approved Borrower Phone Number
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="tel"
                        placeholder="98765 43210"
                        value={lnPhoneSearch}
                        onChange={(e) => {
                          setLnPhoneSearch(formatPhoneInput(e.target.value));
                          setLnBorrowerLookupError('');
                          if (lnBorrowerId) setLnBorrowerId('');
                        }}
                        className="flex-1 h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                      />
                      <button
                        type="button"
                        onClick={handleLoanBorrowerSearch}
                        className="h-11 px-4 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 shrink-0"
                      >
                        Search
                      </button>
                    </div>
                    {lnBorrowerLookupError && (
                      <div className="mt-1.5 text-xs text-red-600">{lnBorrowerLookupError}</div>
                    )}
                    {lnBorrowerId && borrowerMap.get(lnBorrowerId) && (() => {
                      const ongoing = loans.filter(
                        (l) => l.borrower_id === lnBorrowerId && l.status === 'active'
                      );
                      const ongoingBal = ongoing.reduce(
                        (s, l) => s + Number(l.remaining_balance),
                        0
                      );
                      return (
                        <div className="mt-2 space-y-2">
                          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span className="font-semibold text-emerald-900">
                                {borrowerMap.get(lnBorrowerId)?.name}
                              </span>
                            </div>
                            <span className="text-emerald-700">
                              {borrowerMap.get(lnBorrowerId)?.phone}
                            </span>
                          </div>
                          {ongoing.length > 0 && (
                            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium">
                              {ongoing.length === 1
                                ? '1 loan is already going on'
                                : `${ongoing.length} loans are already going on`}{' '}
                              (Pending: {formatMoney(ongoingBal)})
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Principal (₹)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        required
                        placeholder="e.g. 10,000"
                        value={lnPrincipal}
                        onChange={(e) => setLnPrincipal(formatCommaNumber(e.target.value))}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">
                        Interest Rate (% p.a.)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        required
                        placeholder="e.g. 20"
                        value={lnRate}
                        onChange={(e) => setLnRate(e.target.value.replace(/[^0-9.]/g, ''))}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Interest Type</label>
                      <select
                        value={lnInterestType}
                        onChange={(e) =>
                          setLnInterestType(e.target.value as 'simple' | 'compound')
                        }
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="simple">Simple Interest</option>
                        <option value="compound">Compound Interest</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Start Date</label>
                      <input
                        type="date"
                        required
                        value={lnStartDate}
                        onChange={(e) => setLnStartDate(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Tenure</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        placeholder="e.g. 3"
                        value={lnTenure}
                        onChange={(e) => setLnTenure(e.target.value.replace(/[^0-9]/g, ''))}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Frequency</label>
                      <select
                        value={lnFrequency}
                        onChange={(e) =>
                          setLnFrequency(e.target.value as 'daily' | 'weekly' | 'monthly')
                        }
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                        <option value="monthly">Monthly</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                    <div className={lnColType === 'No Collateral' ? 'col-span-2' : ''}>
                      <label className="block text-xs text-slate-500 mb-1">Collateral Type</label>
                      <select
                        value={lnColType}
                        onChange={(e) => setLnColType(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="No Collateral">No Collateral</option>
                        <option value="Gold">Gold</option>
                        <option value="Land / Property">Land / Property</option>
                        <option value="Vehicle">Vehicle</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    {lnColType !== 'No Collateral' && (
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">
                          Collateral Value (₹)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={lnColValue}
                          onChange={(e) => setLnColValue(formatCommaNumber(e.target.value))}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                    )}
                  </div>

                  {lnColType !== 'No Collateral' && (
                    <>
                      <input
                        type="text"
                        placeholder="Collateral details (e.g. 20g Gold Ring, Bike RC)"
                        value={lnColDesc}
                        onChange={(e) => setLnColDesc(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                      />

                      <div>
                        <label className="block text-xs text-slate-500 mb-1">Collateral Photo</label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleOnboardFileSelect(
                              e.target.files?.[0] || null,
                              setLnColPhoto,
                              setLnColPhotoProgress
                            )
                          }
                          className="w-full text-xs text-slate-600 file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700"
                        />
                        {lnColPhoto && (
                          <div className="mt-2 space-y-1">
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-emerald-500 transition-all duration-200"
                                style={{ width: `${lnColPhotoProgress}%` }}
                              />
                            </div>
                            {lnColPhotoProgress === 100 && (
                              <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>File uploaded successfully</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <div className="text-slate-500">Interest</div>
                      <div className="font-semibold text-slate-900">
                        {formatMoney(loanPreview.totalInterest)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Total Payable</div>
                      <div className="font-semibold text-slate-900">
                        {formatMoney(loanPreview.totalPayable)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 capitalize">{lnFrequency}</div>
                      <div className="font-semibold text-slate-900">
                        {formatMoney(loanPreview.installment)}
                      </div>
                    </div>
                  </div>

                  {lnError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                      {lnError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={lnLoading}
                    className="w-full h-11 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
                  >
                    {lnLoading ? 'Creating...' : 'Create Loan & Generate Agreement'}
                  </button>
                </form>
            </div>
          )}

          {/* DOCS & VAULT TAB */}
          {tab === 'docs' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">Loans</span>
                  <span className="text-xs text-slate-500">{scopedLoans.length}</span>
                </div>
                <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                  {scopedLoans.map((l) => {
                    const b = borrowerMap.get(l.borrower_id);
                    return (
                      <div key={l.id} className="p-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900">
                            {l.loan_number} • {b?.name}
                          </div>
                          <div className="text-xs text-slate-500 capitalize">
                            {formatMoney(l.installment_amount)} / {l.frequency} • Bal:{' '}
                            {formatMoney(l.remaining_balance)}
                          </div>
                        </div>
                        <button
                          onClick={() => b && setNoteModal({ loan: l, borrower: b })}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                        >
                          Promissory Note
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">Document Vault</span>
                  <span className="text-xs text-slate-500">{scopedVaultDocs.length}</span>
                </div>
                {scopedVaultDocs.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-400">
                    No e-signed PDFs in vault yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                    {scopedVaultDocs.map((d) => (
                      <a
                        key={d.id}
                        href={d.pdf_url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-4 flex items-center justify-between hover:bg-slate-50"
                      >
                        <div>
                          <div className="text-sm font-medium text-slate-900">{d.title}</div>
                          <div className="text-xs text-slate-500">
                            Signed by {d.signed_by} •{' '}
                            {new Date(d.signed_at).toLocaleDateString()}
                          </div>
                        </div>
                        <span className="text-xs font-medium text-slate-900">Open PDF</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {user.role === 'admin' && (
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">
                      Pending for Approval
                    </span>
                    <span className="text-xs font-medium text-amber-700">
                      {pendingApprovalBorrowers.length}
                    </span>
                  </div>
                  {pendingApprovalBorrowers.length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-400">
                      No borrowers pending approval.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {pendingApprovalBorrowers.map((b) => (
                        <div
                          key={b.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedBorrower(b)}
                            className="flex items-center gap-3 text-left min-w-0"
                          >
                            {b.photo_url ? (
                              <img
                                src={b.photo_url}
                                alt={b.name}
                                className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                                <Users className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-slate-900 truncate">
                                {b.name}
                              </div>
                              <div className="text-xs text-slate-500">
                                {b.phone} • {b.gov_id_type.toUpperCase()}: {b.gov_id_number} • By{' '}
                                {b.onboarded_by}
                              </div>
                            </div>
                          </button>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => setApprovalConfirm({ borrower: b, action: 'approved' })}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => setApprovalConfirm({ borrower: b, action: 'rejected' })}
                              className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 text-xs font-medium hover:bg-red-50"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* COLLECT PAYMENT TAB */}
          {tab === 'collect' && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <form onSubmit={handleCollectSearch} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={collectPhoneSearch}
                      onChange={(e) => {
                        setCollectPhoneSearch(e.target.value);
                        setCollectSearchError('');
                      }}
                      placeholder="Enter borrower mobile number"
                      className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-11 px-4 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 shrink-0"
                  >
                    Search
                  </button>
                </form>
                {collectSearchError && (
                  <div className="mt-2.5 text-xs text-red-600">{collectSearchError}</div>
                )}
              </div>

              {collectBorrower && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                    <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                      {collectBorrower.photo_url ? (
                        <img
                          src={collectBorrower.photo_url}
                          alt={collectBorrower.name}
                          className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                          <Users className="w-5 h-5" />
                        </div>
                      )}
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {collectBorrower.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {collectBorrower.phone} • {collectBorrower.email}
                        </div>
                      </div>
                    </div>

                    {collectLoans.length === 0 ? (
                      <div className="p-4 rounded-xl bg-slate-50 text-xs text-slate-500 text-center">
                        No active loans for this borrower.
                      </div>
                    ) : (
                      collectLoan && (
                        <>
                          {collectLoans.length > 1 && (
                            <select
                              value={collectLoan.id}
                              onChange={(e) => {
                                setRepLoanId(e.target.value);
                                setCollectSelectedSlot('');
                                const l = loanMap.get(e.target.value);
                                if (l) {
                                  setRepAmount(
                                    String(Math.min(l.installment_amount, l.remaining_balance))
                                  );
                                }
                              }}
                              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white"
                            >
                              {collectLoans.map((l) => (
                                <option key={l.id} value={l.id}>
                                  {l.loan_number} — Bal: {formatMoney(l.remaining_balance)}
                                </option>
                              ))}
                            </select>
                          )}

                          <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                            <div>
                              <div className="text-slate-500">Total Payable</div>
                              <div className="font-semibold text-slate-900">
                                {formatMoney(collectLoan.total_payable)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">Paid</div>
                              <div className="font-semibold text-emerald-600">
                                {formatMoney(collectLoan.total_paid)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">Pending</div>
                              <div className="font-semibold text-slate-900">
                                {formatMoney(collectLoan.remaining_balance)}
                              </div>
                            </div>
                          </div>

                          <div>
                            <div className="text-xs font-semibold text-slate-900 mb-2 capitalize">
                              Select {collectLoan.frequency} Tenure to Pay
                            </div>
                            <div
                              className={
                                collectLoan.frequency === 'daily'
                                  ? 'grid grid-cols-4 sm:grid-cols-6 gap-2'
                                  : 'grid grid-cols-2 sm:grid-cols-3 gap-2'
                              }
                            >
                              {collectSlots.map((slot) => {
                                const isSelected = collectSelectedSlot === slot.label;
                                return (
                                  <button
                                    key={slot.index}
                                    type="button"
                                    disabled={slot.paid}
                                    onClick={() => {
                                      setCollectSelectedSlot(slot.label);
                                      setRepLoanId(collectLoan.id);
                                      setRepAmount(
                                        String(
                                          Math.min(
                                            collectLoan.installment_amount,
                                            collectLoan.remaining_balance
                                          )
                                        )
                                      );
                                      setRepNotes(`Installment: ${slot.label}`);
                                    }}
                                    className={`p-2.5 rounded-xl border text-left transition-colors ${
                                      slot.paid
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                        : isSelected
                                        ? 'bg-slate-900 border-slate-900 text-white'
                                        : 'bg-white border-slate-200 text-slate-900 hover:border-slate-900'
                                    }`}
                                  >
                                    <div className="text-xs font-medium truncate">{slot.label}</div>
                                    <div
                                      className={`text-[11px] mt-0.5 ${
                                        slot.paid
                                          ? 'text-emerald-600'
                                          : isSelected
                                          ? 'text-slate-300'
                                          : 'text-slate-500'
                                      }`}
                                    >
                                      {slot.paid ? 'Paid' : slot.subLabel}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </>
                      )
                    )}
                  </div>

                  {collectLoan && (
                    <form
                      onSubmit={async (e) => {
                        await handleRecordPayment(e);
                        setCollectSelectedSlot('');
                      }}
                      className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 h-fit"
                    >
                      <div className="text-sm font-semibold text-slate-900">
                        Record Payment {collectSelectedSlot ? `— ${collectSelectedSlot}` : ''}
                      </div>

                      <div>
                        <label className="block text-xs text-slate-500 mb-1">Amount (₹)</label>
                        <input
                          type="number"
                          required
                          step="0.01"
                          min="1"
                          value={repAmount}
                          onChange={(e) => setRepAmount(e.target.value)}
                          placeholder="Enter payment amount"
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>

                      <input
                        type="text"
                        placeholder="Notes (optional)"
                        value={repNotes}
                        onChange={(e) => setRepNotes(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                      />

                      {repError && (
                        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                          {repError}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={repLoading}
                        className="w-full h-11 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
                      >
                        {repLoading ? 'Recording...' : 'Record & Generate Receipt'}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          {/* REPAYMENTS & LEDGER TAB */}
          {tab === 'repayments' && (
            <div className="space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <form onSubmit={handleLedgerSearch} className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        value={ledgerPhoneSearch}
                        onChange={(e) => {
                          setLedgerPhoneSearch(e.target.value);
                          setLedgerSearchError('');
                        }}
                        placeholder="Search ledger by borrower phone number"
                        className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                      />
                    </div>
                    <button
                      type="submit"
                      className="h-10 px-4 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 shrink-0"
                    >
                      Search
                    </button>
                    {ledgerBorrowerId && (
                      <button
                        type="button"
                        onClick={() => {
                          setLedgerPhoneSearch('');
                          setLedgerBorrowerId('');
                          setLedgerSearchError('');
                        }}
                        className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 shrink-0"
                      >
                        Clear
                      </button>
                    )}
                  </form>
                  {ledgerSearchError && (
                    <div className="mt-2 text-xs text-red-600">{ledgerSearchError}</div>
                  )}
                </div>

                {ledgerBorrower && (
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {ledgerBorrower.name} — Ledger Book
                        </div>
                        <div className="text-xs text-slate-500">{ledgerBorrower.phone}</div>
                      </div>
                      <span className="text-xs text-slate-500">
                        {filteredRepayments.length} payments
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      <div>
                        <div className="text-slate-500">Total Payable</div>
                        <div className="font-semibold text-slate-900">
                          {formatMoney(
                            ledgerBorrowerLoans.reduce((s, l) => s + Number(l.total_payable), 0)
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Total Paid</div>
                        <div className="font-semibold text-emerald-600">
                          {formatMoney(
                            ledgerBorrowerLoans.reduce((s, l) => s + Number(l.total_paid), 0)
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Pending</div>
                        <div className="font-semibold text-slate-900">
                          {formatMoney(
                            ledgerBorrowerLoans.reduce((s, l) => s + Number(l.remaining_balance), 0)
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">
                      {ledgerBorrower ? 'Payment History (One by One)' : 'Repayment Ledger'}
                    </span>
                    <span className="text-xs text-slate-500">{filteredRepayments.length}</span>
                  </div>

                  {filteredRepayments.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      No repayments recorded yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {filteredRepayments.map((r) => {
                        const b = borrowerMap.get(r.borrower_id);
                        const l = loanMap.get(r.loan_id);
                        return (
                          <button
                            key={r.id}
                            onClick={() =>
                              setReceiptModal({
                                receipt: r,
                                borrowerName: b?.name || 'Borrower',
                                loanNumber: l?.loan_number
                              })
                            }
                            className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-50"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                                <Receipt className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-slate-900 truncate">
                                  {b?.name} • {formatMoney(r.amount)}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {r.receipt_number} • P: {formatMoney(r.principal_component)} / I:{' '}
                                  {formatMoney(r.interest_component)}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  Collected by {r.collected_by}
                                  {r.notes ? ` • ${r.notes}` : ''}
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-xs font-medium text-slate-900">
                                Bal: {formatMoney(r.running_balance)}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {new Date(r.payment_date).toLocaleDateString()}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
            </div>
          )}

          {/* TEAM TAB */}
          {tab === 'tasks' && user.role === 'admin' && (
            <div className="max-w-lg">
              <form
                onSubmit={handleCreateWorker}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
              >
                    <div className="text-sm font-semibold text-slate-900">Add Field Worker</div>
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        placeholder="User ID"
                        value={newWorkerId}
                        onChange={(e) => setNewWorkerId(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                      />
                      <input
                        type="password"
                        required
                        placeholder="Password"
                        value={newWorkerPass}
                        onChange={(e) => setNewWorkerPass(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        placeholder="Full Name"
                        value={newWorkerName}
                        onChange={(e) => setNewWorkerName(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                      />
                      <input
                        type="tel"
                        placeholder="Phone"
                        value={newWorkerPhone}
                        onChange={(e) => setNewWorkerPhone(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full h-11 rounded-xl border border-slate-200 text-slate-900 text-sm font-medium hover:bg-slate-50"
                    >
                      Create Worker Account
                    </button>

                    {workerError && (
                      <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                        {workerError}
                      </div>
                    )}
                    {workerSuccess && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
                        {workerSuccess}
                      </div>
                    )}

                    {workers.length > 0 && (
                      <div className="pt-3 border-t border-slate-100 space-y-2">
                        <div className="text-xs font-medium text-slate-500">
                          Active Workers ({workers.length})
                        </div>
                        <div className="divide-y divide-slate-100">
                          {workers.map((w) => (
                            <div key={w.id} className="py-2 flex items-center justify-between text-xs">
                              <div>
                                <span className="font-medium text-slate-900">{w.name}</span>
                                <span className="text-slate-400 ml-1.5">({w.user_id})</span>
                              </div>
                              <span className="text-slate-500">{w.phone || '—'}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </form>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-flow-col auto-cols-fr h-16">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                active ? 'text-slate-900' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {noteModal && (
        <PromissoryNoteModal
          loan={noteModal.loan}
          borrower={noteModal.borrower}
          onClose={() => setNoteModal(null)}
          onSaved={async () => {
            setNoteModal(null);
            await loadAll();
            setLoanSuccessScreen(true);
            setTimeout(() => {
              setLoanSuccessScreen(false);
              setTab('overview');
            }, 1600);
          }}
        />
      )}

      {loanConfirmOpen && (
        <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="text-sm font-semibold text-slate-900">Are you sure?</div>
            <div className="text-xs text-slate-600 space-y-1">
              <div>
                Create loan of{' '}
                <strong>{formatMoney(Number(lnPrincipal.replace(/,/g, '')))}</strong> for{' '}
                <strong>{borrowerMap.get(lnBorrowerId)?.name}</strong>?
              </div>
              <div className="text-slate-500">
                Total Payable: {formatMoney(loanPreview.totalPayable)} ({lnTenure} {lnFrequency})
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={lnLoading}
                onClick={() => setLoanConfirmOpen(false)}
                className="h-10 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={lnLoading}
                onClick={submitCreateLoan}
                className="h-10 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50"
              >
                {lnLoading ? 'Creating...' : 'Yes, Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {loanSuccessScreen && (
        <div className="fixed inset-0 z-60 bg-emerald-600 text-white flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-10 h-10 text-white" />
          </div>
          <div className="text-xl font-semibold">Loan Created & Agreement Saved</div>
          <div className="text-sm text-emerald-100 mt-1">Redirecting to Home...</div>
        </div>
      )}

      {onboardSuccessScreen && (
        <div className="fixed inset-0 z-60 bg-emerald-600 text-white flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-10 h-10 text-white" />
          </div>
          <div className="text-xl font-semibold">Verification Successful</div>
          <div className="text-sm text-emerald-100 mt-1">
            {onboardSuccessScreen === 'pending_approval'
              ? 'Submitted for Admin approval. Redirecting to Home...'
              : 'Borrower onboarded. Redirecting to Home...'}
          </div>
        </div>
      )}

      {receiptModal && (
        <ReceiptModal
          receipt={receiptModal.receipt}
          borrowerName={receiptModal.borrowerName}
          loanNumber={receiptModal.loanNumber}
          onClose={() => setReceiptModal(null)}
        />
      )}

      {selectedBorrower && (
        <BorrowerDetailCalendarModal
          borrower={selectedBorrower}
          loans={loans.filter((l) => l.borrower_id === selectedBorrower.id)}
          documents={vaultDocs.filter((d) => d.borrower_id === selectedBorrower.id)}
          user={user}
          onClose={() => setSelectedBorrower(null)}
          onPaymentRecorded={async (receipt, updatedLoan) => {
            await loadAll();
            setReceiptModal({
              receipt,
              borrowerName: selectedBorrower.name,
              loanNumber: updatedLoan.loan_number
            });
          }}
        />
      )}

      {showPendingModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg max-h-[85vh] bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">
                Pending for Approval ({onboardingStats.pendingList.length})
              </span>
              <button
                onClick={() => setShowPendingModal(false)}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Close
              </button>
            </div>
            <div className="divide-y divide-slate-100 overflow-y-auto">
              {onboardingStats.pendingList.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No borrowers pending approval.
                </div>
              ) : (
                onboardingStats.pendingList.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {b.photo_url ? (
                        <img
                          src={b.photo_url}
                          alt={b.name}
                          className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                          <Users className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">{b.name}</div>
                        <div className="text-xs text-slate-500">
                          {b.phone} • {b.gov_id_type.toUpperCase()}: {b.gov_id_number} • By{' '}
                          {b.onboarded_by}
                        </div>
                      </div>
                    </div>
                    {user.role === 'admin' ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => setApprovalConfirm({ borrower: b, action: 'approved' })}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => setApprovalConfirm({ borrower: b, action: 'rejected' })}
                          className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 text-xs font-medium hover:bg-red-50"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 shrink-0">
                        Waiting for Admin
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {approvalConfirm && (
        <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="text-sm font-semibold text-slate-900">Are you sure?</div>
            <div className="text-xs text-slate-600">
              {approvalConfirm.action === 'approved' ? 'Approve' : 'Reject'}{' '}
              <strong>{approvalConfirm.borrower.name}</strong> ({approvalConfirm.borrower.phone})?
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={approvalLoading}
                onClick={() => setApprovalConfirm(null)}
                className="h-10 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={approvalLoading}
                onClick={async () => {
                  setApprovalLoading(true);
                  try {
                    await api.updateBorrowerStatus(
                      approvalConfirm.borrower.id,
                      approvalConfirm.action,
                      approvalConfirm.action === 'rejected' ? 'Rejected by admin' : undefined
                    );
                    setApprovalConfirm(null);
                    await loadAll();
                  } finally {
                    setApprovalLoading(false);
                  }
                }}
                className={`h-10 rounded-xl text-white text-xs font-medium disabled:opacity-50 ${
                  approvalConfirm.action === 'approved'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {approvalLoading
                  ? 'Saving...'
                  : approvalConfirm.action === 'approved'
                  ? 'Yes, Approve'
                  : 'Yes, Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
