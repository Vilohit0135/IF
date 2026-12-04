import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let client: NeonQueryFunction<false, false> | undefined;

/**
 * Returns the Postgres query function. Created on first use so that importing
 * this module never fails when DATABASE_URL is missing (e.g. during a build
 * step that does not touch the database).
 */
export function db(): NeonQueryFunction<false, false> {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL is not set. Add it to .env.local.");
    }
    // Queries travel over fetch; never let a framework cache hold a result.
    client = neon(url, { fetchOptions: { cache: "no-store" } });
  }
  return client;
}
