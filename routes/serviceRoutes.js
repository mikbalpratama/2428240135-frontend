const express = require("express");
const router = express.Router();

const serviceController = require("../controllers/serviceController");
const verifyToken = require("../middlewares/verifyToken");
const hanyaRole = require("../middlewares/hanyaRole");

// GET: Menampilkan semua jenis servis
router.get("/", serviceController.getAllServices);

// GET: Menampilkan jenis servis berdasarkan ID
router.get("/:id", serviceController.getServiceById);

// POST: Menambahkan jenis servis (khusus admin)
router.post(
  "/",
  verifyToken,
  hanyaRole("admin"),
  serviceController.createService,
);

// PUT: Mengubah jenis servis (khusus admin)
router.put(
  "/:id",
  verifyToken,
  hanyaRole("admin"),
  serviceController.updateService,
);

// DELETE: Menghapus jenis servis (khusus admin)
router.delete(
  "/:id",
  verifyToken,
  hanyaRole("admin"),
  serviceController.deleteService,
);

module.exports = router;
