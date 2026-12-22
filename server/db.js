import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const baseWritableDir = process.env.VERCEL ? path.join(os.tmpdir(), 'loanflow') : __dirname;
const DATA_DIR = path.join(baseWritableDir, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
export const UPLOADS_DIR = path.join(baseWritableDir, 'uploads');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
export const supabaseBucket = process.env.SUPABASE_BUCKET || 'loan-documents';
export const useSupabase = Boolean(supabaseUrl && supabaseKey);

export const supabase = useSupabase ? createClient(supabaseUrl, supabaseKey) : null;

let initPromise = null;
export function ensureSupabaseReady() {
  if (!useSupabase) return Promise.resolve();
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
      const { data: buckets } = await supabase.storage.listBuckets();
      if (!buckets?.some((b) => b.name === supabaseBucket)) {
        await supabase.storage.createBucket(supabaseBucket, { public: true });
      }
      const { data: existingStaff } = await supabase.from('staff_users').select('id').limit(1);
      if (!existingStaff || existingStaff.length === 0) {
        await supabase.from('staff_users').insert([
          {
            id: crypto.randomUUID(),
            user_id: 'admin',
            password_hash: 'admin123',
            name: 'Rajesh Sharma (Lender)',
            role: 'admin',
            phone: '9876543210'
          },
          {
            id: crypto.randomUUID(),
            user_id: 'worker1',
            password_hash: 'worker123',
            name: 'Vikram Patel',
            role: 'worker',
            phone: '9876500001'
          },
          {
            id: crypto.randomUUID(),
            user_id: 'worker2',
            password_hash: 'worker123',
            name: 'Suresh Nair',
            role: 'worker',
            phone: '9876500002'
          }
        ]);
        console.log('Seeded default staff_users (admin, worker1, worker2) into Supabase');
      }
    } catch (err) {
      console.error('Supabase initialization warning:', err.message);
    }
  })();
  return initPromise;
}

const defaultSeedData = () => ({
  staff_users: [
    {
      id: 'staff-admin-1',
      user_id: 'admin',
      password_hash: 'admin123',
      name: 'Rajesh Sharma (Lender)',
      role: 'admin',
      phone: '9876543210',
      created_at: new Date().toISOString()
    },
    {
      id: 'staff-worker-1',
      user_id: 'worker1',
      password_hash: 'worker123',
      name: 'Vikram Patel',
      role: 'worker',
      phone: '9876500001',
      created_at: new Date().toISOString()
    },
    {
      id: 'staff-worker-2',
      user_id: 'worker2',
      password_hash: 'worker123',
      name: 'Suresh Nair',
      role: 'worker',
      phone: '9876500002',
      created_at: new Date().toISOString()
    }
  ],
  borrowers: [
    {
      id: 'bor-1',
      name: 'Amit Kumar',
      phone: '9811122233',
      email: 'amit.kumar@example.com',
      address: '42 MG Road, Sector 14, Pune',
      photo_url: '',
      gov_id_type: 'aadhar',
      gov_id_number: '234567890123',
      gov_id_url: '',
      consent_given: true,
      status: 'approved',
      rejection_reason: null,
      onboarded_by: 'admin',
      created_at: new Date(Date.now() - 86400000 * 10).toISOString()
    }
  ],
  loans: [
    {
      id: 'loan-1',
      loan_number: 'LN-2026-001',
      borrower_id: 'bor-1',
      principal: 10000,
      interest_rate: 20,
      interest_type: 'simple',
      start_date: new Date(Date.now() - 86400000 * 10).toISOString().split('T')[0],
      tenure: 3,
      frequency: 'monthly',
      total_interest: 2000,
      total_payable: 12000,
      installment_amount: 4000,
      paid_principal: 3333.33,
      paid_interest: 666.67,
      total_paid: 4000,
      remaining_balance: 8000,
      status: 'active',
      collateral_type: 'Gold',
      collateral_description: '18g Gold Chain (22K)',
      collateral_value: 25000,
      collateral_photo_url: '',
      created_by: 'admin',
      created_at: new Date(Date.now() - 86400000 * 10).toISOString()
    }
  ],
  vault_documents: [],
  repayments: [
    {
      id: 'rep-1',
      receipt_number: 'RCP-2026-001',
      loan_id: 'loan-1',
      borrower_id: 'bor-1',
      amount: 4000,
      principal_component: 3333.33,
      interest_component: 666.67,
      running_balance: 8000,
      payment_date: new Date(Date.now() - 86400000 * 2).toISOString(),
      collected_by: 'worker1',
      notes: '1st monthly installment collected via cash',
      created_at: new Date(Date.now() - 86400000 * 2).toISOString()
    }
  ],
  tasks: [
    {
      id: 'task-1',
      title: 'Collect 2nd installment from Amit Kumar',
      borrower_id: 'bor-1',
      loan_id: 'loan-1',
      assigned_to: 'worker1',
      assigned_by: 'admin',
      due_date: new Date(Date.now() + 86400000 * 5).toISOString().split('T')[0],
      status: 'pending',
      notes: 'Collect Rs 4,000 monthly installment and issue digital receipt.',
      created_at: new Date().toISOString()
    }
  ]
});

function readLocalDb() {
  if (!fs.existsSync(DB_FILE)) {
    const seed = defaultSeedData();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2));
    return seed;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
}

function writeLocalDb(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

export async function dbGetAll(table, filters = {}) {
  if (useSupabase) {
    let query = supabase.from(table).select('*').order('created_at', { ascending: false });
    for (const [k, v] of Object.entries(filters)) {
      if (v !== undefined && v !== null) query = query.eq(k, v);
    }
    const { data, error } = await query;
    if (error) throw error;
    return data;
  }
  const db = readLocalDb();
  let rows = db[table] || [];
  for (const [k, v] of Object.entries(filters)) {
    if (v !== undefined && v !== null) {
      rows = rows.filter((r) => r[k] === v);
    }
  }
  return [...rows].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

export async function dbGetOne(table, filters) {
  const rows = await dbGetAll(table, filters);
  return rows[0] || null;
}

export async function dbInsert(table, record) {
  const newRecord = {
    id: record.id || crypto.randomUUID(),
    created_at: record.created_at || new Date().toISOString(),
    ...record
  };
  if (useSupabase) {
    const { data, error } = await supabase.from(table).insert(newRecord).select().single();
    if (error) throw error;
    return data;
  }
  const db = readLocalDb();
  if (!db[table]) db[table] = [];
  db[table].push(newRecord);
  writeLocalDb(db);
  return newRecord;
}

export async function dbUpdate(table, id, patch) {
  if (useSupabase) {
    const { data, error } = await supabase.from(table).update(patch).eq('id', id).select().single();
    if (error) throw error;
    return data;
  }
  const db = readLocalDb();
  const idx = (db[table] || []).findIndex((r) => r.id === id);
  if (idx === -1) return null;
  db[table][idx] = { ...db[table][idx], ...patch };
  writeLocalDb(db);
  return db[table][idx];
}

export async function uploadFile(file, folder = 'general') {
  if (!file) return '';
  const ext = path.extname(file.originalname || '') || '.bin';
  const filename = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;

  if (useSupabase) {
    const buffer = fs.readFileSync(file.path);
    const { error } = await supabase.storage
      .from(supabaseBucket)
      .upload(filename, buffer, { contentType: file.mimetype, upsert: true });
    fs.unlinkSync(file.path);
    if (error) throw error;
    const { data } = supabase.storage.from(supabaseBucket).getPublicUrl(filename);
    return data.publicUrl;
  }

  const targetDir = path.join(UPLOADS_DIR, folder);
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
  const targetPath = path.join(UPLOADS_DIR, filename);
  fs.renameSync(file.path, targetPath);
  return `/uploads/${filename}`;
}

export async function saveBase64Pdf(base64Data, folder = 'vault', baseName = 'agreement') {
  const cleanBase64 = base64Data.replace(/^data:application\/pdf;base64,/, '').replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(cleanBase64, 'base64');
  const filename = `${folder}/${baseName}-${Date.now()}.pdf`;

  if (useSupabase) {
    const { error } = await supabase.storage
      .from(supabaseBucket)
      .upload(filename, buffer, { contentType: 'application/pdf', upsert: true });
    if (error) throw error;
    const { data } = supabase.storage.from(supabaseBucket).getPublicUrl(filename);
    return data.publicUrl;
  }

  const targetDir = path.join(UPLOADS_DIR, folder);
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
  const targetPath = path.join(UPLOADS_DIR, filename);
  fs.writeFileSync(targetPath, buffer);
  return `/uploads/${filename}`;
}
