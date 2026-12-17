import test from "node:test";
import assert from "node:assert/strict";
import projectsHandler from "../api/projects.js";
import siteContentHandler from "../api/site-content.js";

test("public project API serves checked-in JSON before the first Neon save", async (context) => {
  withoutStorageConfiguration(context);
  const response = createResponse();
  await projectsHandler({ method: "GET", headers: {} }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.source, "repository");
  assert.equal(response.body.databaseConfigured, false);
  assert.ok(Array.isArray(response.body.projects));
});

test("public site-content API serves checked-in JSON before the first Neon save", async (context) => {
  withoutStorageConfiguration(context);
  const response = createResponse();
  await siteContentHandler({ method: "GET", headers: {} }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.source, "repository");
  assert.equal(response.body.databaseConfigured, false);
  assert.ok(response.body.settings);
  assert.ok(Array.isArray(response.body.staff));
});

function withoutStorageConfiguration(context) {
  const databaseUrl = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  context.after(() => {
    if (databaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = databaseUrl;
  });
}

function createResponse() {
  return {
    statusCode: 0,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader() {},
    end(value) {
      this.body = JSON.parse(value);
    },
  };
}
