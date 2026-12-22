import { defineConfig } from "drizzle-kit";

/** Gera migrations PostgreSQL para os dois drivers de execução. */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
});
