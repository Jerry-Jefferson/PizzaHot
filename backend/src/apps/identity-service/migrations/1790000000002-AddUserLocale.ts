import type { MigrationInterface, QueryRunner } from "typeorm";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "../../../libs/contracts/index.ts";
import { checkIn, checkName } from "../../../libs/database/check-in.util.ts";

const LOCALE_CHECK = checkName("users", "locale");

export class AddUserLocale1790000000002 implements MigrationInterface {
  name = "AddUserLocale1790000000002";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "locale" varchar(5) NOT NULL DEFAULT '${DEFAULT_LOCALE}'`
    );
    await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "${LOCALE_CHECK}"`);
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "${LOCALE_CHECK}" CHECK (${checkIn("locale", SUPPORTED_LOCALES)})`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "${LOCALE_CHECK}"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "locale"`);
  }
}
