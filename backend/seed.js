const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const db = require("./db");
const config = require("./config");

async function ensureUser(fullName, email, department, yearOfStudy, bio) {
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

async function seed() {
  console.log("Seeding BorrowBuddy testing/demo data...");

  try {
    // 1. Ensure demo reviewer and sample peer accounts
    const demoId = await ensureUser(
      config.demoUserName,
      config.demoUserEmail,
      "Computer Science & Engineering",
      "4th Year",
      "Portfolio & testing reviewer account. Explore borrowing, instant listing publish, peer help, and real-time chat!"
    );

    const ananyaId = await ensureUser(
      "Ananya Nair",
      "ananya.demo@gmail.com",
      "Electronics & Communication",
      "3rd Year",
      "IoT club lead happy to share Arduino kits, sensors, and lab gear between exams."
    );

    const rohanId = await ensureUser(
      "Rohan Verma",
      "rohan.demo@gmail.com",
      "Computer Science & Engineering",
      "4th Year",
      "Placement coordinator. Sharing blazers, handwritten DSA/DBMS notes, and study gear."
    );

    const kavyaId = await ensureUser(
      "Kavya Krishnan",
      "kavya.demo@gmail.com",
      "Biotechnology",
      "2nd Year",
      "Keeping campus sustainable by lending lab coats, badminton rackets, and drafters."
    );

    // 2. Sample Marketplace Listings (idempotent by title)
    const sampleListings = [
      {
        ownerId: rohanId,
        title: "Casio fx-991EX ClassWiz Calculator",
        category: "Calculators",
        description: "Original high-resolution ClassWiz scientific calculator with matrix, integration, and equation solver modes. Ideal for Engineering Maths and semester exams. Comes with protective slide cover and fresh battery.",
        condition: "like_new",
        price: 30,
        deposit: 200,
        location: "Central Library — Ground Floor",
        rules: "Please keep the slide cover on and return right after your exam slot.",
        image: "/demo-items/calculator.svg"
      },
      {
        ownerId: kavyaId,
        title: "Chemistry Lab Coat & Safety Goggles",
        category: "Lab Equipment",
        description: "Clean, pressed white cotton lab coat (Size M/L) bundled with anti-fog transparent safety goggles. Freshly laundered and ready for Chemistry or Biotech lab practicals.",
        condition: "good",
        price: 25,
        deposit: 150,
        location: "Tech Park — Biotech Block Entrance",
        rules: "Wash gently if spilled; return within 24 hours of practical.",
        image: "/demo-items/lab-coat.svg"
      },
      {
        ownerId: rohanId,
        title: "DSA & DBMS Handwritten Notes Bundle",
        category: "Books and Notes",
        description: "Complete semester-wise spiral-bound handwritten notes covering Trees, Graphs, Dynamic Programming, SQL Normalization, Transactions, and Indexing. Includes solved previous-year question papers.",
        condition: "like_new",
        price: 20,
        deposit: 100,
        location: "Main Canteen Study Tables",
        rules: "No pen markings or highlights please. Photocopying is fine!",
        image: "/demo-items/books-notes.svg"
      },
      {
        ownerId: ananyaId,
        title: "Arduino Uno R3 IoT Starter Kit",
        category: "Electronics",
        description: "Full hackathon-ready kit: Arduino Uno R3 board, USB cable, breadboard, ultrasonic sensor, DHT11 temp/humidity sensor, servo motor, OLED display, and jumper wires packed in a compact organizer box.",
        condition: "like_new",
        price: 60,
        deposit: 400,
        location: "Innovation Lab — Block 3",
        rules: "Count all sensors during pickup and return. No soldering directly onto the Uno pins.",
        image: "/demo-items/arduino-kit.svg"
      },
      {
        ownerId: kavyaId,
        title: "Yonex Badminton Racket Pair + Shuttles",
        category: "Sports Equipment",
        description: "Two lightweight graphite badminton rackets with fresh grip tape plus a half-tube of nylon shuttlecocks. Great for evening matches at the campus indoor court.",
        condition: "good",
        price: 40,
        deposit: 200,
        location: "Sports Complex Reception",
        rules: "Avoid concrete floor scrapes; keep strings dry.",
        image: "/demo-items/badminton.svg"
      },
      {
        ownerId: ananyaId,
        title: "LED Ring Light & Extendable Tripod",
        category: "Event Supplies",
        description: "10-inch dimmable LED ring light with 3 color temperature modes, phone mount, and sturdy 5ft aluminum tripod. Perfect for club promo shoots, hackathons, or video resumes.",
        condition: "brand_new",
        price: 80,
        deposit: 300,
        location: "Auditorium Lobby / Tech Park",
        rules: "Carry back inside the zip pouch with USB power cable included.",
        image: "/demo-items/tripod-light.svg"
      },
      {
        ownerId: kavyaId,
        title: "Mini Drafter & Engineering Drawing Kit",
        category: "Lab Equipment",
        description: "Precision Omega mini drafter with steel scale, compass set, set squares, and sheet container tube. Everything needed for Engineering Graphics labs and exams.",
        condition: "good",
        price: 35,
        deposit: 150,
        location: "Architecture Block Porch",
        rules: "Loosen knob before folding back into the pouch.",
        image: "/demo-items/drafter.svg"
      },
      {
        ownerId: rohanId,
        title: "Formal Navy Blazer (Placement Ready)",
        category: "Clothing and Accessories",
        description: "Sharp slim-fit navy blue blazer (Size 40) with matching pocket square. Freshly dry-cleaned — ideal for campus placement interviews, symposiums, and seminar presentations.",
        condition: "like_new",
        price: 100,
        deposit: 500,
        location: "Hostel Block A — Reception",
        rules: "Hang immediately after use and avoid perfume stains near the collar.",
        image: "/demo-items/blazer.svg"
      }
    ];

    const insertedListingIds = {};
    for (const item of sampleListings) {
      const [existing] = await db.execute(
        "SELECT id FROM listings WHERE title = ? LIMIT 1",
        [item.title]
      );
      if (existing.length > 0) {
        insertedListingIds[item.title] = existing[0].id;
        continue;
      }

      const [res] = await db.execute(
        `INSERT INTO listings
         (owner_id, title, category, description, item_condition, rental_price_per_day, deposit_amount, pickup_location, rules, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`,
        [
          item.ownerId,
          item.title,
          item.category,
          item.description,
          item.condition,
          item.price,
          item.deposit,
          item.location,
          item.rules
        ]
      );

      await db.execute(
        "INSERT INTO listing_images (listing_id, image_url, is_primary) VALUES (?, ?, 1)",
        [res.insertId, item.image]
      );
      insertedListingIds[item.title] = res.insertId;
      console.log(`  + Added listing: ${item.title}`);
    }

    // 3. Sample Help a Buddy Requests (idempotent by title)
    const sampleHelp = [
      {
        requesterId: ananyaId,
        title: "IEEE Format Polish for Final Year Capstone Paper",
        category: "Docs and Formatting",
        description: "Looking for a peer comfortable with LaTeX / Overleaf two-column IEEE formatting to help align figures, bibliography citations, and table captions before our review presentation.",
        budget: 200,
        daysAhead: 4
      },
      {
        requesterId: kavyaId,
        title: "DBMS ER-Diagram & Normalization Study Session",
        category: "Study Together",
        description: "Preparing for next week's internal test. Would love to pair up for 90 minutes at the Central Library to walk through BCNF decomposition and tricky SQL joins.",
        budget: 0,
        daysAhead: 3
      },
      {
        requesterId: rohanId,
        title: "Pitch Deck Slide Design for Smart India Hackathon",
        category: "Slides and Design",
        description: "We have our problem statement, architecture diagram, and prototype metrics ready — need help refining a crisp 8-slide Figma/Canva deck with consistent typography.",
        budget: 250,
        daysAhead: 5
      },
      {
        requesterId: ananyaId,
        title: "Full-Stack Mock Interview (React + Node + SQL)",
        category: "Peer Tutoring",
        description: "Looking for a senior or fellow builder to run a 45-minute mock technical interview covering REST APIs, database indexing, and React state management.",
        budget: 150,
        daysAhead: 7
      }
    ];

    for (const hr of sampleHelp) {
      const [existing] = await db.execute(
        "SELECT id FROM help_requests WHERE title = ? LIMIT 1",
        [hr.title]
      );
      if (existing.length > 0) continue;

      const deadlineDate = new Date(Date.now() + hr.daysAhead * 86400000).toISOString().split("T")[0];
      await db.execute(
        `INSERT INTO help_requests (requester_id, title, category, description, deadline, budget, status)
         VALUES (?, ?, ?, ?, ?, ?, 'open')`,
        [hr.requesterId, hr.title, hr.category, hr.description, deadlineDate, hr.budget]
      );
      console.log(`  + Added help request: ${hr.title}`);
    }

    // 4. Sample Booking + Negotiation Chat for Demo Reviewer (so My Borrowings & My Chats look alive!)
    const arduinoId = insertedListingIds["Arduino Uno R3 IoT Starter Kit"];
    if (arduinoId) {
      const [existingBooking] = await db.execute(
        "SELECT id FROM bookings WHERE listing_id = ? AND borrower_id = ? LIMIT 1",
        [arduinoId, demoId]
      );

      if (existingBooking.length === 0) {
        const start = new Date(Date.now() + 86400000).toISOString().split("T")[0];
        const end = new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0];
        const [bookingRes] = await db.execute(
          `INSERT INTO bookings
           (listing_id, borrower_id, owner_id, start_date, end_date, total_price, status, borrower_notes, lender_confirmed_pickup)
           VALUES (?, ?, ?, ?, ?, 180.00, 'accepted', 'Need this for our weekend IoT hackathon demo!', 1)`,
          [arduinoId, demoId, ananyaId, start, end]
        );

        const [convRes] = await db.execute(
          `INSERT INTO conversations (type, booking_id, listing_id, user1_id, user2_id)
           VALUES ('booking', ?, ?, ?, ?)`,
          [bookingRes.insertId, arduinoId, demoId, ananyaId]
        );

        const convId = convRes.insertId;
        await db.execute(
          "INSERT INTO messages (conversation_id, sender_id, message_text) VALUES (?, ?, ?)",
          [
            convId,
            demoId,
            "Hi Ananya! I sent a borrow request for the Arduino Uno R3 kit for our hackathon. Would ₹150 for 3 days work?"
          ]
        );
        await db.execute(
          "INSERT INTO messages (conversation_id, sender_id, message_text) VALUES (?, ?, ?)",
          [
            convId,
            ananyaId,
            "Hey Alex! Request accepted ✅ I packed all sensors + USB cable. Meet me near Innovation Lab Block 3 at 4 PM — I already marked handover confirmed on my end!"
          ]
        );
        console.log("  + Added sample booking & chat conversation for Demo Reviewer");
      }
    }

    console.log("BorrowBuddy seed completed cleanly!");
  } catch (err) {
    console.error("Seed error:", err);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

seed();
