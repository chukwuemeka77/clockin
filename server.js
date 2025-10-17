// server.js — ExcellentBridge Staff Clock-In System (MongoDB Version with default user)

const express = require("express");
const mongoose = require("mongoose");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const crypto = require("crypto");

const app = express();
const PORT = 3000;

// ---- Middleware ----
app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: true, credentials: true }));
app.use(express.static("public"));

// ---- Connect to MongoDB ----
mongoose
  .connect("mongodb+srv://chukwuemeka77:chidinma100%23@cluster0.ahk8aon.mongodb.net/EB?retryWrites=true&w=majority&appName=Cluster0",
 {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("✅ MongoDB Connected to EB"))
  .catch((err) => console.error("MongoDB Error:", err));

// ---- Models ----
const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
});

const sessionSchema = new mongoose.Schema({
  token: String,
  userId: String,
});

const recordSchema = new mongoose.Schema({
  userId: String,
  action: String, // "clockin" | "clockout"
  time: { type: Date, default: Date.now },
});

const User = mongoose.model("User", userSchema);
const Session = mongoose.model("Session", sessionSchema);
const Record = mongoose.model("Record", recordSchema);

// ---- Create default user if not exists ----
async function createDefaultUser() {
  try {
    const existing = await User.findOne({ email: "chukwuemeka77" });
    if (!existing) {
      await User.create({
        name: "Chukwuemeka Nwaoha",
        email: "chukwuemeka77",
        password: "chidinma100#",
      });
      console.log("✅ Default user created: chukwuemeka77 / chidinma100#");
    } else {
      console.log("ℹ Default user already exists");
    }
  } catch (err) {
    console.error("Error creating default user:", err);
  }
}
createDefaultUser();

// ---- Utility ----
function makeToken() {
  return crypto.randomBytes(24).toString("hex");
}

// ---- Routes ----

// ✅ Signup
app.post("/api/signup", async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ error: "Missing fields" });
  try {
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: "Email exists" });
    const user = await User.create({ name, email, password });
    const token = makeToken();
    await Session.create({ token, userId: user._id });
    res.cookie("session", token, { httpOnly: true });
    res.json({ ok: true, user });
  } catch (e) {
    res.status(500).json({ error: "Signup failed" });
  }
});

// ✅ Login
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email, password });
  if (!user) return res.status(401).json({ error: "Invalid credentials" });
  const token = makeToken();
  await Session.create({ token, userId: user._id });
  res.cookie("session", token, { httpOnly: true });
  res.json({ ok: true, user });
});

// ✅ Me
app.get("/api/me", async (req, res) => {
  const token = req.cookies.session;
  const session = await Session.findOne({ token });
  if (!session) return res.status(401).json({ error: "Not logged in" });
  const user = await User.findById(session.userId);
  res.json({ ok: true, user });
});

// ✅ Clock in/out
app.post("/api/clock", async (req, res) => {
  const token = req.cookies.session;
  const session = await Session.findOne({ token });
  if (!session) return res.status(401).json({ error: "Not logged in" });
  const { action } = req.body;
  if (!["clockin", "clockout"].includes(action))
    return res.status(400).json({ error: "Invalid action" });
  const record = await Record.create({ userId: session.userId, action });
  res.json({ ok: true, record });
});

// ✅ Get records for logged-in user
app.get("/api/records", async (req, res) => {
  const token = req.cookies.session;
  const session = await Session.findOne({ token });
  if (!session) return res.status(401).json({ error: "Not logged in" });
  const records = await Record.find({ userId: session.userId }).sort({ time: -1 });
  res.json({ ok: true, records });
});

// ✅ Logout
app.post("/api/logout", async (req, res) => {
  const token = req.cookies.session;
  await Session.deleteOne({ token });
  res.clearCookie("session");
  res.json({ ok: true });
});

// ---- Serve frontend ----
app.get("*", (req, res) => {
  res.sendFile(__dirname + "/public/index.html");
});

app.listen(PORT, () =>
  console.log(`🚀 Server running on http://localhost:${PORT}`)
);


