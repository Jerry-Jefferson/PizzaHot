import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { Server } from "node:http";
import request from "supertest";
import { GatewayModule } from "../src/apps/api-gateway/gateway.module.ts";
import { Role } from "../src/libs/auth/auth.constant.ts";
import { S3_CLIENT, S3FileStorage } from "../src/libs/upload/index.ts";
import type { IFileStorage } from "../src/libs/upload/index.ts";

const storageUnavailable = (): Promise<never> =>
  Promise.reject(new Error("Image storage is not available in e2e tests"));

const unavailableFileStorage: IFileStorage = {
  save: storageUnavailable,
  open: storageUnavailable,
  remove: storageUnavailable,
};

describe("api-gateway (e2e)", () => {
  let app: INestApplication<Server>;
  let jwt: JwtService;

  function tokenFor(role: Role): string {
    return jwt.sign({
      sub: "11111111-1111-4111-8111-111111111111",
      email: "e2e@example.com",
      role,
      isEmailVerified: true,
    });
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [GatewayModule],
    })
      .overrideProvider(S3_CLIENT)
      .useValue({})
      .overrideProvider(S3FileStorage)
      .useValue(unavailableFileStorage)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix("api");
    await app.init();

    jwt = app.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe("public routes", () => {
    it("GET /api reports that the API is running", () => {
      return request(app.getHttpServer())
        .get("/api")
        .expect(200)
        .expect("PizzaHot API is running. See /api-docs for the interactive documentation.");
    });

    it.each(["/api/pizzas", "/api/pizzas/22222222-2222-4222-8222-222222222222"])(
      "lets a guest past the guards on GET %s",
      async (path) => {
        const response = await request(app.getHttpServer()).get(path);

        expect(response.status).not.toBe(401);
        expect(response.status).not.toBe(403);
      }
    );
  });

  describe("authentication", () => {
    it.each([
      ["/api/carts", "GET"],
      ["/api/users", "GET"],
    ])("refuses %s %s without a token", (path) => {
      return request(app.getHttpServer()).get(path).expect(401);
    });

    it("answers a missing token with the error code body", async () => {
      const response = await request(app.getHttpServer()).get("/api/carts");

      const body = response.body as Record<string, unknown>;
      expect(response.status).toBe(401);
      expect(body).toMatchObject({
        statusCode: 401,
        code: "AUTH_TOKEN_MISSING",
        message: "Missing authentication token",
        path: "/api/carts",
      });
      expect(Object.keys(body).sort()).toEqual([
        "code",
        "message",
        "path",
        "statusCode",
        "timestamp",
      ]);
      expect(Number.isNaN(Date.parse(String(body.timestamp)))).toBe(false);
    });

    it("refuses a token it did not sign", () => {
      return request(app.getHttpServer())
        .get("/api/carts")
        .set("Authorization", "Bearer not.a.real.token")
        .expect(401);
    });

    it("refuses a correctly signed token with claims of the wrong shape", () => {
      const malformed = jwt.sign({ sub: "not-a-uuid", email: "nope", role: "wizard" });

      return request(app.getHttpServer())
        .get("/api/carts")
        .set("Authorization", `Bearer ${malformed}`)
        .expect(401);
    });
  });

  describe("permissions", () => {
    it("lets a customer reach a route their role covers", async () => {
      const response = await request(app.getHttpServer())
        .get("/api/carts")
        .set("Authorization", `Bearer ${tokenFor(Role.USER)}`);

      expect(response.status).not.toBe(401);
      expect(response.status).not.toBe(403);
    });

    it.each(["/api/logs", "/api/users", "/api/promocodes"])("refuses a customer on %s", (path) => {
      return request(app.getHttpServer())
        .get(path)
        .set("Authorization", `Bearer ${tokenFor(Role.USER)}`)
        .expect(403);
    });

    it.each(["/api/logs", "/api/users", "/api/promocodes"])(
      "lets an admin past the guards on %s",
      async (path) => {
        const response = await request(app.getHttpServer())
          .get(path)
          .set("Authorization", `Bearer ${tokenFor(Role.ADMIN)}`);

        expect(response.status).not.toBe(401);
        expect(response.status).not.toBe(403);
      }
    );
  });

  describe("validation", () => {
    it("refuses a body the schema rejects before any service is asked", () => {
      return request(app.getHttpServer())
        .post("/api/pizzas")
        .set("Authorization", `Bearer ${tokenFor(Role.ADMIN)}`)
        .send({ name: "", description: "", price: -1 })
        .expect(400);
    });

    it("reports validation failures with a code and coded field issues", async () => {
      const response = await request(app.getHttpServer())
        .post("/api/pizzas")
        .set("Authorization", `Bearer ${tokenFor(Role.ADMIN)}`)
        .send({ name: "", description: "", price: -1 });

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        statusCode: 400,
        code: "VALIDATION_FAILED",
        formErrors: [],
        fieldErrors: {
          name: [{ code: "validation.required", message: "Name cannot be empty" }],
          description: [{ code: "validation.required", message: "Description cannot be empty" }],
          price: [{ code: "validation.positive", message: "Price must be positive" }],
        },
      });
      const { fieldErrors } = response.body as { fieldErrors: Record<string, object[]> };
      expect(Object.keys(fieldErrors)).toEqual(["name", "description", "price"]);
      for (const issue of Object.values(fieldErrors).flat()) {
        expect(Object.keys(issue)).toEqual(["code", "message"]);
      }
    });

    it("refuses an unsupported locale before any service is asked", async () => {
      const response = await request(app.getHttpServer())
        .patch("/api/users/me/locale")
        .set("Authorization", `Bearer ${tokenFor(Role.USER)}`)
        .send({ locale: "fr" });

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        code: "VALIDATION_FAILED",
        fieldErrors: { locale: [{ code: "validation.invalidOption" }] },
      });
    });

    it("refuses to set a locale without a token", () => {
      return request(app.getHttpServer())
        .patch("/api/users/me/locale")
        .send({ locale: "de" })
        .expect(401);
    });

    it("refuses to remove an avatar without a token", () => {
      return request(app.getHttpServer()).delete("/api/users/me/image").expect(401);
    });

    it("refuses a path parameter that is not a uuid", () => {
      return request(app.getHttpServer())
        .get("/api/pizzas/not-a-uuid")
        .set("Authorization", `Bearer ${tokenFor(Role.USER)}`)
        .expect(400);
    });
  });
});
