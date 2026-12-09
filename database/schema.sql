CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TYPE user_role AS ENUM ('admin', 'lawyer');
CREATE TYPE account_status AS ENUM ('pending', 'approved', 'suspended');
CREATE TYPE case_status AS ENUM ('new', 'contacted', 'quoted', 'closed', 'discarded');
CREATE TYPE payment_status AS ENUM ('pending', 'paid');

CREATE TABLE lawyers (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name VARCHAR(150) NOT NULL,
    ci VARCHAR(20) UNIQUE NOT NULL,
    whatsapp VARCHAR(20) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    specialties TEXT[] NOT NULL,
    city VARCHAR(80) NOT NULL,
    years_experience INT DEFAULT 0,
    bar_registration VARCHAR(50) NOT NULL,
    bio TEXT,
    consultation_mode VARCHAR(30) DEFAULT 'both',
    rating NUMERIC(3,2) DEFAULT 5.00,
    role user_role DEFAULT 'lawyer',
    status account_status DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE clients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name VARCHAR(150) NOT NULL,
    ci VARCHAR(20) UNIQUE NOT NULL,
    whatsapp VARCHAR(20) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE cases (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    lawyer_id UUID REFERENCES lawyers(id) ON DELETE SET NULL,
    specialty VARCHAR(80) NOT NULL,
    city VARCHAR(80) NOT NULL,
    description TEXT NOT NULL,
    status case_status DEFAULT 'new',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE commissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    case_id UUID UNIQUE NOT NULL REFERENCES cases(id) ON DELETE RESTRICT,
    lawyer_id UUID NOT NULL REFERENCES lawyers(id) ON DELETE RESTRICT,
    agreed_amount NUMERIC(10,2) NOT NULL,
    commission_rate NUMERIC(5,2) NOT NULL,
    commission_amount NUMERIC(10,2) GENERATED ALWAYS AS (agreed_amount * (commission_rate / 100)) STORED,
    status payment_status DEFAULT 'pending',
    closed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_lawyers_status_city ON lawyers(status, city);
CREATE INDEX idx_cases_lawyer_status ON cases(lawyer_id, status);
CREATE INDEX idx_clients_ci ON clients(ci);

ALTER TABLE lawyers ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE commissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view approved lawyers"
ON lawyers FOR SELECT
USING (status = 'approved');

CREATE POLICY "Lawyers can view own profile"
ON lawyers FOR SELECT
USING (auth.uid() = id);

CREATE POLICY "Lawyers can update own profile"
ON lawyers FOR UPDATE
USING (auth.uid() = id);

CREATE POLICY "Public can insert clients"
ON clients FOR INSERT
WITH CHECK (true);

CREATE POLICY "Public can insert cases"
ON cases FOR INSERT
WITH CHECK (true);

CREATE POLICY "Lawyers can view assigned cases"
ON cases FOR SELECT
USING (auth.uid() = lawyer_id);

CREATE POLICY "Lawyers can update assigned cases"
ON cases FOR UPDATE
USING (auth.uid() = lawyer_id);

CREATE POLICY "Lawyers can view own commissions"
ON commissions FOR SELECT
USING (auth.uid() = lawyer_id);
