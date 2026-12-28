CREATE TABLE preferences (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme text NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  language text NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ka', 'ru')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
