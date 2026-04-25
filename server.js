const express = require("express");
const session = require("express-session");
const passport = require("passport");
const DiscordStrategy = require("passport-discord").Strategy;
const mongoose = require("mongoose");
const axios = require("axios");
const config = require("./config");

const app = express();
app.use(express.json());

mongoose.connect("mongodb://127.0.0.1:27017/tienda");

const User = mongoose.model("User", {
  discordId: String,
  username: String,
  isAdmin: { type: Boolean, default: false }
});

passport.use(new DiscordStrategy({
  clientID: config.discord.clientID,
  clientSecret: config.discord.clientSecret,
  callbackURL: config.discord.callbackURL,
  scope: ["identify", "guilds"]
}, async (accessToken, refreshToken, profile, done) => {

  const guilds = profile.guilds;
  const inServer = guilds.some(g => g.id === config.discord.serverID);
  if (!inServer) return done(null, false);

  let user = await User.findOne({ discordId: profile.id });
  if (!user) {
    user = await User.create({
      discordId: profile.id,
      username: profile.username
    });

    axios.post(config.webhook, {
      content: `Nuevo usuario: ${profile.username}`
    });
  }

  return done(null, user);
}));

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  const user = await User.findById(id);
  done(null, user);
});

app.use(session({ secret: "secret", resave: false, saveUninitialized: false }));
app.use(passport.initialize());
app.use(passport.session());

app.get("/", (req, res) => {
  res.send('<h1>Inicio</h1><a href="/auth/discord">Login con Discord</a>');
});

app.get("/auth/discord", passport.authenticate("discord"));

app.get("/auth/discord/callback",
  passport.authenticate("discord", { failureRedirect: "/" }),
  (req, res) => res.redirect("/dashboard")
);

app.get("/dashboard", (req, res) => {
  if (!req.user) return res.redirect("/");
  res.send(`<h1>Bienvenido ${req.user.username}</h1>`);
});

app.listen(3000, () => console.log("Servidor encendido"));