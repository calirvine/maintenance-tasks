import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { db, sqliteConnection } from "./index";

console.log("Running migrations...");

migrate(db, { migrationsFolder: "./drizzle" });

console.log("Migrations complete!");

sqliteConnection.close();

