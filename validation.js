const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateMember(input, { isUpdate = false } = {}) {
  const fields = {};
  const value = input && typeof input === "object" && !Array.isArray(input)
    ? input
    : {};

  const firstName = typeof value.firstName === "string" ? value.firstName.trim() : "";
  const lastName = typeof value.lastName === "string" ? value.lastName.trim() : "";
  const email = typeof value.email === "string" ? value.email.trim().toLowerCase() : "";
  const password = typeof value.password === "string" ? value.password : "";

  if (!firstName) fields.firstName = "First name is required.";
  else if (firstName.length > 100) fields.firstName = "First name must be 100 characters or fewer.";

  if (!lastName) fields.lastName = "Last name is required.";
  else if (lastName.length > 100) fields.lastName = "Last name must be 100 characters or fewer.";

  if (!email) fields.email = "Email is required.";
  else if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    fields.email = "Enter a valid email address (254 characters or fewer).";
  }

  const passwordBytes = Buffer.byteLength(password, "utf8");
  if (!isUpdate || password !== "") {
    if (passwordBytes < 8 || passwordBytes > 72) {
      fields.password = "Password must be between 8 and 72 UTF-8 bytes.";
    }
  }

  return {
    isValid: Object.keys(fields).length === 0,
    fields,
    member: { firstName, lastName, email, password }
  };
}

function parseMemberId(value) {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

module.exports = { parseMemberId, validateMember };
