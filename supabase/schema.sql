-- Supabase Schema for Loan Management System
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Staff Users (Lender/Admin and Workers)
create table if not exists staff_users (
  id uuid primary key default uuid_generate_v4(),
  user_id text unique not null,
  password_hash text not null,
  name text not null,
  role text not null check (role in ('admin', 'worker')),
  phone text,
  created_at timestamptz default now()
);

-- 2. Borrowers
create table if not exists borrowers (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  phone text unique not null,
  email text not null,
  address text not null,
  photo_url text,
  gov_id_type text not null check (gov_id_type in ('aadhar', 'pan', 'voter')),
  gov_id_number text not null,
  gov_id_url text,
  consent_given boolean not null default false,
  status text not null check (status in ('approved', 'pending_approval', 'rejected')),
  rejection_reason text,
  onboarded_by text not null,
  created_at timestamptz default now(),
  unique (gov_id_type, gov_id_number)
);

-- 3. Loans
create table if not exists loans (
  id uuid primary key default uuid_generate_v4(),
  loan_number text unique not null,
  borrower_id uuid references borrowers(id) on delete cascade,
  principal numeric(12, 2) not null,
  interest_rate numeric(5, 2) not null,
  interest_type text not null check (interest_type in ('simple', 'compound')),
  start_date date not null,
  tenure integer not null,
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly')),
  total_interest numeric(12, 2) not null,
  total_payable numeric(12, 2) not null,
  installment_amount numeric(12, 2) not null,
  paid_principal numeric(12, 2) not null default 0,
  paid_interest numeric(12, 2) not null default 0,
  total_paid numeric(12, 2) not null default 0,
  remaining_balance numeric(12, 2) not null,
  status text not null default 'active' check (status in ('active', 'closed')),
  collateral_type text,
  collateral_description text,
  collateral_value numeric(12, 2),
  collateral_photo_url text,
  created_by text not null,
  created_at timestamptz default now()
);

-- 4. Document Vault (E-signed Promissory Notes & Loan Agreements)
create table if not exists vault_documents (
  id uuid primary key default uuid_generate_v4(),
  loan_id uuid references loans(id) on delete cascade,
  borrower_id uuid references borrowers(id) on delete cascade,
  title text not null,
  document_type text not null default 'promissory_note',
  signature_data text not null,
  signed_by text not null,
  signed_at timestamptz default now(),
  pdf_url text not null,
  created_at timestamptz default now()
);

-- 5. Repayments & Ledger + Digital Receipts
create table if not exists repayments (
  id uuid primary key default uuid_generate_v4(),
  receipt_number text unique not null,
  loan_id uuid references loans(id) on delete cascade,
  borrower_id uuid references borrowers(id) on delete cascade,
  amount numeric(12, 2) not null,
  principal_component numeric(12, 2) not null,
  interest_component numeric(12, 2) not null,
  running_balance numeric(12, 2) not null,
  payment_date timestamptz default now(),
  collected_by text not null,
  notes text,
  created_at timestamptz default now()
);

-- 6. Tasks (Admin assigns collection/follow-up tasks to Workers)
create table if not exists tasks (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  borrower_id uuid references borrowers(id) on delete cascade,
  loan_id uuid references loans(id) on delete set null,
  assigned_to text not null,
  assigned_by text not null,
  due_date date,
  status text not null default 'pending' check (status in ('pending', 'completed')),
  notes text,
  created_at timestamptz default now()
);

-- Permissions & RLS (for Node.js API access)
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;

alter table staff_users disable row level security;
alter table borrowers disable row level security;
alter table loans disable row level security;
alter table vault_documents disable row level security;
alter table repayments disable row level security;
alter table tasks disable row level security;

-- Storage buckets (create via Supabase Dashboard or API)
-- insert into storage.buckets (id, name, public) values ('loan-documents', 'loan-documents', true) on conflict do nothing;
