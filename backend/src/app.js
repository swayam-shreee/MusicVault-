const express = require("express");
const cors = require("cors");
const session = require("express-session");
const applePlaylistRoutes = require("./routes/applePlaylistRoutes");
const songRoutes = require("./routes/songRoutes");
const spotifyAuthRoutes = require("./routes/spotifyAuthRoutes");
const spotifyRoutes = require("./routes/spotifyRoutes");
const userRoutes = require("./routes/userRoutes");
const meRoutes = require("./routes/meRoutes");
const notFound = require("./middleware/notFound");
const errorHandler = require("./middleware/errorHandler");
const recommendationRoutes = require("./routes/recommendationRoutes");
const securityLogger = require("./middleware/securityLogger");
const requestId = require("./middleware/requestId");
const { corsOptionsDelegate } = require("./middleware/corsConfig");
const isProduction = process.env.NODE_ENV === "production";

if (isProduction && !process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET must be set in production");
}

const app = express();

app.use(requestId);
app.use(cors(corsOptionsDelegate));
app.use(express.json());
app.use(securityLogger);

app.use(
  session({
    secret:
      process.env.SESSION_SECRET ||
      "musicvault-development-secret",

    resave: false,

    saveUninitialized: false,

    cookie: {
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax"
    }
  })
);


app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "musicvault-backend",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  });
});


app.use("/api/v1/songs", songRoutes);
app.use("/api/v1/apple-playlist", applePlaylistRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/me", meRoutes);
app.use("/api/v1/recommendations", recommendationRoutes);

app.use("/api/auth/spotify",spotifyAuthRoutes);
app.use("/api/spotify",spotifyRoutes);


app.use(notFound);
app.use(errorHandler);


module.exports = app;
