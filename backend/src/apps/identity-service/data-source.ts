import { DataSource } from "typeorm";
import { SERVICE_SCHEMA } from "../../libs/database/schemas.constant.ts";
import { postgresConnectionOptions } from "../../libs/database/typeorm.config.ts";
import { User } from "./users/user.entity.ts";
import { SeedAdminUser1790000000000 } from "./migrations/1790000000000-SeedAdminUser.ts";
import { NormalizeUserEmails1790000000001 } from "./migrations/1790000000001-NormalizeUserEmails.ts";
import { AddUserLocale1790000000002 } from "./migrations/1790000000002-AddUserLocale.ts";

export const identityDataSource = new DataSource({
  ...postgresConnectionOptions(SERVICE_SCHEMA.identity),
  entities: [User],
  migrations: [
    SeedAdminUser1790000000000,
    NormalizeUserEmails1790000000001,
    AddUserLocale1790000000002,
  ],
  migrationsTableName: "migrations",
});
