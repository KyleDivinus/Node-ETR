require("dotenv").config();
const express = require("express");
const session = require("express-session");
const MongoStore = require("connect-mongo");
const path = require("path");
const connectDB = require("./config/database");

const app = express();
if (!process.env.SESSION_SECRET) throw new Error("SESSION_SECRET is missing from .env");

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.use(session({
  name: "eventhub.sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    collectionName: "sessions",
    ttl: 60 * 60 * 4
  }),
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 4
  }
}));

app.get("/", (req, res) => res.redirect("/login"));
// Authentication and application routes will be mounted in the next stage.

const PORT = process.env.PORT || 3000;
connectDB().then(() => {
  app.listen(PORT, () => console.log(`EventHub running at http://localhost:${PORT}`));
}).catch(error => {
  console.error("Unable to start EventHub:", error.message);
  process.exit(1);
});
