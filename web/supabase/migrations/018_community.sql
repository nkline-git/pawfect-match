-- ════════════════════════════════════════════════════════════════════
--  018 — Community overhaul: photos, local posts, comments, RSVPs,
--        and the moderation gaps found while building them
--  Run in the Supabase SQL editor after 017_contact_and_sponsored_adoptions.sql
--  Safe to run more than once.
-- ════════════════════════════════════════════════════════════════════
--
-- Fixes:
--   * Admin "Hide content" set hidden = true, but posts/events were still
--     publicly readable (and the page never filtered them). Read policies
--     now skip hidden rows for everyone but the author and admins.
--   * Owners' UPDATE policies allowed every column, so an author could
--     un-hide their own hidden post/event or write any like count. Those
--     columns are now pinned for non-admin clients.
--   * No server-side limit on how fast one account can post.
--
-- Adds:
--   * community_posts: image_path (own folder in pet-photos), city + coarse
--     city-centre coordinates for "near me", comment_count
--   * post_comments (with reports + admin hide)
--   * events: city + coordinates for "near me", going_count
--   * event_rsvps ("I'm going"; only you can see your own RSVP)

-- ── 1. Posts: new columns ─────────────────────────────────────────
ALTER TABLE community_posts
  ADD COLUMN IF NOT EXISTS image_path    TEXT,
  ADD COLUMN IF NOT EXISTS city          TEXT,
  ADD COLUMN IF NOT EXISTS lat           DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lon           DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS comment_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE community_posts DROP CONSTRAINT IF EXISTS community_posts_image_path_check;
ALTER TABLE community_posts ADD CONSTRAINT community_posts_image_path_check
  CHECK (image_path IS NULL OR image_path ~ '^community/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$');

ALTER TABLE community_posts DROP CONSTRAINT IF EXISTS community_posts_city_check;
ALTER TABLE community_posts ADD CONSTRAINT community_posts_city_check
  CHECK (city IS NULL OR char_length(city) <= 80);

-- Read: hidden posts only for their author and admins
DROP POLICY IF EXISTS "Posts are publicly readable" ON community_posts;
CREATE POLICY "Posts are publicly readable"
  ON community_posts FOR SELECT
  USING (NOT hidden OR auth.uid() = user_id OR is_admin());

-- Create: photos must live in the author's own community/<uid>/ folder
DROP POLICY IF EXISTS "Authenticated users can create posts" ON community_posts;
CREATE POLICY "Authenticated users can create posts"
  ON community_posts FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND (image_path IS NULL OR image_path LIKE 'community/' || auth.uid()::text || '/%')
  );

DROP POLICY IF EXISTS "Users can update their own posts" ON community_posts;
CREATE POLICY "Users can update their own posts"
  ON community_posts FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND (image_path IS NULL OR image_path LIKE 'community/' || auth.uid()::text || '/%')
  );

CREATE INDEX IF NOT EXISTS community_posts_visible_idx
  ON community_posts (created_at DESC) WHERE NOT hidden;

-- ── 2. Comments ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS post_comments (
  id         UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id    UUID        NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content    TEXT        NOT NULL CHECK (char_length(content) BETWEEN 1 AND 500),
  hidden     BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS post_comments_post_idx ON post_comments (post_id, created_at);
CREATE INDEX IF NOT EXISTS post_comments_user_idx ON post_comments (user_id, created_at DESC);

ALTER TABLE post_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Comments are publicly readable" ON post_comments;
CREATE POLICY "Comments are publicly readable"
  ON post_comments FOR SELECT
  USING (NOT hidden OR auth.uid() = user_id OR is_admin());

DROP POLICY IF EXISTS "Users can comment as themselves" ON post_comments;
CREATE POLICY "Users can comment as themselves"
  ON post_comments FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM community_posts p WHERE p.id = post_id AND NOT p.hidden)
  );

DROP POLICY IF EXISTS "Users can delete their own comments" ON post_comments;
CREATE POLICY "Users can delete their own comments"
  ON post_comments FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can update comments" ON post_comments;
CREATE POLICY "Admins can update comments"
  ON post_comments FOR UPDATE USING (is_admin());

DROP POLICY IF EXISTS "Admins can delete comments" ON post_comments;
CREATE POLICY "Admins can delete comments"
  ON post_comments FOR DELETE USING (is_admin());

-- Visible-comment counter on the post (RLS stops clients writing other
-- people's posts, so the trigger runs as the function owner)
CREATE OR REPLACE FUNCTION sync_post_comment_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  pid UUID := COALESCE(NEW.post_id, OLD.post_id);
BEGIN
  UPDATE community_posts
     SET comment_count = (SELECT COUNT(*) FROM post_comments c WHERE c.post_id = pid AND NOT c.hidden)
   WHERE id = pid;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS post_comments_count_sync ON post_comments;
CREATE TRIGGER post_comments_count_sync
  AFTER INSERT OR DELETE OR UPDATE OF hidden ON post_comments
  FOR EACH ROW EXECUTE FUNCTION sync_post_comment_count();

-- ── 3. Events: new columns, hidden-aware reads ────────────────────
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS city        TEXT,
  ADD COLUMN IF NOT EXISTS lat         DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lon         DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS going_count INTEGER NOT NULL DEFAULT 0;

DROP POLICY IF EXISTS "Events are publicly readable" ON events;
CREATE POLICY "Events are publicly readable"
  ON events FOR SELECT
  USING (NOT hidden OR auth.uid() = user_id OR is_admin());

DROP POLICY IF EXISTS "Event owners can update" ON events;
CREATE POLICY "Event owners can update"
  ON events FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ── 4. RSVPs ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS event_rsvps (
  event_id   UUID        NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (event_id, user_id)
);

ALTER TABLE event_rsvps ENABLE ROW LEVEL SECURITY;

-- Who is going stays private; the public sees only events.going_count
DROP POLICY IF EXISTS "Users manage their own RSVPs" ON event_rsvps;
CREATE POLICY "Users manage their own RSVPs"
  ON event_rsvps FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION sync_event_going_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  eid UUID := COALESCE(NEW.event_id, OLD.event_id);
BEGIN
  UPDATE events
     SET going_count = (SELECT COUNT(*) FROM event_rsvps r WHERE r.event_id = eid)
   WHERE id = eid;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS event_rsvps_count_sync ON event_rsvps;
CREATE TRIGGER event_rsvps_count_sync
  AFTER INSERT OR DELETE ON event_rsvps
  FOR EACH ROW EXECUTE FUNCTION sync_event_going_count();

-- ── 5. Pin moderation + counter columns for non-admin clients ─────
-- SECURITY INVOKER on purpose: inside the counter triggers above
-- current_user is the function owner, so their writes pass; a browser
-- client runs as 'authenticated' and gets the pinned values.
CREATE OR REPLACE FUNCTION protect_post_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') OR is_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.likes         := 0;
    NEW.comment_count := 0;
    NEW.hidden        := FALSE;
  ELSE
    NEW.likes         := OLD.likes;
    NEW.comment_count := OLD.comment_count;
    NEW.hidden        := OLD.hidden;
    NEW.user_id       := OLD.user_id;
    NEW.created_at    := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS community_posts_protect_columns ON community_posts;
CREATE TRIGGER community_posts_protect_columns
  BEFORE INSERT OR UPDATE ON community_posts
  FOR EACH ROW EXECUTE FUNCTION protect_post_columns();

CREATE OR REPLACE FUNCTION protect_event_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') OR is_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.going_count := 0;
    NEW.hidden      := FALSE;
  ELSE
    NEW.going_count := OLD.going_count;
    NEW.hidden      := OLD.hidden;
    NEW.user_id     := OLD.user_id;
    NEW.created_at  := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS events_protect_columns ON events;
CREATE TRIGGER events_protect_columns
  BEFORE INSERT OR UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION protect_event_columns();

-- ── 6. Posting speed limits (anti-spam) ───────────────────────────
-- Generous for real people, stops a script flooding the feed.
CREATE OR REPLACE FUNCTION community_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  recent INTEGER;
BEGIN
  IF auth.role() = 'service_role' OR is_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_TABLE_NAME = 'community_posts' THEN
    SELECT COUNT(*) INTO recent FROM community_posts
      WHERE user_id = NEW.user_id AND created_at > NOW() - INTERVAL '1 hour';
    IF recent >= 10 THEN
      RAISE EXCEPTION 'rate_limited: You''ve posted a lot in the last hour. Please try again later.'
        USING ERRCODE = 'P0001';
    END IF;
  ELSIF TG_TABLE_NAME = 'post_comments' THEN
    SELECT COUNT(*) INTO recent FROM post_comments
      WHERE user_id = NEW.user_id AND created_at > NOW() - INTERVAL '1 hour';
    IF recent >= 40 THEN
      RAISE EXCEPTION 'rate_limited: You''ve commented a lot in the last hour. Please try again later.'
        USING ERRCODE = 'P0001';
    END IF;
  ELSIF TG_TABLE_NAME = 'events' THEN
    SELECT COUNT(*) INTO recent FROM events
      WHERE user_id = NEW.user_id AND created_at > NOW() - INTERVAL '1 day';
    IF recent >= 5 THEN
      RAISE EXCEPTION 'rate_limited: You''ve created a lot of events today. Please try again tomorrow.'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS community_posts_rate_limit ON community_posts;
CREATE TRIGGER community_posts_rate_limit
  BEFORE INSERT ON community_posts
  FOR EACH ROW EXECUTE FUNCTION community_rate_limit();

DROP TRIGGER IF EXISTS post_comments_rate_limit ON post_comments;
CREATE TRIGGER post_comments_rate_limit
  BEFORE INSERT ON post_comments
  FOR EACH ROW EXECUTE FUNCTION community_rate_limit();

DROP TRIGGER IF EXISTS events_rate_limit ON events;
CREATE TRIGGER events_rate_limit
  BEFORE INSERT ON events
  FOR EACH ROW EXECUTE FUNCTION community_rate_limit();

-- ── 7. Reports can point at comments ──────────────────────────────
ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_content_type_check;
ALTER TABLE reports ADD CONSTRAINT reports_content_type_check
  CHECK (content_type IN ('post','event','pet','user','rescue','comment'));

-- ── 8. Backfill counters ──────────────────────────────────────────
UPDATE community_posts p
   SET comment_count = (SELECT COUNT(*) FROM post_comments c WHERE c.post_id = p.id AND NOT c.hidden);
UPDATE events e
   SET going_count = (SELECT COUNT(*) FROM event_rsvps r WHERE r.event_id = e.id);
