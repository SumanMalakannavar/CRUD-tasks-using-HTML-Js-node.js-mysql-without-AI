const bcrypt = require("bcryptjs");
const pool = require("../db");
const { parseMemberId, validateMember } = require("../validation");

const memberFields = "id, first_name AS firstName, last_name AS lastName, email, created_at AS createdAt, updated_at AS updatedAt";

function sendError(res, status, code, message, fields) {
  const error = { code, message };
  if (fields) error.fields = fields;
  return res.status(status).json({ success: false, error });
}

function publicMember(row) {
  return {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    email: row.email,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

async function listMembers(req, res) {
  const [rows] = await pool.query(
    `SELECT ${memberFields} FROM members ORDER BY created_at DESC, id DESC`
  );
  res.json({ success: true, data: rows.map(publicMember) });
}

async function getMember(req, res) {
  const id = parseMemberId(req.params.id);
  if (!id) return sendError(res, 400, "INVALID_ID", "Member ID must be a positive integer.");

  const [rows] = await pool.execute(
    `SELECT ${memberFields} FROM members WHERE id = ?`,
    [id]
  );
  if (!rows.length) return sendError(res, 404, "NOT_FOUND", "Member not found.");
  res.json({ success: true, data: publicMember(rows[0]) });
}

async function createMember(req, res) {
  const result = validateMember(req.body);
  if (!result.isValid) {
    return sendError(res, 400, "VALIDATION_ERROR", "Check the highlighted fields.", result.fields);
  }

  const passwordHash = await bcrypt.hash(result.member.password, 12);
  try {
    const [insert] = await pool.execute(
      "INSERT INTO members (first_name, last_name, email, password_hash) VALUES (?, ?, ?, ?)",
      [result.member.firstName, result.member.lastName, result.member.email, passwordHash]
    );
    const [rows] = await pool.execute(
      `SELECT ${memberFields} FROM members WHERE id = ?`,
      [insert.insertId]
    );
    res.status(201).json({ success: true, data: publicMember(rows[0]) });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return sendError(res, 409, "EMAIL_EXISTS", "An account with this email already exists.", {
        email: "This email is already registered."
      });
    }
    throw error;
  }
}

async function updateMember(req, res) {
  const id = parseMemberId(req.params.id);
  if (!id) return sendError(res, 400, "INVALID_ID", "Member ID must be a positive integer.");

  const result = validateMember(req.body, { isUpdate: true });
  if (!result.isValid) {
    return sendError(res, 400, "VALIDATION_ERROR", "Check the highlighted fields.", result.fields);
  }

  const [existing] = await pool.execute("SELECT id FROM members WHERE id = ?", [id]);
  if (!existing.length) return sendError(res, 404, "NOT_FOUND", "Member not found.");

  try {
    const { firstName, lastName, email, password } = result.member;
    if (password) {
      const passwordHash = await bcrypt.hash(password, 12);
      await pool.execute(
        "UPDATE members SET first_name = ?, last_name = ?, email = ?, password_hash = ? WHERE id = ?",
        [firstName, lastName, email, passwordHash, id]
      );
    } else {
      await pool.execute(
        "UPDATE members SET first_name = ?, last_name = ?, email = ? WHERE id = ?",
        [firstName, lastName, email, id]
      );
    }

    const [rows] = await pool.execute(
      `SELECT ${memberFields} FROM members WHERE id = ?`,
      [id]
    );
    res.json({ success: true, data: publicMember(rows[0]) });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return sendError(res, 409, "EMAIL_EXISTS", "An account with this email already exists.", {
        email: "This email is already registered."
      });
    }
    throw error;
  }
}

async function deleteMember(req, res) {
  const id = parseMemberId(req.params.id);
  if (!id) return sendError(res, 400, "INVALID_ID", "Member ID must be a positive integer.");

  const [result] = await pool.execute("DELETE FROM members WHERE id = ?", [id]);
  if (!result.affectedRows) return sendError(res, 404, "NOT_FOUND", "Member not found.");
  res.json({ success: true, data: { id } });
}

module.exports = { createMember, deleteMember, getMember, listMembers, updateMember };
