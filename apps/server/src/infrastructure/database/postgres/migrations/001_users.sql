CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL CHECK (password_hash ~ '[^[:space:]]'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_email_canonical CHECK (
    email <> '' AND email = lower(email) AND email !~ '[[:space:]]'
  )
);
