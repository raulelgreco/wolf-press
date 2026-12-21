declare namespace Cloudflare {
  interface Env {
    TEST_MIGRATIONS: import("cloudflare:test").D1Migration[];
    TEST_SO_MIGRACOES: import("cloudflare:test").D1Migration[];
    DB_VAZIO: D1Database;
  }
}
