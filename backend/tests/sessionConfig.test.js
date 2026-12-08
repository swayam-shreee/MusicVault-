describe("session configuration", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test("refuses to start in production without SESSION_SECRET", () => {
    process.env.NODE_ENV = "production";
    delete process.env.SESSION_SECRET;

    expect(() => require("../src/app")).toThrow("SESSION_SECRET");
  });

  test("starts in production when SESSION_SECRET is set", () => {
    process.env.NODE_ENV = "production";
    process.env.SESSION_SECRET = "test-secret";

    expect(() => require("../src/app")).not.toThrow();
  });

  test("starts outside production without SESSION_SECRET", () => {
    process.env.NODE_ENV = "test";
    delete process.env.SESSION_SECRET;

    expect(() => require("../src/app")).not.toThrow();
  });
});