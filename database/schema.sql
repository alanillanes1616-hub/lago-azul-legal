CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Tabla de Abogados y Administradores
CREATE TABLE IF NOT EXISTS lawyers (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    ci TEXT NOT NULL,
    whatsapp TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    specialties TEXT[] NOT NULL DEFAULT '{}',
    city TEXT NOT NULL,
    years_experience INTEGER NOT NULL DEFAULT 0,
    bar_registration TEXT NOT NULL,
    bio TEXT,
    consultation_mode TEXT NOT NULL DEFAULT 'Ambas',
    rating NUMERIC(2,1) NOT NULL DEFAULT 5.0,
    role TEXT NOT NULL DEFAULT 'lawyer' CHECK (role IN ('lawyer', 'admin')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabla de Clientes (registro ligero)
CREATE TABLE IF NOT EXISTS clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL,
    ci TEXT NOT NULL,
    whatsapp TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabla de Casos / Consultas
CREATE TABLE IF NOT EXISTS cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    lawyer_id UUID REFERENCES lawyers(id) ON DELETE SET NULL,
    specialty TEXT NOT NULL,
    city TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'quoted', 'closed', 'discarded')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Tabla de Comisiones
CREATE TABLE IF NOT EXISTS commissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    lawyer_id UUID NOT NULL REFERENCES lawyers(id) ON DELETE CASCADE,
    agreed_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
    commission_rate NUMERIC(5,2) NOT NULL DEFAULT 15.00,
    commission_amount NUMERIC(10,2) GENERATED ALWAYS AS (ROUND(agreed_amount * commission_rate / 100.0, 2)) STORED,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid')),
    closed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Activar Row Level Security (RLS)
ALTER TABLE lawyers ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE commissions ENABLE ROW LEVEL SECURITY;

-- Función auxiliar para evitar recursión al verificar rol admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM lawyers
        WHERE id = auth.uid() AND role = 'admin'
    );
$$;

-- Políticas para LAWYERS
CREATE POLICY "Public can view approved lawyers"
ON lawyers FOR SELECT
USING (status = 'approved');

CREATE POLICY "Users can view own profile"
ON lawyers FOR SELECT
USING (id = auth.uid());

CREATE POLICY "Users can update own profile"
ON lawyers FOR UPDATE
USING (id = auth.uid());

CREATE POLICY "Admins manage all lawyers"
ON lawyers FOR ALL
USING (is_admin());

-- Políticas para CLIENTS
CREATE POLICY "Anyone can register a client lead"
ON clients FOR INSERT
WITH CHECK (true);

CREATE POLICY "Lawyers can view clients of their cases"
ON clients FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM cases
        WHERE cases.client_id = clients.id AND cases.lawyer_id = auth.uid()
    )
);

CREATE POLICY "Admins manage all clients"
ON clients FOR ALL
USING (is_admin());

-- Políticas para CASES
CREATE POLICY "Anyone can create a case"
ON cases FOR INSERT
WITH CHECK (true);

CREATE POLICY "Lawyers can view assigned cases"
ON cases FOR SELECT
USING (lawyer_id = auth.uid());

CREATE POLICY "Lawyers can update assigned cases"
ON cases FOR UPDATE
USING (lawyer_id = auth.uid());

CREATE POLICY "Admins manage all cases"
ON cases FOR ALL
USING (is_admin());

-- Políticas para COMMISSIONS
CREATE POLICY "Lawyers can view own commissions"
ON commissions FOR SELECT
USING (lawyer_id = auth.uid());

CREATE POLICY "Admins manage all commissions"
ON commissions FOR ALL
USING (is_admin());
