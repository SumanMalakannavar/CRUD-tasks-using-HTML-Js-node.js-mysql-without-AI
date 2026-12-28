require("dotenv").config();

const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const pool = require("./db");
const memberHandlers = require("./routes/members");

const app = express();
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "127.0.0.1";
const allowedOrigins = new Set([
  `http://localhost:${port}`,
  `http://127.0.0.1:${port}`
]);

app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || allowedOrigins.has(origin));
  }
}));
app.use(helmet());
app.use(express.json({ limit: "16kb" }));
app.use("/public", express.static(path.join(__dirname, "public"), {
  index: false,
  fallthrough: true
}));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/api/members", memberHandlers.listMembers);
app.get("/api/members/:id", memberHandlers.getMember);
app.post("/api/members", memberHandlers.createMember);
app.put("/api/members/:id", memberHandlers.updateMember);
app.delete("/api/members/:id", memberHandlers.deleteMember);

app.use("/api", (req, res) => {
  res.status(404).json({
    success: false,
    error: { code: "NOT_FOUND", message: "API endpoint not found." }
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      error: { code: "INVALID_JSON", message: "Request body must be valid JSON." }
    });
  }

  console.error("Request failed:", error);
  return res.status(500).json({
    success: false,
    error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." }
  });
});

async function start() {
  try {
    const connection = await pool.getConnection();
    await connection.ping();
    connection.release();
  } catch (error) {
    console.error("Unable to connect to MySQL. Check the database and .env settings.", error);
    process.exitCode = 1;
    return;
  }

  app.listen(port, host, () => {
    console.log(`Member Manager is running at http://localhost:${port}`);
  });
}

start();
