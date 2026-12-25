-- ============================================================================
-- VORFÍNE Mobile App - Supabase Database Schema & Row Level Security (RLS)
-- Modul 4 - Step 5: SQL Schema & Cloud Database Operations
-- ============================================================================

-- 1. TABEL TRANSAKSI KEUANGAN (transactions)
-- Menyimpan seluruh riwayat pemasukan dan pengeluaran pengguna
create table if not exists public.transactions (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references auth.users(id) on delete cascade not null,
    title text not null,
    amount numeric not null default 0,
    type text not null check (type in ('income', 'expense')),
    category text default 'Lainnya',
    date text not null,
    note text,
    balance text,
    created_at timestamptz default now() not null
);

-- Indeks untuk mengoptimalkan performa query per user dan pengurutan waktu
create index if not exists idx_transactions_user_id on public.transactions(user_id);
create index if not exists idx_transactions_created_at on public.transactions(user_id, created_at desc);

-- Aktifkan Row Level Security (RLS) pada tabel transactions
alter table public.transactions enable row level security;

-- Kebijakan RLS untuk tabel transactions:
-- a. SELECT: Pengguna hanya dapat membaca transaksi miliknya sendiri
create policy "Users can view their own transactions"
on public.transactions for select
using (auth.uid() = user_id);

-- b. INSERT: Pengguna hanya dapat menambahkan transaksi atas nama user_id miliknya
create policy "Users can insert their own transactions"
on public.transactions for insert
with check (auth.uid() = user_id);

-- c. UPDATE: Pengguna hanya dapat memperbarui transaksi miliknya sendiri
create policy "Users can update their own transactions"
on public.transactions for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- d. DELETE: Pengguna hanya dapat menghapus transaksi miliknya sendiri
create policy "Users can delete their own transactions"
on public.transactions for delete
using (auth.uid() = user_id);


-- 2. TABEL AKTIVITAS & JADWAL HARIAN (activities)
-- Menyimpan agenda kegiatan, rutinitas, dan jadwal produktivitas pengguna
create table if not exists public.activities (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references auth.users(id) on delete cascade not null,
    title text not null,
    category text default 'Rutinitas',
    date text not null,
    time text not null default '08:00',
    completed boolean default false not null,
    reminder_enabled boolean default false,
    created_at timestamptz default now() not null
);

-- Indeks untuk mengoptimalkan performa query jadwal per user
create index if not exists idx_activities_user_id on public.activities(user_id);
create index if not exists idx_activities_date on public.activities(user_id, date);

-- Aktifkan Row Level Security (RLS) pada tabel activities
alter table public.activities enable row level security;

-- Kebijakan RLS untuk tabel activities:
-- a. SELECT: Pengguna hanya dapat membaca jadwal aktivitas miliknya sendiri
create policy "Users can view their own activities"
on public.activities for select
using (auth.uid() = user_id);

-- b. INSERT: Pengguna hanya dapat membuat jadwal atas nama user_id miliknya
create policy "Users can insert their own activities"
on public.activities for insert
with check (auth.uid() = user_id);

-- c. UPDATE: Pengguna hanya dapat memperbarui jadwal miliknya sendiri
create policy "Users can update their own activities"
on public.activities for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- d. DELETE: Pengguna hanya dapat menghapus jadwal miliknya sendiri
create policy "Users can delete their own activities"
on public.activities for delete
using (auth.uid() = user_id);


-- 3. TABEL TARGET ANGGARAN PENGGUNA (user_budgets)
-- Menyimpan batas budget harian, bulanan, dan tahunan per pengguna agar sinkron lintas perangkat
create table if not exists public.user_budgets (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references auth.users(id) on delete cascade not null unique,
    daily_budget numeric not null default 0,
    monthly_budget numeric not null default 0,
    yearly_budget numeric not null default 0,
    updated_at timestamptz default now() not null
);

alter table public.user_budgets enable row level security;

create policy "Users can view their own budget"
on public.user_budgets for select
using (auth.uid() = user_id);

create policy "Users can insert their own budget"
on public.user_budgets for insert
with check (auth.uid() = user_id);

create policy "Users can update their own budget"
on public.user_budgets for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
