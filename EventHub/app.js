require("dotenv").config(); // load .env first
process.env.TZ = "Asia/Manila"; // Philippine time

// libraries
const path = require("path");
const express = require("express");
const session = require("express-session");
const { MongoStore } = require("connect-mongo");

// our own files
const connectDB = require("./config/database");
const authRoutes = require("./routes/authRoutes");
const eventRoutes = require("./routes/eventRoutes");
const participantRoutes = require("./routes/participantRoutes");
const registrationRoutes = require("./routes/registrationRoutes");
const userRoutes = require("./routes/userRoutes");
const requireLogin = require("./middleware/auth");
const { isAdmin, visibleTo } = require("./utils/approval");
const Event = require("./models/Event");
const Participant = require("./models/Participant");
const Registration = require("./models/Registration");

const app = express();
const isProduction = process.env.NODE_ENV === "production";

// EJS pages are in the views folder
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.set("trust proxy", 1); // needed on Render

// reads form data into req.body
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, "public")));

// login sessions, saved in MongoDB
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: process.env.MONGODB_URI }),
  cookie: {
    httpOnly: true,        // browser scripts cannot read it
    secure: isProduction,  // HTTPS only when deployed
    sameSite: "lax",       // blocks most cross-site form posts
    maxAge: 1000 * 60 * 60 // 1 hour
  }
}));

// values every page needs
app.use((req, res, next) => {
  res.locals.currentUser = null;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
});

// connect each group of routes
app.use(authRoutes);
app.use("/events", eventRoutes);
app.use("/participants", participantRoutes);
app.use("/registrations", registrationRoutes);
app.use("/users", userRoutes);

// dashboard with record counts
app.get("/", requireLogin, async (req, res) => {
  const user = req.user;
  const mine = isAdmin(user) ? {} : { registeredBy: user._id };
  const visibleRegs = isAdmin(user) ? {} : { $or: [{ status: "Approved" }, mine] };
  const waiting = { approval: "Pending", ...(isAdmin(user) ? {} : { createdBy: user._id }) };

  const [events, participants, registrations, pendingEvents, pendingPeople, pendingRegs] = await Promise.all([
    Event.countDocuments(visibleTo(user)),
    Participant.countDocuments(visibleTo(user)),
    Registration.countDocuments(visibleRegs),
    Event.find(waiting).select("title"),
    Participant.find(waiting).select("fullName"),
    Registration.find({ status: "Pending", ...mine }).populate("event", "title").populate("participant", "fullName")
  ]);

  // links to everything waiting for approval
  const pending = [
    ...pendingEvents.map((e) => ({ url: `/events/${e.id}`, text: `Event: ${e.title}` })),
    ...pendingPeople.map((p) => ({ url: `/participants/${p.id}`, text: `Participant: ${p.fullName}` })),
    ...pendingRegs.map((r) => ({ url: `/registrations/${r.id}`, text: `Registration: ${r.participant?.fullName} for ${r.event?.title}` }))
  ];
  res.render("dashboard", { title: "Dashboard", pending, counts: { Events: events, Participants: participants, Registrations: registrations, Pending: pending.length } });
});

// page not found
app.use((req, res) => res.status(404).render("error", { title: "Not found", message: "Page not found." }));

// any unexpected error ends up here
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render("error", { title: "Error", message: "Something went wrong." });
});

const PORT = process.env.PORT || 3000;

// connect to the database first, then start the server
connectDB()
  .then(() => app.listen(PORT, () => console.log(`Open http://localhost:${PORT}`)))
  .catch((err) => console.error("Database connection failed:", err.message));