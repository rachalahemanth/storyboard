import "dotenv/config";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.CORE_DATABASE_URL!,
  },
  schemaFilter: ["public", "auth", "data", "platform", "activity", "memory"],
});
