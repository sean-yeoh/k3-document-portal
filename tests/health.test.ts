import { expect, test } from "vitest";
import { buildApp } from "../server/app.ts";

test("the server answers a health check", async () => {
  const app = buildApp();

  const response = await app.inject({ method: "GET", url: "/api/health" });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ status: "ok" });
});
