CREATE TABLE IF NOT EXISTS accounts (
  id uuid PRIMARY KEY, google_sub text UNIQUE NOT NULL, email text NOT NULL, name text NOT NULL,
  email_authoritative boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS accounts_email_idx ON accounts (lower(email));
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY, account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_exp_idx ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS oauth_states (
  state_hash text PRIMARY KEY, nonce text NOT NULL, verifier text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS records (
  id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  record_date date NOT NULL, kind text NOT NULL CHECK (kind IN ('visit','report','prescription','allergy','condition','note')),
  payload text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS records_owner_idx ON records(owner_id,record_date DESC);
CREATE TABLE IF NOT EXISTS reminders (
  id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  due_at timestamptz NOT NULL, payload text NOT NULL, done boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS record_shares (
  id uuid PRIMARY KEY, record_id uuid NOT NULL REFERENCES records(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  recipient_email text NOT NULL, recipient_id uuid REFERENCES accounts(id) ON DELETE CASCADE,
  invite_hash text UNIQUE NOT NULL, status text NOT NULL CHECK(status IN ('pending','active','revoked')),
  expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), accepted_at timestamptz
);
CREATE INDEX IF NOT EXISTS shares_recipient_idx ON record_shares(recipient_id,status,expires_at);
CREATE TABLE IF NOT EXISTS partners (
  id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK(kind IN ('pharmacy','doctor','delivery','insurance','health_plan')),
  name text NOT NULL, city text NOT NULL, registration text NOT NULL,
  website text NOT NULL DEFAULT '', details text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','rejected','suspended')),
  review_note text, reviewed_by uuid REFERENCES accounts(id), reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS partners_directory_idx ON partners(kind,status,city);
CREATE TABLE IF NOT EXISTS service_requests (
  id uuid PRIMARY KEY, patient_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  partner_id uuid NOT NULL REFERENCES partners(id), delivery_partner_id uuid REFERENCES partners(id),
  kind text NOT NULL CHECK(kind IN ('medicine','consultation','insurance','health_plan')),
  status text NOT NULL, details text NOT NULL, quote text, response text, fulfillment text,
  version integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS requests_patient_idx ON service_requests(patient_id,created_at DESC);
CREATE INDEX IF NOT EXISTS requests_partner_idx ON service_requests(partner_id,created_at DESC);
CREATE INDEX IF NOT EXISTS requests_delivery_idx ON service_requests(delivery_partner_id,created_at DESC);
CREATE TABLE IF NOT EXISTS request_events (
  id uuid PRIMARY KEY, request_id uuid NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  actor_role text NOT NULL, status text NOT NULL, occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS consultation_messages (
  id uuid PRIMARY KEY, request_id uuid NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES accounts(id), payload text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS consultation_messages_request_idx ON consultation_messages(request_id,created_at);
CREATE TABLE IF NOT EXISTS security_audit (
  id uuid PRIMARY KEY, account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
  action text NOT NULL, resource_id uuid, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_account_idx ON security_audit(account_id,created_at DESC);
CREATE TABLE IF NOT EXISTS record_documents (
  record_id uuid PRIMARY KEY REFERENCES records(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  payload text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS consultation_record_shares (
  id uuid PRIMARY KEY, request_id uuid NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  record_id uuid NOT NULL REFERENCES records(id) ON DELETE CASCADE, owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
  UNIQUE(request_id,record_id)
);
CREATE TABLE IF NOT EXISTS workflow_jobs (
  id uuid PRIMARY KEY, job_key text UNIQUE NOT NULL, recipient_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK(kind IN ('request_status','reminder_due','consultation_due','consultation_message','family_access','provider_review')),
  resource_id uuid NOT NULL, expected_status text NOT NULL DEFAULT '', run_at timestamptz NOT NULL DEFAULT now(),
  state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','completed','skipped')), created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS jobs_due_idx ON workflow_jobs(state,run_at,recipient_id);
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY, job_key text NOT NULL UNIQUE REFERENCES workflow_jobs(job_key) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind text NOT NULL, resource_id uuid NOT NULL, message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz
);
CREATE INDEX IF NOT EXISTS notifications_account_idx ON notifications(account_id,created_at DESC);
