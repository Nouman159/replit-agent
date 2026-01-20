import express, { type Express } from "express";
import fs from "fs";
import path from "path";

export function serveStatic(app: Express) {
  const distPath = path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  app.use(
    express.static(distPath, {
      maxAge: "1y",
      immutable: true,
      etag: true,
      lastModified: true,
      setHeaders: (res, filePath) => {
        // HTML should never be cached (SPA routing)
        if (filePath.endsWith(".html")) {
          res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          res.setHeader("Pragma", "no-cache");
          res.setHeader("Expires", "0");
        } 
        // Hashed assets (JS, CSS, fonts) - cache forever
        else if (
          filePath.endsWith(".js") ||
          filePath.endsWith(".css") ||
          filePath.endsWith(".woff2") ||
          filePath.endsWith(".woff")
        ) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          res.setHeader("Vary", "Accept-Encoding");
        } 
        // Images - cache for 1 week (good balance)
        else if (
          filePath.endsWith(".png") ||
          filePath.endsWith(".jpg") ||
          filePath.endsWith(".jpeg") ||
          filePath.endsWith(".gif") ||
          filePath.endsWith(".webp") ||
          filePath.endsWith(".svg") ||
          filePath.endsWith(".ico")
        ) {
          res.setHeader("Cache-Control", "public, max-age=604800");
        }
        // Videos - cache for 1 day
        else if (
          filePath.endsWith(".mp4") ||
          filePath.endsWith(".webm") ||
          filePath.endsWith(".mov")
        ) {
          res.setHeader("Cache-Control", "public, max-age=86400");
        }
      },
    })
  );

  app.use("*", (_req, res) => {
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
