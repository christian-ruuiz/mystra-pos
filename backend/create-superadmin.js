require("dotenv").config({ path: ".env" });

const bcrypt = require("bcrypt");
const { getMySqlPromiseConnection } = require("./src/config/mysql.db");

const email = "christixnruizvidiella@gmail.com";
const name = "Christian Ruiz";

async function createSuperAdmin() {
  const password = process.env.SA_PASSWORD;

  if (!password) {
    throw new Error("Falta SA_PASSWORD");
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("No se ha cargado DATABASE_URL desde .env");
  }

  const conn = await getMySqlPromiseConnection();

  try {
    const [existing] = await conn.query(
      "SELECT email FROM superadmins WHERE email = ? LIMIT 1",
      [email]
    );

if (existing.length) {
  const hash = await bcrypt.hash(password, 10);

  await conn.query(
    "UPDATE superadmins SET password = ?, name = ? WHERE email = ?",
    [hash, name, email]
  );

  console.log("SUPER ADMIN ACTUALIZADO CORRECTAMENTE");
  console.log("Email:", email);
  return;
}
    const hash = await bcrypt.hash(password, 10);

    await conn.query(
      "INSERT INTO superadmins (email, password, name) VALUES (?, ?, ?)",
      [email, hash, name]
    );

    console.log("SUPER ADMIN CREADO CORRECTAMENTE");
    console.log("Email:", email);
    console.log("Nombre:", name);
  } finally {
    conn.release();
  }
}

createSuperAdmin()
  .then(() => process.exit(0))
  .catch(error => {
    console.error("ERROR:", error.message);
    process.exit(1);
  });
