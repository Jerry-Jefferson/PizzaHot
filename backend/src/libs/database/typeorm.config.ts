import type { TypeOrmModuleOptions } from "@nestjs/typeorm";
import type { PostgresConnectionOptions } from "typeorm/driver/postgres/PostgresConnectionOptions.js";
import type { ServiceSchema } from "./schemas.constant.ts";

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set; it must name the shared PostgreSQL database`);
  }
  return value;
}

export function postgresConnectionOptions(schema: ServiceSchema): PostgresConnectionOptions {
  return {
    type: "postgres",
    host: process.env.POSTGRES_HOST ?? "localhost",
    port: Number(process.env.POSTGRES_PORT ?? 5432),
    username: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    database: requiredEnv("POSTGRES_DB"),
    schema,
    // Raw SQL (analytics read model, identity migrations) uses unqualified table names, and the
    // shared uuid-ossp extension lives in "public", so both must be on the search_path.
    extra: { options: `-c search_path=${schema},public` },
  };
}

export function typeOrmConfig(schema: ServiceSchema, entities: unknown[]): TypeOrmModuleOptions {
  return {
    ...postgresConnectionOptions(schema),
    entities: entities as TypeOrmModuleOptions["entities"],
    synchronize: process.env.NODE_ENV !== "production",
    retryAttempts: 10,
    retryDelay: 3000,
  };
}
