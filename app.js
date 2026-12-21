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
  console.error("JWT_SECRET belum diisi di .env");
  process.exit(1);
}

if (!process.env.DB_URI) {
  console.error("DB_URI belum diisi di .env");
  process.exit(1);
}

const app = express();

const PORT = process.env.PORT || 3000;

// Middleware global
app.use(logger);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN,
    methods: ["GET", "POST", "PUT", "DELETE"],
  }),
);

app.use(express.json());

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

// Koneksi MongoDB
mongoose
  .connect(process.env.DB_URI)
  .then(() => {
    console.log("Terhubung ke MongoDB");

    app.listen(PORT, () => {
      console.log(`Server berjalan di http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Gagal terhubung:", err.message);
    process.exit(1);
  });
