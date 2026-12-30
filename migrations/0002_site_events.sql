-- Shipsite analytics events: the browser kit reports events as POST
-- /api/_site/events batches; the Worker stores them here.
CREATE TABLE IF NOT EXISTS shipsite_site_events (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  name TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_site_events_created_at ON shipsite_site_events (created_at);
