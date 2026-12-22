import fs from 'fs';
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import {
  UPLOADS_DIR,
  useSupabase,
  ensureSupabaseReady,
  dbGetAll,
  dbGetOne,
  dbInsert,
  dbUpdate,
  uploadFile,
  saveBase64Pdf
} from './db.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/api', async (_req, _res, next) => {
  await ensureSupabaseReady();
  next();
});

const upload = multer({ dest: path.join(UPLOADS_DIR, '_tmp') });

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, storageMode: useSupabase ? 'supabase' : 'local' });
});

// Staff login (Admin / Worker)
app.post('/api/auth/staff-login', async (req, res) => {
  try {
    const { user_id, password } = req.body;
    if (!user_id || !password) {
      return res.status(400).json({ error: 'User ID and password are required' });
    }
    const user = await dbGetOne('staff_users', { user_id: user_id.trim() });
    if (!user || user.password_hash !== password) {
      return res.status(401).json({ error: 'Invalid User ID or password' });
    }
    res.json({
      id: user.id,
      user_id: user.user_id,
      name: user.name,
      role: user.role,
      phone: user.phone
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Borrower mobile number login
app.post('/api/auth/borrower-login', async (req, res) => {
  try {
    const rawPhone = String(req.body.phone || '').replace(/\D/g, '').slice(-10);
    if (!/^\d{10}$/.test(rawPhone)) {
      return res.status(400).json({ error: 'Enter a valid 10-digit mobile number' });
    }
    const borrower = await dbGetOne('borrowers', { phone: rawPhone });
    if (!borrower) {
      return res.status(404).json({ error: 'No borrower account found for this mobile number' });
    }
    if (borrower.status === 'rejected') {
      return res.status(403).json({
        error: `Application rejected: ${borrower.rejection_reason || 'Details not aligned'}`
      });
    }
    const loans = await dbGetAll('loans', { borrower_id: borrower.id });
    const repayments = await dbGetAll('repayments', { borrower_id: borrower.id });
    const documents = await dbGetAll('vault_documents', { borrower_id: borrower.id });
    res.json({ borrower, loans, repayments, documents });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Staff management (Workers)
app.get('/api/staff', async (_req, res) => {
  try {
    const staff = await dbGetAll('staff_users');
    res.json(
      staff.map(({ password_hash, ...rest }) => rest)
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/staff', async (req, res) => {
  try {
    const { user_id, password, name, role = 'worker', phone } = req.body;
    if (!user_id || !password || !name) {
      return res.status(400).json({ error: 'User ID, password, and name are required' });
    }
    const existing = await dbGetOne('staff_users', { user_id: user_id.trim() });
    if (existing) {
      return res.status(409).json({ error: 'User ID already exists' });
    }
    const created = await dbInsert('staff_users', {
      user_id: user_id.trim(),
      password_hash: password,
      name: name.trim(),
      role: role === 'admin' ? 'admin' : 'worker',
      phone: phone || ''
    });
    const { password_hash, ...safeUser } = created;
    res.status(201).json(safeUser);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Borrower Onboarding with strict alignment validation
function validateOnboarding(body, files, existingPhoneMatch, existingGovIdMatch) {
  const errors = [];
  const name = (body.name || '').trim();
  const phone = String(body.phone || '').replace(/\D/g, '');
  const email = (body.email || '').trim();
  const address = (body.address || '').trim();
  const govIdType = (body.gov_id_type || '').toLowerCase();
  const govIdNumber = (body.gov_id_number || '').trim().toUpperCase().replace(/\s/g, '');
  const consentGiven = body.consent_given === true || body.consent_given === 'true';

  if (name.length < 2) errors.push('Full name is required (min 2 characters)');
  if (!/^\d{10}$/.test(phone)) errors.push('Phone number must be 10 digits');
  if (existingPhoneMatch) errors.push('Phone number is already registered with the system');
  if (existingGovIdMatch) errors.push('Government ID is already registered with the system');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Valid email address is required');
  if (address.length < 5) errors.push('Complete address is required');

  if (!files?.photo?.[0]) errors.push('Borrower photo is required');
  if (!files?.gov_id_file?.[0]) errors.push('Government ID document image/file is required');

  if (!['aadhar', 'pan', 'voter'].includes(govIdType)) {
    errors.push('Government ID type must be Aadhar, PAN, or Voter ID');
  } else {
    if (govIdType === 'aadhar' && !/^\d{12}$/.test(govIdNumber.replace(/\s/g, ''))) {
      errors.push('Aadhar number must be exactly 12 digits');
    }
    if (govIdType === 'pan' && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(govIdNumber)) {
      errors.push('PAN number must follow format ABCDE1234F');
    }
    if (govIdType === 'voter' && !/^[A-Z]{3}[0-9]{7}$/.test(govIdNumber)) {
      errors.push('Voter ID must follow format ABC1234567');
    }
  }

  if (!consentGiven) errors.push('Consent for data use must be accepted');

  return {
    isValid: errors.length === 0,
    errors,
    normalized: {
      name,
      phone,
      email,
      address,
      gov_id_type: govIdType || 'aadhar',
      gov_id_number: govIdNumber,
      consent_given: consentGiven
    }
  };
}

app.get('/api/borrowers', async (_req, res) => {
  try {
    const borrowers = await dbGetAll('borrowers');
    res.json(borrowers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post(
  '/api/borrowers/onboard',
  upload.fields([
    { name: 'photo', maxCount: 1 },
    { name: 'gov_id_file', maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      const cleanPhone = String(req.body.phone || '').replace(/\D/g, '');
      const cleanGovType = String(req.body.gov_id_type || '').toLowerCase();
      const cleanGovNumber = String(req.body.gov_id_number || '')
        .trim()
        .toUpperCase()
        .replace(/\s/g, '');

      const existingPhone = cleanPhone ? await dbGetOne('borrowers', { phone: cleanPhone }) : null;
      const sameTypeBorrowers = cleanGovType
        ? await dbGetAll('borrowers', { gov_id_type: cleanGovType })
        : [];
      const existingGovId = cleanGovNumber
        ? sameTypeBorrowers.find(
            (b) => String(b.gov_id_number || '').trim().toUpperCase().replace(/\s/g, '') === cleanGovNumber
          )
        : null;

      const validation = validateOnboarding(req.body, req.files, existingPhone, existingGovId);

      if (!validation.isValid) {
        // Clean up temp uploaded files without inserting anything into DB
        [req.files?.photo?.[0], req.files?.gov_id_file?.[0]].forEach((f) => {
          if (f?.path && fs.existsSync(f.path)) fs.unlinkSync(f.path);
        });
        return res.status(400).json({
          status: 'rejected',
          errors: validation.errors,
          error: validation.errors[0] || 'Validation failed'
        });
      }

      const photoUrl = req.files?.photo?.[0]
        ? await uploadFile(req.files.photo[0], 'borrowers/photos')
        : '';
      const govIdUrl = req.files?.gov_id_file?.[0]
        ? await uploadFile(req.files.gov_id_file[0], 'borrowers/ids')
        : '';

      const onboardedBy = req.body.onboarded_by || 'admin';
      const staffMember = await dbGetOne('staff_users', { user_id: onboardedBy });
      const isWorker = staffMember?.role === 'worker';
      const status = isWorker ? 'pending_approval' : 'approved';

      const record = await dbInsert('borrowers', {
        ...validation.normalized,
        photo_url: photoUrl,
        gov_id_url: govIdUrl,
        status,
        rejection_reason: null,
        onboarded_by: onboardedBy
      });

      res.status(201).json({
        borrower: record,
        status,
        errors: []
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

app.patch('/api/borrowers/:id/status', async (req, res) => {
  try {
    const { status, rejection_reason } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved or rejected' });
    }
    const updated = await dbUpdate('borrowers', req.params.id, {
      status,
      rejection_reason: status === 'rejected' ? (rejection_reason || 'Rejected by admin') : null
    });
    if (!updated) return res.status(404).json({ error: 'Borrower not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Loan calculation helper
function calculateLoanSchedule({ principal, interest_rate, interest_type, tenure, frequency }) {
  const P = Number(principal);
  const r = Number(interest_rate) / 100;
  const n = Number(tenure);

  // Convert tenure periods to annual fraction based on frequency or interpret rate per tenure period
  // Standard simple/compound calculation:
  // If user specifies rate as total/annual, let's compute clearly:
  // For example: 10,000 principal, 20% rate, 3 months simple = 2,000 interest -> 12,000 total -> 4,000/month
  let totalInterest = 0;
  if (interest_type === 'compound') {
    const ratePerPeriod = frequency === 'monthly' ? r / 12 : frequency === 'weekly' ? r / 52 : r / 365;
    totalInterest = P * (Math.pow(1 + ratePerPeriod, n) - 1);
  } else {
    // Simple interest: P * r * (n / periodsPerYear) or direct if annual
    const periodsPerYear = frequency === 'monthly' ? 12 : frequency === 'weekly' ? 52 : 365;
    totalInterest = P * r * (n / periodsPerYear);
  }

  // Round to 2 decimal places
  totalInterest = Math.round(totalInterest * 100) / 100;
  const totalPayable = Math.round((P + totalInterest) * 100) / 100;
  const installmentAmount = Math.round((totalPayable / n) * 100) / 100;

  return {
    total_interest: totalInterest,
    total_payable: totalPayable,
    installment_amount: installmentAmount
  };
}

app.get('/api/loans', async (req, res) => {
  try {
    const filter = req.query.borrower_id ? { borrower_id: req.query.borrower_id } : {};
    const loans = await dbGetAll('loans', filter);
    res.json(loans);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/loans', upload.single('collateral_photo'), async (req, res) => {
  try {
    const {
      borrower_id,
      principal,
      interest_rate,
      interest_type = 'simple',
      start_date,
      tenure,
      frequency = 'monthly',
      collateral_type = '',
      collateral_description = '',
      collateral_value = 0,
      created_by = 'admin'
    } = req.body;

    if (!borrower_id || !principal || !interest_rate || !start_date || !tenure) {
      return res.status(400).json({ error: 'All loan fields are required' });
    }

    const borrower = await dbGetOne('borrowers', { id: borrower_id });
    if (!borrower || borrower.status !== 'approved') {
      return res.status(400).json({ error: 'Loan can only be created for an approved borrower' });
    }

    const calc = calculateLoanSchedule({
      principal,
      interest_rate,
      interest_type,
      tenure,
      frequency
    });

    const collateralPhotoUrl = req.file
      ? await uploadFile(req.file, 'loans/collateral')
      : '';

    const allLoans = await dbGetAll('loans');
    const loanNumber = `LN-${new Date().getFullYear()}-${String(allLoans.length + 1).padStart(3, '0')}`;

    const loan = await dbInsert('loans', {
      loan_number: loanNumber,
      borrower_id,
      principal: Number(principal),
      interest_rate: Number(interest_rate),
      interest_type,
      start_date,
      tenure: Number(tenure),
      frequency,
      total_interest: calc.total_interest,
      total_payable: calc.total_payable,
      installment_amount: calc.installment_amount,
      paid_principal: 0,
      paid_interest: 0,
      total_paid: 0,
      remaining_balance: calc.total_payable,
      status: 'active',
      collateral_type,
      collateral_description,
      collateral_value: Number(collateral_value || 0),
      collateral_photo_url: collateralPhotoUrl,
      created_by
    });

    res.status(201).json(loan);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Document Vault (E-signed Promissory Note / Loan Agreement PDF)
app.get('/api/vault', async (req, res) => {
  try {
    const filter = {};
    if (req.query.loan_id) filter.loan_id = req.query.loan_id;
    if (req.query.borrower_id) filter.borrower_id = req.query.borrower_id;
    const docs = await dbGetAll('vault_documents', filter);
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/vault', async (req, res) => {
  try {
    const { loan_id, borrower_id, title, signature_data, signed_by, pdf_base64 } = req.body;
    if (!loan_id || !borrower_id || !signature_data || !pdf_base64) {
      return res.status(400).json({ error: 'Loan ID, signature, and PDF data are required' });
    }
    const pdfUrl = await saveBase64Pdf(pdf_base64, 'vault', `promissory-${loan_id.slice(0, 8)}`);
    const doc = await dbInsert('vault_documents', {
      loan_id,
      borrower_id,
      title: title || 'Promissory Note & Loan Agreement',
      document_type: 'promissory_note',
      signature_data,
      signed_by: signed_by || 'Borrower',
      signed_at: new Date().toISOString(),
      pdf_url: pdfUrl
    });
    res.status(201).json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Repayments & Ledger + Digital Receipt
app.get('/api/repayments', async (req, res) => {
  try {
    const filter = {};
    if (req.query.loan_id) filter.loan_id = req.query.loan_id;
    if (req.query.borrower_id) filter.borrower_id = req.query.borrower_id;
    const repayments = await dbGetAll('repayments', filter);
    res.json(repayments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/repayments', async (req, res) => {
  try {
    const { loan_id, amount, collected_by = 'admin', notes = '' } = req.body;
    const payAmount = Math.round(Number(amount) * 100) / 100;
    if (!loan_id || !payAmount || payAmount <= 0) {
      return res.status(400).json({ error: 'Valid loan ID and positive payment amount required' });
    }

    const loan = await dbGetOne('loans', { id: loan_id });
    if (!loan) return res.status(404).json({ error: 'Loan not found' });
    if (loan.remaining_balance <= 0) {
      return res.status(400).json({ error: 'Loan is already fully paid' });
    }

    const effectivePay = Math.min(payAmount, Number(loan.remaining_balance));

    // Automatic split into Principal and Interest proportional to loan ratio
    const interestRatio = loan.total_payable > 0 ? loan.total_interest / loan.total_payable : 0;
    let interestComponent = Math.round(effectivePay * interestRatio * 100) / 100;
    let principalComponent = Math.round((effectivePay - interestComponent) * 100) / 100;

    // Ensure remaining principal/interest stay balanced on final payment
    const remainingPrincipal = Math.max(0, Number(loan.principal) - Number(loan.paid_principal));
    const remainingInterest = Math.max(0, Number(loan.total_interest) - Number(loan.paid_interest));
    if (effectivePay >= Number(loan.remaining_balance) - 0.01) {
      principalComponent = Math.round(remainingPrincipal * 100) / 100;
      interestComponent = Math.round(remainingInterest * 100) / 100;
    }

    const newPaidPrincipal = Math.round((Number(loan.paid_principal) + principalComponent) * 100) / 100;
    const newPaidInterest = Math.round((Number(loan.paid_interest) + interestComponent) * 100) / 100;
    const newTotalPaid = Math.round((Number(loan.total_paid) + effectivePay) * 100) / 100;
    const newRemainingBalance = Math.max(0, Math.round((Number(loan.total_payable) - newTotalPaid) * 100) / 100);
    const newStatus = newRemainingBalance <= 0.01 ? 'closed' : 'active';

    const updatedLoan = await dbUpdate('loans', loan.id, {
      paid_principal: newPaidPrincipal,
      paid_interest: newPaidInterest,
      total_paid: newTotalPaid,
      remaining_balance: newRemainingBalance,
      status: newStatus
    });

    const allRepayments = await dbGetAll('repayments');
    const receiptNumber = `RCP-${new Date().getFullYear()}-${String(allRepayments.length + 1).padStart(3, '0')}`;

    const receipt = await dbInsert('repayments', {
      receipt_number: receiptNumber,
      loan_id: loan.id,
      borrower_id: loan.borrower_id,
      amount: effectivePay,
      principal_component: principalComponent,
      interest_component: interestComponent,
      running_balance: newRemainingBalance,
      payment_date: new Date().toISOString(),
      collected_by,
      notes
    });

    res.status(201).json({ receipt, loan: updatedLoan });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Tasks (Admin assigns to Workers)
app.get('/api/tasks', async (req, res) => {
  try {
    const filter = req.query.assigned_to ? { assigned_to: req.query.assigned_to } : {};
    const tasks = await dbGetAll('tasks', filter);
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tasks', async (req, res) => {
  try {
    const { title, borrower_id, loan_id, assigned_to, assigned_by = 'admin', due_date, notes } = req.body;
    if (!title || !borrower_id || !assigned_to) {
      return res.status(400).json({ error: 'Title, borrower, and assigned worker are required' });
    }
    const task = await dbInsert('tasks', {
      title,
      borrower_id,
      loan_id: loan_id || null,
      assigned_to,
      assigned_by,
      due_date: due_date || null,
      status: 'pending',
      notes: notes || ''
    });
    res.status(201).json(task);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/tasks/:id', async (req, res) => {
  try {
    const updated = await dbUpdate('tasks', req.params.id, { status: req.body.status });
    if (!updated) return res.status(404).json({ error: 'Task not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

if (!process.env.VERCEL) {
  app.listen(PORT, async () => {
    await ensureSupabaseReady();
    console.log(`Loan Management API running on http://localhost:${PORT} (${useSupabase ? 'Supabase' : 'Local JSON'} mode)`);
  });
}

export default app;
