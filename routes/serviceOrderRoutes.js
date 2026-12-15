const express = require("express");
const router = express.Router();

const serviceOrderController = require("../controllers/serviceOrderController");
const verifyToken = require("../middlewares/verifyToken");
const hanyaRole = require("../middlewares/hanyaRole");

// GET: Menampilkan semua pesanan servis
router.get("/", verifyToken, serviceOrderController.getAllServiceOrders);

// GET: Ringkasan antrean (hanya jumlah, tanpa data pelanggan)
router.get(
  "/queue-summary",
  verifyToken,
  serviceOrderController.getQueueSummary,
);

// GET: Menampilkan pesanan berdasarkan ID
router.get("/:id", verifyToken, serviceOrderController.getServiceOrderById);

// POST: Mengajukan booking servis (khusus user)
router.post(
  "/booking",
  verifyToken,
  hanyaRole("user"),
  serviceOrderController.createServiceBooking,
);

// POST: Menambahkan pesanan servis (khusus admin)
router.post(
  "/",
  verifyToken,
  hanyaRole("admin"),
  serviceOrderController.createServiceOrder,
);

// PUT: Mengubah pesanan servis (khusus admin)
router.put(
  "/:id",
  verifyToken,
  hanyaRole("admin"),
  serviceOrderController.updateServiceOrder,
);

// DELETE: Menghapus pesanan servis (khusus admin)
router.delete(
  "/:id",
  verifyToken,
  hanyaRole("admin"),
  serviceOrderController.deleteServiceOrder,
);

module.exports = router;
