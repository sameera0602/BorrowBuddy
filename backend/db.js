const path = require("path");
const mysql = require("mysql2/promise");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

let poolConfig;

if (process.env.DATABASE_URL) {
  poolConfig = {
    uri: process.env.DATABASE_URL.trim(),
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    ssl: process.env.DB_SSL === "false" ? undefined : { minVersion: "TLSv1.2", rejectUnauthorized: false }
  };
} else {
  const host = (process.env.DB_HOST || "localhost").trim();
  const port = Number((process.env.DB_PORT || "3306").trim()) || 3306;
  const user = (process.env.DB_USER || "root").trim();
  const password = process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD.trim() : undefined;
  const database = (process.env.DB_NAME || "borrowbuddy").trim();
  const isRemote = host !== "localhost" && host !== "127.0.0.1";
  poolConfig = {
    host,
    port,
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    ...(process.env.DB_SSL === "true" || isRemote
      ? { ssl: { minVersion: "TLSv1.2", rejectUnauthorized: false } }
      : {})
  };
}

const db = mysql.createPool(poolConfig);

module.exports = db;
