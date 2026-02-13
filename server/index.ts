import "dotenv/config";

import express, { type Request, type Response, type NextFunction } from "express";
import { createServer } from "http";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { setupAuth } from "./auth";

const app = express();
const httpServer = createServer(app);

// ---------------------
// IMPORTANT FOR RENDER (sessions + HTTPS)
// ---------------------
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// ---------------------
// Middleware
// ---------------------

app.use(
  express.json({
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

app.use(express.urlencoded({ extended: false }));

// ---------------------
// Logger
// ---------------------

function log(message: string) {
  console.log(`[${new Date().toLocaleTimeString()}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;

  const originalResJson = res.json;
  let capturedJsonResponse: any;

  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;

    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;

      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

// ---------------------
// Start Server
// ---------------------

(async () => {
  try {
    // Setup Google Auth
    setupAuth(app);

    // Register API + WebSocket routes
    await registerRoutes(httpServer, app);

    // ---------------------
    // Global Error Handler
    // ---------------------
    app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
      console.error("Server Error:", err);

      if (res.headersSent) {
        return next(err);
      }

      res.status(err.status || 500).json({
        message: err.message || "Internal Server Error",
      });
    });

    // ---------------------
    // Frontend
    // ---------------------
    if (process.env.NODE_ENV === "production") {
      serveStatic(app);
    } else {
      const { setupVite } = await import("./vite");
      await setupVite(httpServer, app);
    }

    // ---------------------
    // Listen
    // ---------------------
    const port = parseInt(process.env.PORT || "5000", 10);

    httpServer.listen(port, () => {
      log(`🚀 Server running on port ${port}`);
    });

  } catch (error) {
    console.error("Startup Error:", error);
    process.exit(1);
  }
})();
