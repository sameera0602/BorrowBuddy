const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const fs = require("fs");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const config = require("./config");

const TABLE_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    college_email VARCHAR(255) NOT NULL UNIQUE,
    email_verified TINYINT(1) DEFAULT 0,
    role ENUM('student', 'admin') DEFAULT 'student',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    password_hash VARCHAR(255) DEFAULT NULL,
    full_name VARCHAR(100) DEFAULT NULL,
    phone VARCHAR(20) DEFAULT NULL,
    department VARCHAR(100) DEFAULT NULL,
    year_of_study VARCHAR(20) DEFAULT NULL,
    bio TEXT DEFAULT NULL,
    avatar_url VARCHAR(500) DEFAULT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

  `CREATE TABLE IF NOT EXISTS signup_otps (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_number VARCHAR(30) DEFAULT NULL,
    college_email VARCHAR(255) NOT NULL,
    otp_hash VARCHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    failed_attempts INT DEFAULT 0,
    consumed TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    purpose ENUM('signup', 'login', 'reset') NOT NULL DEFAULT 'signup',
    request_id CHAR(36) DEFAULT NULL UNIQUE,
    verified_at DATETIME DEFAULT NULL,
    full_name VARCHAR(100) DEFAULT NULL,
    INDEX idx_otp_email_created (college_email, created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`
];

async function ensureDatabaseExists() {
  if (process.env.DATABASE_URL) return;
  const dbName = (process.env.DB_NAME || "borrowbuddy").trim();
  const host = (process.env.DB_HOST || "localhost").trim();
  const port = Number((process.env.DB_PORT || "3306").trim()) || 3306;
  const user = (process.env.DB_USER || "root").trim();
  const password = process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD.trim() : undefined;
  const isRemote = host !== "localhost" && host !== "127.0.0.1";

  let adminConn;
  try {
    adminConn = await mysql.createConnection({
      host,
      port,
      user,
      password,
      ...(process.env.DB_SSL === "true" || isRemote ? { ssl: { minVersion: "TLSv1.2", rejectUnauthorized: false } } : {})
    });
    await adminConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
  } catch (err) {
    // Non-fatal if user lacks CREATE DATABASE privilege or DB already exists
    console.warn("ensureDatabaseExists warning:", err.message);
  } finally {
    if (adminConn) await adminConn.end();
  }
}

async function ensureUser(db, fullName, email, department, yearOfStudy, bio) {
  const [existing] = await db.execute(
    "SELECT id FROM users WHERE college_email = ? LIMIT 1",
    [email]
  );
  if (existing.length > 0) return existing[0].id;

  const passwordHash = await bcrypt.hash(crypto.randomBytes(16).toString("hex"), 10);
  const [res] = await db.execute(
    `INSERT INTO users (full_name, college_email, password_hash, email_verified, role, department, year_of_study, bio)
     VALUES (?, ?, ?, TRUE, 'student', ?, ?, ?)`,
    [fullName, email, passwordHash, department, yearOfStudy, bio]
  );
  return res.insertId;
}

async function seedIfEmpty(db) {
  if (!config.demoMode) return;

  const [rows] = await db.query("SELECT COUNT(*) AS cnt FROM listings");
  if (rows[0].cnt > 0) return;

  console.log("Database has no listings yet — auto-seeding demo marketplace data...");

  const demoId = await ensureUser(
    db,
    config.demoUserName,
    config.demoUserEmail,
    "Computer Science & Engineering",
    "4th Year",
    "Portfolio & testing reviewer account. Explore borrowing, peer sharing, help requests, and chat!"
  );

  const ananyaId = await ensureUser(
    db,
    "Ananya Nair",
    "ananya.demo@gmail.com",
    "Electronics & Communication",
    "3rd Year",
    "IoT club lead happy to share Arduino kits, sensors, and lab gear between exams."
  );

  const rohanId = await ensureUser(
    db,
    "Rohan Verma",
    "rohan.demo@gmail.com",
    "Computer Science & Engineering",
    "4th Year",
    "Placement coordinator. Sharing blazers, handwritten DSA/DBMS notes, and study gear."
  );

  const kavyaId = await ensureUser(
    db,
    "Kavya Krishnan",
    "kavya.demo@gmail.com",
    "Biotechnology",
    "2nd Year",
    "Keeping campus sustainable by lending lab coats, badminton rackets, and drafters."
  );

  const sampleListings = [
    [rohanId, "Casio fx-991EX ClassWiz Calculator", "Calculators", "Original high-resolution ClassWiz scientific calculator with matrix, integration, and equation solver modes. Comes with protective slide cover and fresh battery.", "like_new", 30, 200, "Central Library — Ground Floor", "Please keep the slide cover on and return right after your exam slot.", "/demo-items/calculator.svg"],
    [kavyaId, "Chemistry Lab Coat & Safety Goggles", "Lab Equipment", "Clean, pressed white cotton lab coat (Size M/L) bundled with anti-fog transparent safety goggles. Freshly laundered and ready for practicals.", "good", 25, 150, "Tech Park — Biotech Block Entrance", "Wash gently if spilled; return within 24 hours of practical.", "/demo-items/lab-coat.svg"],
    [rohanId, "DSA & DBMS Handwritten Notes Bundle", "Books and Notes", "Complete semester-wise spiral-bound handwritten notes covering Trees, Graphs, Dynamic Programming, SQL Normalization, Transactions, and Indexing.", "like_new", 20, 100, "Main Canteen Study Tables", "No pen markings or highlights please. Photocopying is fine!", "/demo-items/books-notes.svg"],
    [ananyaId, "Arduino Uno R3 IoT Starter Kit", "Electronics", "Full hackathon-ready kit: Arduino Uno R3 board, USB cable, breadboard, ultrasonic sensor, DHT11 sensor, servo motor, OLED display, and jumper wires.", "like_new", 60, 400, "Innovation Lab — Block 3", "Count all sensors during pickup and return. No soldering directly onto the Uno pins.", "/demo-items/arduino-kit.svg"],
    [kavyaId, "Yonex Badminton Racket Pair + Shuttles", "Sports Equipment", "Two lightweight graphite badminton rackets with fresh grip tape plus a half-tube of nylon shuttlecocks. Great for evening matches.", "good", 40, 200, "Sports Complex Reception", "Avoid concrete floor scrapes; keep strings dry.", "/demo-items/badminton.svg"],
    [ananyaId, "LED Ring Light & Extendable Tripod", "Event Supplies", "10-inch dimmable LED ring light with 3 color modes, phone mount, and sturdy 5ft aluminum tripod. Great for hackathons or video resumes.", "brand_new", 80, 300, "Auditorium Lobby / Tech Park", "Carry back inside the zip pouch with USB power cable included.", "/demo-items/tripod-light.svg"],
    [kavyaId, "Mini Drafter & Engineering Drawing Kit", "Lab Equipment", "Precision Omega mini drafter with steel scale, compass set, set squares, and sheet container tube.", "good", 35, 150, "Architecture Block Porch", "Loosen knob before folding back into the pouch.", "/demo-items/drafter.svg"],
    [rohanId, "Formal Navy Blazer (Placement Ready)", "Clothing and Accessories", "Sharp slim-fit navy blue blazer (Size 40) with matching pocket square. Freshly dry-cleaned for interviews and presentations.", "like_new", 100, 500, "Hostel Block A — Reception", "Hang immediately after use and avoid perfume stains near the collar.", "/demo-items/blazer.svg"]
  ];

  let arduinoId = null;
  for (const [ownerId, title, category, description, condition, price, deposit, location, rules, image] of sampleListings) {
    const [res] = await db.execute(
      `INSERT INTO listings
       (owner_id, title, category, description, item_condition, rental_price_per_day, deposit_amount, pickup_location, rules, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`,
      [ownerId, title, category, description, condition, price, deposit, location, rules]
    );
    await db.execute(
      "INSERT INTO listing_images (listing_id, image_url, is_primary) VALUES (?, ?, 1)",
      [res.insertId, image]
    );
    if (title.startsWith("Arduino")) arduinoId = res.insertId;
  }

  const [helpCount] = await db.query("SELECT COUNT(*) AS cnt FROM help_requests");
  if (helpCount[0].cnt === 0) {
    const sampleHelp = [
      [ananyaId, "IEEE Format Polish for Final Year Capstone Paper", "Docs and Formatting", "Looking for a peer comfortable with LaTeX / Overleaf two-column IEEE formatting to help align figures, bibliography citations, and table captions.", 200, 4],
      [kavyaId, "DBMS ER-Diagram & Normalization Study Session", "Study Together", "Preparing for next week's internal test. Let's pair up for 90 minutes at the Central Library to walk through BCNF decomposition and SQL joins.", 0, 3],
      [rohanId, "Pitch Deck Slide Design for Smart India Hackathon", "Slides and Design", "Problem statement, architecture diagram, and prototype metrics are ready — need help refining a crisp 8-slide Figma/Canva deck.", 250, 5],
      [ananyaId, "Full-Stack Mock Interview (React + Node + SQL)", "Peer Tutoring", "Looking for a fellow builder to run a 45-minute mock technical interview covering REST APIs, indexing, and React state management.", 150, 7]
    ];
    for (const [requesterId, title, category, description, budget, daysAhead] of sampleHelp) {
      const deadline = new Date(Date.now() + daysAhead * 86400000).toISOString().split("T")[0];
      await db.execute(
        `INSERT INTO help_requests (requester_id, title, category, description, deadline, budget, status)
         VALUES (?, ?, ?, ?, ?, ?, 'open')`,
        [requesterId, title, category, description, deadline, budget]
      );
    }
  }

  if (arduinoId) {
    const start = new Date(Date.now() + 86400000).toISOString().split("T")[0];
    const end = new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0];
    const [bRes] = await db.execute(
      `INSERT INTO bookings
       (listing_id, borrower_id, owner_id, start_date, end_date, total_price, status, borrower_notes, lender_confirmed_pickup)
       VALUES (?, ?, ?, ?, ?, 180.00, 'accepted', 'Need this for our weekend IoT hackathon demo!', 1)`,
      [arduinoId, demoId, ananyaId, start, end]
    );
    const [cRes] = await db.execute(
      `INSERT INTO conversations (type, booking_id, listing_id, user1_id, user2_id)
       VALUES ('booking', ?, ?, ?, ?)`,
      [bRes.insertId, arduinoId, demoId, ananyaId]
    );
    await db.execute(
      "INSERT INTO messages (conversation_id, sender_id, message_text) VALUES (?, ?, ?)",
      [cRes.insertId, demoId, "Hi Ananya! I sent a borrow request for the Arduino Uno R3 kit for our hackathon. Would ₹150 for 3 days work?"]
    );
    await db.execute(
      "INSERT INTO messages (conversation_id, sender_id, message_text) VALUES (?, ?, ?)",
      [cRes.insertId, ananyaId, "Hey Alex! Request accepted ✅ I packed all sensors + USB cable. Meet me near Innovation Lab Block 3 at 4 PM — I already marked handover confirmed on my end!"]
    );
  }

  console.log("Auto-seed completed successfully!");
}

async function bootstrapDatabase() {
  try {
    await ensureDatabaseExists();
    const db = require("./db");

    for (const stmt of TABLE_STATEMENTS) {
      await db.query(stmt);
    }

    // Ensure signup_otps.purpose supports password reset OTPs on existing DBs
    try {
      await db.query(
        "ALTER TABLE signup_otps MODIFY COLUMN purpose ENUM('signup', 'login', 'reset') NOT NULL DEFAULT 'signup'"
      );
    } catch (alterErr) {
      console.warn("signup_otps purpose alter skipped:", alterErr.message);
    }

    const sqlPath = path.join(__dirname, "schema.sql");
    if (fs.existsSync(sqlPath)) {
      const sqlContent = fs.readFileSync(sqlPath, "utf-8");
      const createTableRegex = /CREATE TABLE IF NOT EXISTS [\s\S]*?\)(?: ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci)?;/gi;
      const matches = sqlContent.match(createTableRegex) || [];
      for (const stmt of matches) {
        await db.query(stmt);
      }
    }

    await seedIfEmpty(db);
    console.log("BorrowBuddy database bootstrap complete.");
  } catch (err) {
    console.error("Database bootstrap warning:", err.message);
  }
}

module.exports = bootstrapDatabase;
