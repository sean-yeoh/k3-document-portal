import { expect, test } from "vitest";
import { startTestApp } from "./test-app.ts";

test("the server answers a health check", async () => {
  const { get } = await startTestApp();

  const response = await get("/api/health");

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ status: "ok" });
});
