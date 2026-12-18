-- Additive, non-destructive Physiyoga Clinic CRM upgrade (zero DROP/DELETE statements)

-- 1. Extend existing billing_patients with CRM lifecycle fields
alter table public.billing_patients
  add column if not exists status text not null default 'Active',
  add column if not exists referral_source text default 'Walk-in / Direct',
  add column if not exists assigned_clinician text default 'Dr. Swetha R. M. (PT)',
  add column if not exists diagnosis text,
  add column if not exists email text,
  add column if not exists notes text;

-- 2. Extend existing patient_sessions with payment mode, clinician, and invoice link
alter table public.patient_sessions
  add column if not exists payment_mode text not null default 'UPI',
  add column if not exists clinician_name text not null default 'Dr. Swetha R. M. (PT)',
  add column if not exists invoice_id bigint;

create index if not exists idx_patient_sessions_name_date
  on public.patient_sessions (patient_name, session_date desc);

-- 3. Clinic Appointments table (persists calendar slots in Supabase)
create table if not exists public.clinic_appointments (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  patient_name text not null,
  phone_number text,
  appointment_date text not null,
  appointment_time text not null,
  status text not null default 'Scheduled',
  clinician_name text not null default 'Dr. Swetha R. M. (PT)',
  notes text
);

create index if not exists idx_clinic_appointments_date
  on public.clinic_appointments (appointment_date, appointment_time);
create index if not exists idx_clinic_appointments_patient
  on public.clinic_appointments (patient_name);

alter table public.clinic_appointments enable row level security;
grant select, insert, update, delete on public.clinic_appointments to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'clinic_appointments'
      and policyname = 'Enable all access for clinic_appointments'
  ) then
    create policy "Enable all access for clinic_appointments"
      on public.clinic_appointments for all to anon, authenticated using (true) with check (true);
  end if;
end $$;

-- 4. Clinical SOAP Notes table (with pain score tracking)
create table if not exists public.clinical_soap_notes (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  patient_name text not null,
  session_date text not null,
  pain_score smallint check (pain_score is null or (pain_score >= 0 and pain_score <= 10)),
  clinician_name text not null default 'Dr. Swetha R. M. (PT)',
  subjective text not null,
  objective text not null,
  assessment text not null,
  plan text not null
);

create index if not exists idx_clinical_soap_notes_patient_date
  on public.clinical_soap_notes (patient_name, session_date desc);

alter table public.clinical_soap_notes enable row level security;
grant select, insert, update, delete on public.clinical_soap_notes to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'clinical_soap_notes'
      and policyname = 'Enable all access for clinical_soap_notes'
  ) then
    create policy "Enable all access for clinical_soap_notes"
      on public.clinical_soap_notes for all to anon, authenticated using (true) with check (true);
  end if;
end $$;

-- 5. Leads & Inquiry Pipeline table (captures website bookings + manual leads)
create table if not exists public.clinic_leads (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  full_name text not null,
  phone_number text,
  email text,
  service_requested text,
  preferred_date text,
  preferred_time text,
  stage text not null default 'New',
  referral_source text not null default 'Website',
  follow_up_date text,
  notes text
);

create index if not exists idx_clinic_leads_stage_created
  on public.clinic_leads (stage, created_at desc);

alter table public.clinic_leads enable row level security;
grant select, insert, update, delete on public.clinic_leads to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'clinic_leads'
      and policyname = 'Enable all access for clinic_leads'
  ) then
    create policy "Enable all access for clinic_leads"
      on public.clinic_leads for all to anon, authenticated using (true) with check (true);
  end if;
end $$;

-- 6. Personalized Home Exercise Plans (HEP) table
create table if not exists public.patient_hep_plans (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  patient_name text not null,
  phone_number text,
  exercise_name text not null,
  dosage text not null,
  instructions text,
  video_url text,
  assigned_by text not null default 'Dr. Swetha R. M. (PT)',
  is_active boolean not null default true
);

create index if not exists idx_patient_hep_patient
  on public.patient_hep_plans (patient_name, is_active);
create index if not exists idx_patient_hep_phone
  on public.patient_hep_plans (phone_number);

alter table public.patient_hep_plans enable row level security;
grant select, insert, update, delete on public.patient_hep_plans to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'patient_hep_plans'
      and policyname = 'Enable all access for patient_hep_plans'
  ) then
    create policy "Enable all access for patient_hep_plans"
      on public.patient_hep_plans for all to anon, authenticated using (true) with check (true);
  end if;
end $$;

-- 7. Saved GST Invoice Ledger table
create table if not exists public.clinic_invoices (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  bill_no text not null unique,
  invoice_date text not null,
  patient_name text not null,
  phone_number text,
  include_gst boolean not null default true,
  cgst_rate numeric(5,2) not null default 9.00,
  sgst_rate numeric(5,2) not null default 9.00,
  gst_mode text not null default 'exclusive',
  taxable_subtotal numeric(12,2) not null default 0,
  cgst_amount numeric(12,2) not null default 0,
  sgst_amount numeric(12,2) not null default 0,
  grand_total numeric(12,2) not null default 0,
  paid_amount numeric(12,2) not null default 0,
  balance_due numeric(12,2) not null default 0,
  payment_mode text not null default 'UPI',
  clinician_name text not null default 'Dr. Swetha R. M. (PT)',
  items_json jsonb not null default '[]'::jsonb
);

create index if not exists idx_clinic_invoices_date
  on public.clinic_invoices (invoice_date desc);
create index if not exists idx_clinic_invoices_patient
  on public.clinic_invoices (patient_name);

alter table public.clinic_invoices enable row level security;
grant select, insert, update, delete on public.clinic_invoices to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'clinic_invoices'
      and policyname = 'Enable all access for clinic_invoices'
  ) then
    create policy "Enable all access for clinic_invoices"
      on public.clinic_invoices for all to anon, authenticated using (true) with check (true);
  end if;
end $$;

-- 8. Single-row Clinic Settings table
create table if not exists public.clinic_settings (
  id integer primary key default 1 check (id = 1),
  updated_at timestamptz not null default now(),
  clinic_name text not null default 'Physiyoga',
  clinic_address text not null default 'No 9, First Floor, Bharath Housing Society, 60 Feet Road, Thurahalli Rd, Near Gubbalala Lake, Bengaluru, Karnataka 560061',
  clinic_phone text not null default '+91 9606044310',
  clinic_email text not null default 'dr.swetha@physiyoga.in',
  gstin text not null default '29PXXPS1750Q1ZS',
  default_cgst numeric(5,2) not null default 9.00,
  default_sgst numeric(5,2) not null default 9.00,
  invoice_prefix text not null default 'PY',
  next_invoice_seq integer not null default 1,
  google_review_url text not null default 'https://g.page/r/physiyoga/review',
  clinicians jsonb not null default '["Dr. Swetha R. M. (PT)"]'::jsonb,
  rate_card jsonb not null default '[
    {"therapy": "Musculoskeletal Physiotherapy", "fee": 1000},
    {"therapy": "Orthopedic Therapy", "fee": 1000},
    {"therapy": "Spine Rehabilitation", "fee": 1200},
    {"therapy": "Therapeutic Yoga Session", "fee": 1000},
    {"therapy": "Dry Needling Treatment", "fee": 1200},
    {"therapy": "Physiyoga", "fee": 1000}
  ]'::jsonb,
  whatsapp_templates jsonb not null default '{
    "reminder": "Hi {name}, friendly reminder for your Physiyoga session on {date} at {time} with {clinician}. Location: No 9, Bharath Housing Society, Thurahalli Rd, Bengaluru. See you soon!",
    "consent": "Hi {name}, ahead of your visit to Physiyoga Clinic, please complete your digital intake & consent form here: {link}",
    "portal": "Hi {name}, you can track your recovery progress, personalized home exercises, and session receipts anytime on your Physiyoga Patient Portal: {link}",
    "payment": "Hi {name}, this is a gentle reminder from Physiyoga Clinic regarding your pending balance of ₹{balance}. You may settle via UPI or at the clinic. Thank you!",
    "review": "Hi {name}, we hope you are feeling stronger and moving pain-free! If you had a great experience at Physiyoga Clinic, we would truly appreciate a quick Google review: {link}"
  }'::jsonb
);

alter table public.clinic_settings enable row level security;
grant select, insert, update, delete on public.clinic_settings to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'clinic_settings'
      and policyname = 'Enable all access for clinic_settings'
  ) then
    create policy "Enable all access for clinic_settings"
      on public.clinic_settings for all to anon, authenticated using (true) with check (true);
  end if;
end $$;

insert into public.clinic_settings (id) values (1) on conflict (id) do nothing;

