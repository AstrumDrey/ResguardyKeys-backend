import dotenv from "dotenv";
dotenv.config({ path: "./.env" });

import cors, { CorsOptions } from "cors";
import express from "express";
import helmet from "helmet";
import router from "./api/routes/rutas_api";
import connectionDB from "./database";

const app = express();

app.set("trust proxy", 1);

const allowedOrigins = [
  "http://localhost:3000",
  "http://localhost:8081",
  "http://127.0.0.1:8081",
  "https://resguardy-keys-frontend.vercel.app",
];

const corsOptions: CorsOptions = {
  origin(origin, callback) {
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin) || origin.endsWith(".vercel.app")) {
      return callback(null, true);
    }

    callback(new Error("Not allowed by CORS"));
  },
  credentials: true,
};

app.use(cors(corsOptions));
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        fontSrc: ["'self'"],
      },
    },
  }),
);
app.use(express.json({ limit: "10kb" }));
app.use("/api", router);

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error("Error no controlado:", err);
    res.status(500).json({ message: "Error interno del servidor" });
  },
);

const PORT = parseInt(process.env.PORT || "3000", 10);

const startServer = async () => {
  await connectionDB();
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Backend funcionando correctamente en puerto ${PORT}`);
  });
};

startServer();
