/** Construct a disposable PostgreSQL-compatible fixture with packaged extensions.
 * @returns {Promise<PGlite>} In-memory fixture; caller owns installation and cleanup.
 */
export async function createPGliteSupabaseFixture(){
 const {PGlite}=await import('@electric-sql/pglite');
 const {btree_gist}=await import('@electric-sql/pglite/contrib/btree_gist');
 return new PGlite({extensions:{btree_gist}});
}

// Managed Supabase Auth prerequisites for disposable PGlite snapshots only.
export async function installPGliteSupabaseFixture(db) {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE SCHEMA extensions;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email_confirmed_at timestamptz,
      deleted_at timestamptz, is_anonymous boolean, banned_until timestamptz);
    CREATE TABLE auth.sessions(id uuid PRIMARY KEY,
      user_id uuid REFERENCES auth.users(id), not_after timestamptz);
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
