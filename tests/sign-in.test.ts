import { beforeEach, expect, test } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../server/app.ts";
import { openDatabase } from "../server/database.ts";

let app: FastifyInstance;

beforeEach(() => {
  app = buildApp(openDatabase(":memory:"));
});

const signIn = (userId: string) =>
  app.inject({ method: "POST", url: "/api/demo/sign-in", payload: { userId } });

const me = (cookie?: string) =>
  app.inject({ method: "GET", url: "/api/me", headers: cookie ? { cookie } : {} });

test.each([
  ["user-a", ["org-a viewer"]],
  ["user-b", ["org-b uploader"]],
  ["user-c", ["org-a uploader", "org-b viewer"]],
])("%s sees only their own organisations and roles", async (userId, expected) => {
  const cookie = String((await signIn(userId)).headers["set-cookie"]);

  const response = await me(cookie);

  expect(response.statusCode).toBe(200);
  const { id, organisations } = response.json();
  expect(id).toBe(userId);
  expect(organisations.map((o: { id: string; role: string }) => `${o.id} ${o.role}`)).toEqual(
    expected,
  );
});

test("a request without a user gets a 401", async () => {
  expect((await me()).statusCode).toBe(401);
});

test("a cookie with an unknown user gets a 401", async () => {
  expect((await me("demo_user=user-x")).statusCode).toBe(401);
});

test("an unknown user cannot sign in", async () => {
  const response = await signIn("user-x");

  expect(response.statusCode).toBe(404);
  expect(response.headers["set-cookie"]).toBeUndefined();
});
