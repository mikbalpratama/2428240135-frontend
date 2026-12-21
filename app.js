require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const logger = require("./middlewares/logger");

const { notFoundHandler, errorHandler } = require("./middlewares/errorHandler");

// Import routes
const serviceRoutes = require("./routes/serviceRoutes");
const serviceOrderRoutes = require("./routes/serviceOrderRoutes");
const authRoutes = require("./routes/authRoutes"); // bersama require lainnya

// Cek JWT_SECRET
if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET belum diatur");
}

if (!process.env.DB_URI) {
  throw new Error("DB_URI belum diatur");
}

const app = express();

const PORT = process.env.PORT || 3000;
let dbConnection;

// Middleware global
app.use(logger);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN,
    methods: ["GET", "POST", "PUT", "DELETE"],
  }),
);

app.use(express.json());

async function connectToDatabase() {
  if (mongoose.connection.readyState === 1) return;

  if (!dbConnection) {
    dbConnection = mongoose.connect(process.env.DB_URI).catch((error) => {
      dbConnection = null;
      throw error;
    });
  }

  await dbConnection;
}

app.use(async (req, res, next) => {
  try {
    await connectToDatabase();
    next();
  } catch (error) {
    next(error);
  }
});

// Route utama
app.get("/", (req, res) => {
  res.json({
    nama: process.env.NAMA,
    nim: process.env.NPM,
    topik: 23,
    endpoints: [
      "GET /services",
      "GET /services/:id",
      "POST /services",
      "PUT /services/:id",
      "DELETE /services/:id",
      "GET /service-orders",
      "GET /service-orders/queue-summary",
      "GET /service-orders/:id",
      "POST /service-orders",
      "PUT /service-orders/:id",
      "DELETE /service-orders/:id",
    ],
  });
});

// Route jenis servis
app.use("/services", serviceRoutes);
app.use("/api/services", serviceRoutes);

// Route pesanan servis
app.use("/service-orders", serviceOrderRoutes);
app.use("/api/service-orders", serviceOrderRoutes);
app.use("/auth", authRoutes);
app.use("/api/auth", authRoutes);

// Error handler

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
  });
}
