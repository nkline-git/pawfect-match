-- ════════════════════════════════════════════════════════════════════
--  017 — Contact-form messages and sponsored adoptions
--  Run in the Supabase SQL editor after 016_sponsor_tools.sql
-- ════════════════════════════════════════════════════════════════════
--
-- Safe to run before or after deploying the matching app code: the contact
-- form also emails the owner, and sponsorship badges simply don't appear
-- until this table exists.

-- ── 1. Contact form (/contact) ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS contact_messages (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  email      TEXT        NOT NULL CHECK (char_length(email) BETWEEN 3 AND 320 AND email LIKE '%@%'),
  topic      TEXT        NOT NULL DEFAULT 'general' CHECK (topic IN ('general', 'account', 'listing', 'rescue', 'other')),
  message    TEXT        NOT NULL CHECK (char_length(message) BETWEEN 1 AND 4000),
  pet_name   TEXT        CHECK (char_length(pet_name) <= 200),
  pet_ref    TEXT        CHECK (char_length(pet_ref)  <= 200),
  status     TEXT        NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'replied', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;
-- Anyone may send a message; only admins can read or update them
DROP POLICY IF EXISTS "Anyone can send a contact message" ON contact_messages;
CREATE POLICY "Anyone can send a contact message" ON contact_messages FOR INSERT WITH CHECK (status = 'new');
DROP POLICY IF EXISTS "Admins can view contact messages" ON contact_messages;
CREATE POLICY "Admins can view contact messages" ON contact_messages FOR SELECT USING (is_admin());
DROP POLICY IF EXISTS "Admins can update contact messages" ON contact_messages;
CREATE POLICY "Admins can update contact messages" ON contact_messages FOR UPDATE USING (is_admin());

-- ── 2. Sponsored adoptions ──────────────────────────────────────────
-- A local business covers a partner-rescue pet's adoption fee and is
-- credited on that pet ("Adoption fee sponsored by …"). Admin-managed; the
-- money is arranged between the sponsor and the rescue, not stored here.
CREATE TABLE IF NOT EXISTS pet_sponsorships (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id       UUID        NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  sponsor_name TEXT        NOT NULL CHECK (char_length(sponsor_name) BETWEEN 1 AND 120),
  sponsor_url  TEXT        CHECK (sponsor_url IS NULL OR (sponsor_url LIKE 'https://%' AND char_length(sponsor_url) <= 500)),
  amount_cents INTEGER     CHECK (amount_cents IS NULL OR amount_cents BETWEEN 0 AND 10000000),
  message      TEXT        CHECK (char_length(message) <= 160),
  active       BOOLEAN     NOT NULL DEFAULT TRUE,
  starts_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (ends_at IS NULL OR ends_at > starts_at)
);
-- One live sponsorship per pet
CREATE UNIQUE INDEX IF NOT EXISTS pet_sponsorships_one_active ON pet_sponsorships (pet_id) WHERE active;

ALTER TABLE pet_sponsorships ENABLE ROW LEVEL SECURITY;
-- Public: running sponsorships of pets the visitor can already see (the
-- pets policy hides draft rescues' pets, so their sponsorships stay hidden too)
DROP POLICY IF EXISTS "Running sponsorships are public" ON pet_sponsorships;
CREATE POLICY "Running sponsorships are public" ON pet_sponsorships FOR SELECT USING (
  active
  AND starts_at <= now()
  AND (ends_at IS NULL OR ends_at > now())
  AND EXISTS (SELECT 1 FROM pets p WHERE p.id = pet_sponsorships.pet_id)
);
DROP POLICY IF EXISTS "Admins manage sponsorships" ON pet_sponsorships;
CREATE POLICY "Admins manage sponsorships" ON pet_sponsorships FOR ALL USING (is_admin()) WITH CHECK (is_admin());
