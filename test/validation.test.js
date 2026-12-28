const test = require("node:test");
const assert = require("node:assert/strict");
const { parseMemberId, validateMember } = require("../validation");

test("validates and normalizes new member details", () => {
  const result = validateMember({
    firstName: "  Jamie ",
    lastName: " Morgan  ",
    email: " JAMIE@example.com ",
    password: "password123"
  });

  assert.equal(result.isValid, true);
  assert.deepEqual(result.member, {
    firstName: "Jamie",
    lastName: "Morgan",
    email: "jamie@example.com",
    password: "password123"
  });
});

test("rejects missing fields, malformed emails, and bcrypt-overlong passwords", () => {
  const result = validateMember({
    firstName: " ",
    lastName: "Morgan",
    email: "not-an-email",
    password: "😀".repeat(19)
  });

  assert.equal(result.isValid, false);
  assert.ok(result.fields.firstName);
  assert.ok(result.fields.email);
  assert.ok(result.fields.password);
});

test("allows a blank password on update but validates a replacement password", () => {
  const member = {
    firstName: "Jamie",
    lastName: "Morgan",
    email: "jamie@example.com",
    password: ""
  };
  assert.equal(validateMember(member, { isUpdate: true }).isValid, true);
  assert.equal(validateMember({ ...member, password: "short" }, { isUpdate: true }).isValid, false);
});

test("accepts only positive safe integer IDs", () => {
  assert.equal(parseMemberId("12"), 12);
  assert.equal(parseMemberId("0"), null);
  assert.equal(parseMemberId("-2"), null);
  assert.equal(parseMemberId("1.5"), null);
  assert.equal(parseMemberId("9007199254740992"), null);
});
