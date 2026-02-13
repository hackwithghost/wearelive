import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import session from "express-session";
import { Express } from "express";

export function setupAuth(app: Express) {
  if (!process.env.GOOGLE_CLIENT_ID) {
    throw new Error("GOOGLE_CLIENT_ID missing");
  }
  if (!process.env.GOOGLE_CLIENT_SECRET) {
    throw new Error("GOOGLE_CLIENT_SECRET missing");
  }
  if (!process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET missing");
  }

  app.use(
    session({
      secret: process.env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      },
    })
  );

  app.use(passport.initialize());
  app.use(passport.session());

  const baseURL =
    process.env.NODE_ENV === "production"
      ? `https://${process.env.RENDER_EXTERNAL_HOSTNAME}`
      : "http://localhost:5000";

  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: `${baseURL}/auth/google/callback`,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        return done(null, {
          id: profile.id,
          name: profile.displayName,
          email: profile.emails?.[0]?.value,
          picture: profile.photos?.[0]?.value,
        });
      }
    )
  );

  passport.serializeUser((user, done) => done(null, user));
  passport.deserializeUser((user: any, done) => done(null, user));

  // Google login
  app.get(
    "/auth/google",
    passport.authenticate("google", { scope: ["profile", "email"] })
  );

  // Callback
  app.get(
    "/auth/google/callback",
    passport.authenticate("google", { failureRedirect: "/" }),
    (_req, res) => {
      res.redirect("/");
    }
  );

  // Support old login route
  app.get("/api/login", (_req, res) => {
    res.redirect("/auth/google");
  });

  // Auth status
  app.get("/api/auth/status", (req: any, res) => {
    if (req.isAuthenticated?.()) {
      return res.json({ isAuthenticated: true, user: req.user });
    }
    res.json({ isAuthenticated: false });
  });

  // Logout
  app.get("/logout", (req: any, res) => {
    req.logout(() => {
      res.redirect("/");
    });
  });
}
