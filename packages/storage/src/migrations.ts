export interface Migration {
  id: string;
  sql: string;
}

export const migrations: Migration[] = [
  {
    id: '001_initial',
    sql: `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        applied_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_preferences (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS household_profiles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        nicknames_json TEXT NOT NULL,
        avatar TEXT NOT NULL,
        kind TEXT NOT NULL,
        pet_species TEXT,
        age_classification TEXT NOT NULL,
        hobbies_json TEXT NOT NULL,
        personality_json TEXT NOT NULL,
        habits_json TEXT NOT NULL,
        favourite_sayings_json TEXT NOT NULL,
        running_jokes_json TEXT NOT NULL,
        custom_vocabulary_json TEXT NOT NULL,
        personalisation_consent INTEGER NOT NULL,
        excluded_topics_json TEXT NOT NULL,
        private_notes TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS household_relationships (
        id TEXT PRIMARY KEY,
        from_profile_id TEXT NOT NULL,
        to_profile_id TEXT NOT NULL,
        type TEXT NOT NULL,
        label TEXT,
        created_at INTEGER NOT NULL,
        UNIQUE(from_profile_id, to_profile_id, type)
      );

      CREATE TABLE IF NOT EXISTS content_preferences (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        custom_tags_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS content_packs (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        provider TEXT NOT NULL,
        license TEXT NOT NULL,
        attribution TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS content_items (
        id TEXT PRIMARY KEY,
        pack_id TEXT,
        content_type TEXT NOT NULL,
        category TEXT NOT NULL,
        difficulty TEXT,
        language TEXT NOT NULL,
        regional_relevance TEXT,
        content_rating TEXT NOT NULL,
        tags_json TEXT NOT NULL,
        provider TEXT NOT NULL,
        attribution TEXT NOT NULL,
        license TEXT NOT NULL,
        enabled INTEGER NOT NULL,
        flagged INTEGER NOT NULL,
        usage_count INTEGER NOT NULL,
        last_played_at INTEGER,
        dedupe_hash TEXT NOT NULL UNIQUE,
        payload_json TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS custom_vocabulary (
        id TEXT PRIMARY KEY,
        term TEXT NOT NULL,
        meaning TEXT NOT NULL,
        household_profile_id TEXT,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS custom_prompts (
        id TEXT PRIMARY KEY,
        template TEXT NOT NULL,
        content_rating TEXT NOT NULL,
        tags_json TEXT NOT NULL,
        enabled INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS provider_state (
        provider TEXT PRIMARY KEY,
        token TEXT,
        last_request_at INTEGER,
        updated_at INTEGER NOT NULL
      );
    `,
  },
  {
    id: '002_shake_it_personal_bests',
    sql: `
      CREATE TABLE IF NOT EXISTS shake_it_personal_bests (
        identity_key TEXT NOT NULL,
        question_count INTEGER NOT NULL,
        scoring_key TEXT NOT NULL,
        score INTEGER NOT NULL,
        accuracy REAL NOT NULL,
        average_reaction_ms INTEGER,
        correct_count INTEGER NOT NULL,
        played_at INTEGER NOT NULL,
        PRIMARY KEY (identity_key, question_count, scoring_key)
      );
    `,
  },
  {
    id: '003_emoji_avatars',
    sql: `
      UPDATE household_profiles SET avatar = '☄️' WHERE avatar = 'comet';
      UPDATE household_profiles SET avatar = '🌟' WHERE avatar = 'nova';
      UPDATE household_profiles SET avatar = '🪐' WHERE avatar = 'orbit';
      UPDATE household_profiles SET avatar = '💓' WHERE avatar = 'pulse';
      UPDATE household_profiles SET avatar = '⚛️' WHERE avatar = 'quark';
      UPDATE household_profiles SET avatar = '🏔️' WHERE avatar = 'ridge';
      UPDATE household_profiles SET avatar = '⚡' WHERE avatar = 'spark';
      UPDATE household_profiles SET avatar = '🌊' WHERE avatar = 'tide';
      UPDATE household_profiles SET avatar = '🔥' WHERE avatar = 'ember';
      UPDATE household_profiles SET avatar = '🔷' WHERE avatar = 'glyph';
      UPDATE household_profiles SET avatar = '😇' WHERE avatar = 'halo';
      UPDATE household_profiles SET avatar = '🪁' WHERE avatar = 'kite';
    `,
  },
  {
    id: '004_phase53_content_quality',
    sql: `
      ALTER TABLE content_items ADD COLUMN review_status TEXT NOT NULL DEFAULT 'approved';
      ALTER TABLE content_items ADD COLUMN quiz_tags_json TEXT NOT NULL DEFAULT '[]';

      CREATE TABLE IF NOT EXISTS question_history (
        question_id TEXT PRIMARY KEY,
        last_played_at INTEGER,
        play_count INTEGER NOT NULL DEFAULT 0,
        last_pack TEXT,
        correct_count INTEGER NOT NULL DEFAULT 0,
        incorrect_count INTEGER NOT NULL DEFAULT 0,
        difficulty_feedback TEXT,
        flagged_issues_json TEXT NOT NULL DEFAULT '[]'
      );

      CREATE TABLE IF NOT EXISTS content_feedback (
        id TEXT PRIMARY KEY,
        content_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        reviewed INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS quiz_reservation_log (
        id TEXT PRIMARY KEY,
        created_at INTEGER NOT NULL,
        pack_id TEXT,
        requested_json TEXT NOT NULL,
        actual_json TEXT NOT NULL
      );
    `,
  },
  {
    id: '005_lost_in_doodle_gallery',
    sql: `
      CREATE TABLE IF NOT EXISTS doodle_galleries (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        persistence TEXT NOT NULL,
        stories_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
    `,
  },
  {
    id: '006_household_pronouns',
    sql: `
      ALTER TABLE household_profiles ADD COLUMN pronouns TEXT NOT NULL DEFAULT '';
    `,
  },
];
