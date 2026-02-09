const express = require("express");
const cors = require("cors");
const sqlite = require("sqlite");
const sqlite3 = require("sqlite3");
const path = require("path");
const crypto = require("crypto");

const app = express();
app.use(cors());
app.use(express.json());

const DB_PATH = path.join(__dirname, "database.db");

let db;
async function initDb() {
  db = await sqlite.open({ filename: DB_PATH, driver: sqlite3.Database });
  // Enable foreign keys
  await db.run("PRAGMA foreign_keys = ON");
}

function makeToken() {
  return crypto.randomBytes(24).toString("hex");
}

async function getUserByToken(token) {
  if (!token) return null;
  const user = await db.get(
    "SELECT id, username, token, cart_id FROM users WHERE token = ?",
    token,
  );
  return user || null;
}

async function authMiddleware(req, res, next) {
  const auth = req.headers.authorization || "";
  const m = auth.match(/^Bearer (.+)$/);
  const token = m ? m[1] : null;
  const user = await getUserByToken(token);
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  req.user = user;
  next();
}

// USERS
app.post("/users", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "username and password required" });
  try {
    const result = await db.run(
      "INSERT INTO users (username, password) VALUES (?, ?)",
      username,
      password,
    );
    const user = await db.get(
      "SELECT id, username, created_at FROM users WHERE id = ?",
      result.lastID,
    );
    res.status(201).json(user);
  } catch (err) {
    if (err && err.message && err.message.includes("UNIQUE")) {
      return res.status(409).json({ error: "username already exists" });
    }
    res.status(500).json({ error: "failed to create user" });
  }
});

app.get("/users", async (req, res) => {
  const users = await db.all(
    "SELECT id, username, created_at, cart_id FROM users",
  );
  res.json(users);
});

app.post("/users/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "username and password required" });
  const user = await db.get(
    "SELECT id, password FROM users WHERE username = ?",
    username,
  );
  if (!user || user.password !== password)
    return res.status(401).json({ error: "invalid credentials" });
  const token = makeToken();
  await db.run("UPDATE users SET token = ? WHERE id = ?", token, user.id);
  res.json({ token });
});

// ITEMS
app.post("/items", async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: "name required" });
  try {
    const result = await db.run(
      "INSERT INTO items (name, status) VALUES (?, ?)",
      name,
      "active",
    );
    const item = await db.get(
      "SELECT id, name, created_at FROM items WHERE id = ?",
      result.lastID,
    );
    res.status(201).json(item);
  } catch (err) {
    res.status(500).json({ error: "failed to create item" });
  }
});

app.get("/items", async (req, res) => {
  const items = await db.all("SELECT id, name, status, created_at FROM items");
  res.json(items);
});

// CARTS
app.post("/carts", authMiddleware, async (req, res) => {
  const user = req.user;
  const { itemIds } = req.body; // expect array of item ids
  if (!Array.isArray(itemIds) || itemIds.length === 0)
    return res.status(400).json({ error: "itemIds array required" });

  // get or create cart for user
  let cart = null;
  if (user.cart_id) {
    cart = await db.get(
      "SELECT id, user_id, name, status, created_at FROM carts WHERE id = ?",
      user.cart_id,
    );
  }
  if (!cart) {
    const r = await db.run(
      "INSERT INTO carts (user_id, name, status) VALUES (?, ?, ?)",
      user.id,
      `${user.username}-cart`,
      "active",
    );
    const cartId = r.lastID;
    await db.run("UPDATE users SET cart_id = ? WHERE id = ?", cartId, user.id);
    cart = await db.get(
      "SELECT id, user_id, name, status, created_at FROM carts WHERE id = ?",
      cartId,
    );
  }

  // insert items into cart_items (ignore duplicates)
  const insertStmt = await db.prepare(
    "INSERT OR IGNORE INTO cart_items (cart_id, item_id) VALUES (?, ?)",
  );
  try {
    for (const itemId of itemIds) {
      await insertStmt.run(cart.id, itemId);
    }
  } finally {
    await insertStmt.finalize();
  }

  // return cart with items
  const items = await db.all(
    "SELECT i.id, i.name FROM items i JOIN cart_items ci ON ci.item_id = i.id WHERE ci.cart_id = ?",
    cart.id,
  );
  res.status(200).json({ cart, items });
});

app.get("/carts", async (req, res) => {
  const carts = await db.all(
    "SELECT id, user_id, name, status, created_at FROM carts",
  );
  const result = [];
  for (const c of carts) {
    const items = await db.all(
      "SELECT i.id, i.name FROM items i JOIN cart_items ci ON ci.item_id = i.id WHERE ci.cart_id = ?",
      c.id,
    );
    result.push({ cart: c, items });
  }
  res.json(result);
});

// ORDERS
app.post("/orders", authMiddleware, async (req, res) => {
  const user = req.user;
  const { cart_id } = req.body;
  if (!cart_id) return res.status(400).json({ error: "cart_id required" });

  const cart = await db.get(
    "SELECT id, user_id, status FROM carts WHERE id = ?",
    cart_id,
  );
  if (!cart) return res.status(404).json({ error: "cart not found" });
  if (cart.user_id !== user.id)
    return res.status(403).json({ error: "cart does not belong to user" });

  // create order
  const r = await db.run(
    "INSERT INTO orders (cart_id, user_id) VALUES (?, ?)",
    cart_id,
    user.id,
  );
  const order = await db.get(
    "SELECT id, cart_id, user_id, created_at FROM orders WHERE id = ?",
    r.lastID,
  );

  // mark cart as ordered and clear user's cart_id
  await db.run("UPDATE carts SET status = ? WHERE id = ?", "ordered", cart_id);
  await db.run("UPDATE users SET cart_id = NULL WHERE id = ?", user.id);

  const items = await db.all(
    "SELECT i.id, i.name FROM items i JOIN cart_items ci ON ci.item_id = i.id WHERE ci.cart_id = ?",
    cart_id,
  );
  res.status(201).json({ order, items });
});

app.get("/orders", async (req, res) => {
  const orders = await db.all(
    "SELECT id, cart_id, user_id, created_at FROM orders",
  );
  const out = [];
  for (const o of orders) {
    const items = await db.all(
      "SELECT i.id, i.name FROM items i JOIN cart_items ci ON ci.item_id = i.id WHERE ci.cart_id = ?",
      o.cart_id,
    );
    out.push({ order: o, items });
  }
  res.json(out);
});

const PORT = process.env.PORT || 4000;
initDb()
  .then(() => {
    app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
  })
  .catch((err) => {
    console.error("Failed to initialize DB", err);
    process.exit(1);
  });
