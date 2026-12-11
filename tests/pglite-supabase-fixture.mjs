// Managed Supabase Auth prerequisites for disposable PGlite snapshots only.
export async function installPGliteSupabaseFixture(db) {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email text, email_confirmed_at timestamptz,
      deleted_at timestamptz, is_anonymous boolean, banned_until timestamptz);
    CREATE TABLE auth.sessions(id uuid PRIMARY KEY,
      user_id uuid REFERENCES auth.users(id), not_after timestamptz);
    CREATE TABLE auth.identities(id uuid PRIMARY KEY, user_id uuid REFERENCES auth.users(id),
      provider text, last_sign_in_at timestamptz, identity_data jsonb);
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $fixture$
      SELECT '{}'::jsonb
    $fixture$;
    -- Production provisions the isolated Roadnet intake separately. Only its
    -- invite FK target is needed when rehearsing the ordered workspace schema.
    CREATE SCHEMA pn_csv_review_draft;
    CREATE TABLE pn_csv_review_draft.invite(digest text PRIMARY KEY,
      expires_at timestamptz, revoked boolean NOT NULL DEFAULT false);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $fixture$
      SELECT NULL::uuid
    $fixture$;
  `);
}
