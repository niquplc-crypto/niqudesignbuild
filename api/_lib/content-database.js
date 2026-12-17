import { neon } from "@neondatabase/serverless";

export class ContentDatabaseError extends Error {
  constructor(message, status = 502, options) {
    super(message, options);
    this.name = "ContentDatabaseError";
    this.status = status;
  }
}

export function isContentDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export async function readContentDocument(key, fallback) {
  if (!isContentDatabaseConfigured()) {
    return { value: fallback, source: "repository" };
  }

  const sql = createDatabaseClient();
  let rows;
  try {
    rows = await sql`
      SELECT document_value
      FROM niqu_content_documents
      WHERE document_key = ${key}
    `;
  } catch (error) {
    throw databaseFailure("read", error);
  }

  if (rows.length) return { value: rows[0].document_value, source: "neon" };
  return { value: fallback, source: "repository" };
}

export async function writeContentDocument(key, value) {
  const sql = createDatabaseClient();
  try {
    await sql`
      INSERT INTO niqu_content_documents (document_key, document_value)
      VALUES (${key}, ${JSON.stringify(value)}::jsonb)
      ON CONFLICT (document_key) DO UPDATE
      SET document_value = EXCLUDED.document_value,
          updated_at = now()
    `;
  } catch (error) {
    throw databaseFailure("save", error);
  }
}

function createDatabaseClient() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new ContentDatabaseError("Set DATABASE_URL to a Neon connection string to enable admin saves.", 503);
  }
  return neon(connectionString);
}

function databaseFailure(action, error) {
  if (error?.code === "42P01") {
    return new ContentDatabaseError("The Neon content table is missing. Run database/schema.sql in the Neon SQL Editor.", 503, { cause: error });
  }

  const detail = error instanceof Error
    ? error.message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted database URL]").slice(0, 300)
    : "Unknown database error.";
  return new ContentDatabaseError(`Could not ${action} content in Neon: ${detail || "Unknown database error."}`, 502, { cause: error });
}
