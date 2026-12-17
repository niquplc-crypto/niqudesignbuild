CREATE TABLE IF NOT EXISTS niqu_content_documents (
  document_key text PRIMARY KEY CHECK (document_key IN ('projects', 'site-content')),
  document_value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
