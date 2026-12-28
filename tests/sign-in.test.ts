import { expect, test } from "vitest";
import { startTestApp } from "./test-app.ts";

test.each([
  ["user-a", ["org-a viewer"]],
  ["user-b", ["org-b uploader"]],
  ["user-c", ["org-a uploader", "org-b viewer"]],
])("%s sees only their own organisations and roles", async (userId, expected) => {
  const { get } = await startTestApp();

  const response = await get("/api/me", userId);

  expect(response.statusCode).toBe(200);
  const { id, organisations } = response.json();
  expect(id).toBe(userId);
  expect(organisations.map((o: { id: string; role: string }) => `${o.id} ${o.role}`)).toEqual(
    expected,
  );
});

test("a request without a user gets a 401", async () => {
  const { get } = await startTestApp();

  expect((await get("/api/me")).statusCode).toBe(401);
});

test("a cookie with an unknown user gets a 401", async () => {
  const { app } = await startTestApp();

  const response = await app.inject({
    method: "GET",
    url: "/api/me",
    headers: { cookie: "demo_user=user-x" },
  });

  expect(response.statusCode).toBe(401);
});

test("an unknown user cannot sign in", async () => {
  const { signIn } = await startTestApp();

  const response = await signIn("user-x");

  expect(response.statusCode).toBe(404);
  expect(response.headers["set-cookie"]).toBeUndefined();
});
