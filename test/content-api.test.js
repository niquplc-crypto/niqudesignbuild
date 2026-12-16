import test from "node:test";
import assert from "node:assert/strict";
import projectsHandler from "../api/projects.js";
import siteContentHandler from "../api/site-content.js";

test("public project API serves checked-in JSON before the first Blob save", async (context) => {
  withoutBlobToken(context);
  const response = createResponse();
  await projectsHandler({ method: "GET", headers: {} }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.source, "repository");
  assert.ok(Array.isArray(response.body.projects));
});

test("public site-content API serves checked-in JSON before the first Blob save", async (context) => {
  withoutBlobToken(context);
  const response = createResponse();
  await siteContentHandler({ method: "GET", headers: {} }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.source, "repository");
  assert.ok(response.body.settings);
  assert.ok(Array.isArray(response.body.staff));
});

function withoutBlobToken(context) {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  context.after(() => {
    if (token === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = token;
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
