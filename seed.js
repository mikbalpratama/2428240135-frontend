// seed.js
// Mengisi database dengan jenis servis dan pesanan servis.
// Aman dijalankan berulang: data lama dihapus sebelum data baru dimasukkan.

require("dotenv").config({ quiet: true });

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const Service = require("./models/serviceModel");
const ServiceOrder = require("./models/serviceOrderModel");
const User = require("./models/userModel");

const SERVICES = [
  {
    nama: "Ganti Oli",
    deskripsi: "Penggantian oli mesin kendaraan",
    hargaDasar: 150000,
  },
  {
    nama: "Tune Up",
    deskripsi: "Pemeriksaan dan penyetelan mesin kendaraan",
    hargaDasar: 300000,
  },
  {
    nama: "Ganti Kampas Rem",
    deskripsi: "Penggantian kampas rem kendaraan",
    hargaDasar: 200000,
  },
  {
    nama: "Service Berkala",
    deskripsi: "Pemeriksaan dan perawatan kendaraan berkala",
    hargaDasar: 250000,
  },
  {
    nama: "Pengecekan Aki",
    deskripsi: "Pemeriksaan kondisi dan penggantian aki kendaraan",
    hargaDasar: 100000,
  },
];

const SERVICE_ORDERS = [
  {
    platNomor: "BG 1000 AZ",
    namaPelanggan: "Hendra Wijaya",
    detailKendaraan: { merk: "Toyota", tipe: "Avanza", tahun: 2022 },
    biaya: 150000,
    status: "antre",
  },
  {
    platNomor: "BG 1001 BZ",
    namaPelanggan: "Sari Utami",
    detailKendaraan: { merk: "Honda", tipe: "Brio", tahun: 2021 },
    biaya: 300000,
    status: "dikerjakan",
  },
  {
    platNomor: "BG 1002 CZ",
    namaPelanggan: "Budi Santoso",
    detailKendaraan: { merk: "Suzuki", tipe: "Ertiga", tahun: 2020 },
    biaya: 200000,
    status: "selesai",
  },
  {
    platNomor: "BG 1003 DZ",
    namaPelanggan: "Andi Saputra",
    detailKendaraan: { merk: "Mitsubishi", tipe: "Xpander", tahun: 2023 },
    biaya: 250000,
    status: "antre",
  },
  {
    platNomor: "BG 1004 EZ",
    namaPelanggan: "Dina Maharani",
    detailKendaraan: { merk: "Daihatsu", tipe: "Xenia", tahun: 2022 },
    biaya: 100000,
    status: "dikerjakan",
  },
];

const USERS = [
  { username: "demo_admin", password: "Admin12345", role: "admin" },
  { username: "demo_user1", password: "User12345", role: "user" },
  { username: "demo_user2", password: "User12345", role: "user" },
  { username: "demo_user3", password: "User12345", role: "user" },
];

async function main() {
  if (!process.env.DB_URI) {
    throw new Error("DB_URI belum diisi pada file .env");
  }

  await mongoose.connect(process.env.DB_URI);

  await ServiceOrder.deleteMany({});
  await Service.deleteMany({});

  const services = await Service.insertMany(SERVICES);
  const serviceOrders = SERVICE_ORDERS.map((order, index) => ({
    ...order,
    jenisServis: services[index]._id,
  }));
  await ServiceOrder.insertMany(serviceOrders);

  await Promise.all(
    USERS.map(async (user) => {
      const password = await bcrypt.hash(user.password, 10);
      await User.updateOne(
        { username: user.username },
        {
          $setOnInsert: { username: user.username, password, role: user.role },
        },
        { upsert: true },
      );
    }),
  );

  console.log(
    `Seed selesai: ${services.length} jenis servis, ${serviceOrders.length} pesanan servis, ${USERS.length} akun contoh`,
  );

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error("Seed gagal:", error.message);
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  process.exit(1);
});
