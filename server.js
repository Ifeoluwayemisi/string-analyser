import express from "express";
import bodyParser from "body-parser";
import helmet from "helmet";
import { body, query, validationResult } from "express-validator";
import { Sequelize, DataTypes } from "sequelize";
import crypto from "crypto";
import process from "process";

const app = express();
app.use(helmet());
app.use(bodyParser.json());

const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: "./database.sqlite",
  logging: false,
});

const StringEntry = sequelize.define(
  "StringEntry",
  {
    id: { type: DataTypes.STRING, primaryKey: true }, // sha256
    value: { type: DataTypes.TEXT, allowNull: false, unique: true },
    properties: { type: DataTypes.JSON, allowNull: false },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: Sequelize.NOW,
    },
  },
  {
    timestamps: false,
    tableName: "string_entries",
  }
);

// utilities
function sha256Hex(s) {
  return crypto.createHash("sha256").update(s).digest("hex");
}

function computeCharacterFrequencyMap(s) {
  const freq = {};
  for (const ch of s) {
    freq[ch] = (freq[ch] || 0) + 1;
  }
  return freq;
}

function isPalindrome(s) {
  const cleaned = s.toLowerCase().replace(/[^a-z0-9]/g, "");
  return cleaned === cleaned.split("").reverse().join("");
}

function wordCount(s) {
  if (!s) return 0;
  return s.trim().split(/\s+/).filter(Boolean).length;
}

function analyzeString(s) {
  const length = s.length;
  const frequencyMap = computeCharacterFrequencyMap(s);
  const unique_characters = Object.keys(frequencyMap).length;
  const wc = wordCount(s);
  const hash = sha256Hex(s);
  const pal = isPalindrome(s);
  return {
    length,
    is_palindrome: pal,
    unique_characters,
    word_count: wc,
    sha256_hash: hash,
    character_frequency_map: frequencyMap,
  };
}

function applyFilters(entries, filters) {
  return entries.filter((e) => {
    const p = e.properties;
    if (filters.is_palindrome !== undefined && p.is_palindrome !== filters.is_palindrome)
      return false;
    if (filters.min_length !== undefined && p.length < filters.min_length) return false;
    if (filters.max_length !== undefined && p.length > filters.max_length) return false;
    if (filters.word_count !== undefined && p.word_count !== filters.word_count) return false;
    if (filters.contains_character !== undefined) {
      if ((p.character_frequency_map[filters.contains_character] || 0) === 0) return false;
    }
    return true;
  });
}

// basic natural language parser (heuristics)
function parseNaturalLanguageQuery(q) {
  const original = q;
  q = decodeURIComponent(q || "").toLowerCase().trim();
  const parsed = {};

  if (/\b(single|one)\s+word\b/.test(q)) parsed.word_count = 1;
  if (/\b(palindrome|palindromic|is palindrome|palindromes?)\b/.test(q)) parsed.is_palindrome = true;

  // "longer than N" -> min_length = N + 1
  {
    const m = q.match(/(?:longer\s+than|more\s+than|longer\s+than\s+)\s+(\d+)/);
    if (m) parsed.min_length = parseInt(m[1], 10) + 1;
  }

  // "no longer than N" or "at most N" -> max_length = N
  {
    const m = q.match(/(?:no\s+longer\s+than|at\s+most|no\s+more\s+than)\s+(\d+)/);
    if (m) parsed.max_length = parseInt(m[1], 10);
  }

  // containing letter X
  {
    const m = q.match(/containing(?:\s+the)?(?:\s+letter)?\s+([a-z0-9])/);
    if (m) parsed.contains_character = m[1];
  }

  if (/\b(first vowel)\b/.test(q)) {
    parsed.contains_character = parsed.contains_character || "a";
  }

  const keys = Object.keys(parsed);
  if (keys.length === 0) {
    const err = new Error("unable to parse natural language query with available heuristics.");
    err.code = "UNPARSABLE";
    throw err;
  }

  return { original, parsed_filter: parsed };
}

// POST /strings
app.post(
  "/strings",
  body("value").exists().withMessage("Missing 'value' field").bail().isString().withMessage("'value' must be a string"),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const err = errors.array()[0];
      if (err.msg.includes("Missing")) return res.status(400).json({ error: err.msg });
      return res.status(422).json({ error: err.msg });
    }

    const { value } = req.body;
    const props = analyzeString(value);
    const id = props.sha256_hash;

    try {
      // check exists by id (sha256) or by value
      const exists = await StringEntry.findOne({ where: { id } });
      if (exists) return res.status(409).json({ error: "String already exists in the system" });

      const created = await StringEntry.create({
        id,
        value,
        properties: props,
        created_at: new Date(),
      });

      return res.status(201).json({
        id: created.id,
        value: created.value,
        properties: created.properties,
        created_at: created.created_at.toISOString(),
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Internal server error" });
    }
  }
);

// GET /strings/:string_value
app.get("/strings/:string_value", async (req, res) => {
  const raw = req.params.string_value;
  if (raw === undefined) return res.status(400).json({ error: "Missing path param" });
  const value = decodeURIComponent(raw);

  try {
    const id = sha256Hex(value);
    const entry = await StringEntry.findByPk(id);
    if (!entry) return res.status(404).json({ error: "String does not exist in the system" });

    return res.status(200).json({
      id: entry.id,
      value: entry.value,
      properties: entry.properties,
      created_at: entry.created_at.toISOString(),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// GET /strings with filters
app.get(
  "/strings",
  [
    query("is_palindrome").optional().isBoolean().withMessage("is_palindrome must be boolean"),
    query("min_length").optional().isInt({ min: 0 }).withMessage("min_length must be integer >=0"),
    query("max_length").optional().isInt({ min: 0 }).withMessage("max_length must be integer >=0"),
    query("word_count").optional().isInt({ min: 0 }).withMessage("word_count must be integer >=0"),
    query("contains_character").optional().isLength({ min: 1, max: 1 }).withMessage("contains_character must be a single character"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

    const filters = {};
    if (req.query.is_palindrome !== undefined) filters.is_palindrome = req.query.is_palindrome === "true";
    if (req.query.min_length !== undefined) filters.min_length = parseInt(req.query.min_length, 10);
    if (req.query.max_length !== undefined) filters.max_length = parseInt(req.query.max_length, 10);
    if (req.query.word_count !== undefined) filters.word_count = parseInt(req.query.word_count, 10);
    if (req.query.contains_character !== undefined) filters.contains_character = req.query.contains_character;

    try {
      const rows = await StringEntry.findAll({ order: [["created_at", "DESC"]] });
      const plain = rows.map((r) => ({
        id: r.id,
        value: r.value,
        properties: r.properties,
        created_at: r.created_at,
      }));
      const filtered = applyFilters(plain, filters);
      const response = {
        data: filtered.map((e) => ({
          id: e.id,
          value: e.value,
          properties: e.properties,
          created_at: e.created_at.toISOString(),
        })),
        count: filtered.length,
        filters_applied: filters,
      };
      return res.status(200).json(response);
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Internal server error!" });
    }
  }
);

// GET /strings/filter-by-natural-language
app.get("/strings/filter-by-natural-language", async (req, res) => {
  const q = req.query.query;
  if (!q) return res.status(400).json({ error: "Missing 'query' parameter" });

  let parsed;
  try {
    parsed = parseNaturalLanguageQuery(q);
  } catch (err) {
    if (err.code === "UNPARSABLE") return res.status(400).json({ error: err.message });
    return res.status(500).json({ error: "Internal server error" });
  }

  const filters = parsed.parsed_filter;

  try {
    const rows = await StringEntry.findAll({ order: [["created_at", "DESC"]] });
    const plain = rows.map((r) => ({
      id: r.id,
      value: r.value,
      properties: r.properties,
      created_at: r.created_at,
    }));
    const filtered = applyFilters(plain, filters);
    return res.status(200).json({
      data: filtered.map((e) => ({
        id: e.id,
        value: e.value,
        properties: e.properties,
        created_at: e.created_at.toISOString(),
      })),
      count: filtered.length,
      interpreted_query: {
        original: parsed.original,
        parsed_filters: filters,
      },
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /strings/:string_value
app.delete("/strings/:string_value", async (req, res) => {
  const raw = req.params.string_value;
  if (raw === undefined) return res.status(400).json({ error: "Missing path param" });
  const value = decodeURIComponent(raw);
  try {
    const id = sha256Hex(value);
    const entry = await StringEntry.findByPk(id);
    if (!entry) return res.status(404).json({ error: "String does not exist in the system" });
    await entry.destroy();
    return res.status(204).send("deleted");
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Internal Server Error" });
  }
});

// health
app.get("/", (req, res) => res.json({ ok: true, uptime: process.uptime() }));

// start server after syncing DB
const PORT = process.env.PORT || 5000;
(async () => {
  await sequelize.sync();
  app.listen(PORT, () => {
    console.log(`String Analyser Service listening on ${PORT}`);
  });
})();
