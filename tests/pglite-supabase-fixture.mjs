// Managed Supabase Auth prerequisites for disposable PGlite snapshots only.
export async function installPGliteSupabaseFixture(db) {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email_confirmed_at timestamptz,
      deleted_at timestamptz, is_anonymous boolean, banned_until timestamptz);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $fixture$
      SELECT NULL::uuid
    $fixture$;
  `);
}
