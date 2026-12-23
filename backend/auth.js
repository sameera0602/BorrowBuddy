const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("./db");
const sendOTP = require("./mailer");
const config = require("./config");

const router = express.Router();

const MAX_ATTEMPTS = 5;
const RESEND_SECONDS = 60;
const MAX_OTP_PER_DAY = 10;

// HASH OTP
function hashOTP(otp) {
  return crypto.createHash("sha256").update(otp).digest("hex");
}

// VALIDATE EMAIL (respects ALLOW_PUBLIC_EMAILS testing flag)
function isValidEmail(email) {
  if (!email || typeof email !== "string") return false;
  const trimmed = email.trim().toLowerCase();
  if (config.allowPublicEmails) {
    return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmed);
  }
  const escapedDomain = config.collegeDomain.replace(/\./g, "\\.");
  return new RegExp(`^[a-zA-Z0-9._%+-]+@${escapedDomain}$`).test(trimmed);
}

// FORMAT USER FOR RESPONSE
function formatUser(user, effectiveRole) {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.college_email,
    role: effectiveRole || user.role || "student",
    phone: user.phone || null,
    department: user.department || null,
    yearOfStudy: user.year_of_study || null,
    bio: user.bio || null,
    avatarUrl: user.avatar_url || null,
    isDemo: user.college_email.toLowerCase() === config.demoUserEmail,
    createdAt: user.created_at || null
  };
}

// CREATE JWT
function createToken(payload, expiresIn) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from server environment.");
  }

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn
  });
}

// SET LOGIN COOKIE
function setLoginCookie(res, user) {
  const token = createToken(
    {
      sub: user.id,
      email: user.college_email,
      purpose: "session"
    },
    "7d"
  );

  const isProduction = config.nodeEnv === "production";
  res.cookie("borrowbuddy_token", token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/"
  });

  return token;
}

// NORMALIZE EMAIL
function normalizeEmail(input) {
  return String(input || "").trim().toLowerCase().replace(/\s+/g, "");
}

// ENSURE DEMO REVIEWER ACCOUNT EXISTS
async function ensureDemoUser() {
  const [existing] = await db.execute(
    `SELECT id, full_name, college_email, role, phone, department, year_of_study, bio, avatar_url, created_at
     FROM users
     WHERE college_email = ?
     LIMIT 1`,
    [config.demoUserEmail]
  );

  if (existing.length > 0) {
    return existing[0];
  }

  const randomSecret = crypto.randomBytes(24).toString("hex");
  const passwordHash = await bcrypt.hash(randomSecret, 10);

  const [insertRes] = await db.execute(
    `INSERT INTO users (full_name, college_email, password_hash, email_verified, role, department, year_of_study, bio)
     VALUES (?, ?, ?, TRUE, 'student', ?, ?, ?)`,
    [
      config.demoUserName,
      config.demoUserEmail,
      passwordHash,
      "Computer Science & Engineering",
      "4th Year",
      "Portfolio & testing reviewer account. Explore borrowing, peer sharing, help requests, and chat!"
    ]
  );

  return {
    id: insertRes.insertId,
    full_name: config.demoUserName,
    college_email: config.demoUserEmail,
    role: "student",
    phone: null,
    department: "Computer Science & Engineering",
    year_of_study: "4th Year",
    bio: "Portfolio & testing reviewer account. Explore borrowing, peer sharing, help requests, and chat!",
    avatar_url: null,
    created_at: new Date()
  };
}

// ======================================
// PUBLIC APP CONFIG (Testing/Beta flags)
// ======================================
router.get("/config", function (req, res) {
  return res.json({
    success: true,
    config: {
      allowPublicEmails: config.allowPublicEmails,
      autoApproveListings: config.autoApproveListings,
      demoMode: config.demoMode,
      requireEmailOtp: config.requireEmailOtp,
      appStage: config.appStage,
      collegeDomain: config.collegeDomain
    }
  });
});

// ======================================
// DEMO REVIEWER 1-CLICK LOGIN (No OTP needed)
// ======================================
router.post("/demo-login", async function (req, res) {
  try {
    if (!config.demoMode) {
      return res.status(403).json({
        success: false,
        message: "Demo reviewer access is currently disabled."
      });
    }

    const demoUser = await ensureDemoUser();
    const token = setLoginCookie(res, demoUser);

    return res.json({
      success: true,
      message: "Signed in to the BorrowBuddy Demo Reviewer account!",
      token,
      user: formatUser(demoUser, "student")
    });
  } catch (error) {
    console.error("Demo login error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not start demo session. Please try again."
    });
  }
});

// ======================================
// STEP 0: CHECK USER (EXISTS)
// ======================================
router.post("/check-user", async function (req, res) {
  try {
    const cleanEmail = normalizeEmail(req.body.emailOrId || req.body.email || "");
    if (!cleanEmail) {
      return res.status(400).json({
        success: false,
        message: config.allowPublicEmails
          ? "Please enter a valid email address (e.g. you@gmail.com or sm4557@srmist.edu.in)."
          : `Please enter your official @${config.collegeDomain} college email.`
      });
    }

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: config.allowPublicEmails
          ? "Please enter a valid email address (e.g. you@gmail.com or sm4557@srmist.edu.in)."
          : `Only official @${config.collegeDomain} emails are accepted.`
      });
    }

    const [users] = await db.execute(
      "SELECT id, full_name, college_email, role FROM users WHERE college_email = ? LIMIT 1",
      [cleanEmail]
    );

    if (users.length > 0) {
      const u = users[0];
      return res.json({
        success: true,
        exists: true,
        isAdmin: false, // Do not advertise admin identity during public check
        email: u.college_email,
        fullName: u.full_name
      });
    }

    return res.json({
      success: true,
      exists: false,
      isAdmin: false,
      email: cleanEmail
    });
  } catch (error) {
    console.error("Check user error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error checking email address."
    });
  }
});

// ======================================
// DIRECT SIGNUP (when REQUIRE_EMAIL_OTP=false)
// ======================================
router.post("/register-direct", async function (req, res) {
  try {
    if (config.requireEmailOtp) {
      return res.status(403).json({
        success: false,
        message: "Email OTP verification is required. Please use /api/auth/register."
      });
    }

    const fullName = String(req.body.fullName || "").trim();
    const email = normalizeEmail(req.body.email || req.body.collegeEmail || "");
    const password = String(req.body.password || "");

    if (fullName.length < 2 || fullName.length > 100) {
      return res.status(400).json({ success: false, message: "Please enter a valid full name." });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address." });
    }
    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({ success: false, message: "Password must be between 8 and 72 characters." });
    }

    const [existing] = await db.execute("SELECT id FROM users WHERE college_email = ? LIMIT 1", [email]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: "This email already has an account. Please log in." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await db.execute(
      `INSERT INTO users (full_name, college_email, password_hash, email_verified, role)
       VALUES (?, ?, ?, TRUE, 'student')`,
      [fullName, email, passwordHash]
    );

    const newUser = {
      id: result.insertId,
      full_name: fullName,
      college_email: email,
      role: "student",
      created_at: new Date()
    };

    const token = setLoginCookie(res, newUser);
    return res.status(201).json({
      success: true,
      message: "Account created!",
      token,
      user: formatUser(newUser, "student")
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ success: false, message: "This email already has an account. Please log in." });
    }
    console.error("Direct register error:", error.message);
    return res.status(500).json({ success: false, message: "Could not create account. Please try again." });
  }
});

// ======================================
// DIRECT PASSWORD RESET (demo beta only when REQUIRE_EMAIL_OTP=false; blocks admin accounts)
// ======================================
router.post("/reset-password-direct", async function (req, res) {
  try {
    if (config.requireEmailOtp || !config.demoMode) {
      return res.status(403).json({
        success: false,
        message: "Password reset requires email OTP verification."
      });
    }

    const email = normalizeEmail(req.body.email || req.body.collegeEmail || "");
    const password = String(req.body.password || "");

    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address." });
    }
    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({ success: false, message: "Password must be between 8 and 72 characters." });
    }

    const [users] = await db.execute(
      `SELECT id, full_name, college_email, role, phone, department, year_of_study, bio, avatar_url, created_at
       FROM users
       WHERE college_email = ?
       LIMIT 1`,
      [email]
    );

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: "No account found for this email." });
    }

    const user = users[0];
    if (user.role === "admin" || user.college_email.toLowerCase() === config.adminEmail) {
      return res.status(403).json({ success: false, message: "Admin passwords cannot be reset without OTP verification." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await db.execute(
      "UPDATE users SET password_hash = ?, email_verified = TRUE WHERE id = ?",
      [passwordHash, user.id]
    );

    const token = setLoginCookie(res, { ...user, role: "student" });
    return res.json({
      success: true,
      message: "Password updated! You're now logged in.",
      token,
      user: formatUser(user, "student")
    });
  } catch (error) {
    console.error("Direct reset password error:", error.message);
    return res.status(500).json({ success: false, message: "Could not reset password. Please try again." });
  }
});

// ======================================
// STEP 1: REGISTER - SEND OTP
// ======================================
router.post("/register", async function (req, res) {
  try {
    const fullName = String(req.body.fullName || "").trim();
    const email = normalizeEmail(req.body.collegeEmail || req.body.email || "");

    if (fullName.length < 2 || fullName.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid full name."
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: config.allowPublicEmails
          ? "Please enter a valid email address (Gmail, SRM, or personal email)."
          : `Use a valid @${config.collegeDomain} email address.`
      });
    }

    const [users] = await db.execute(
      "SELECT id FROM users WHERE college_email = ?",
      [email]
    );

    if (users.length > 0) {
      return res.status(409).json({
        success: false,
        message: "This email already has an account. Please log in."
      });
    }

    const [recentOTPs] = await db.execute(
      `SELECT created_at FROM signup_otps
       WHERE college_email = ?
       AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
       ORDER BY created_at DESC`,
      [email]
    );

    if (recentOTPs.length >= MAX_OTP_PER_DAY) {
      return res.status(429).json({
        success: false,
        message: "OTP limit reached for today. Please try again tomorrow."
      });
    }

    if (recentOTPs.length > 0) {
      const lastSent = new Date(recentOTPs[0].created_at).getTime();
      const wait = RESEND_SECONDS * 1000 - (Date.now() - lastSent);
      if (wait > 0) {
        return res.status(429).json({
          success: false,
          message: `Please wait ${Math.ceil(wait / 1000)} seconds before requesting another OTP.`
        });
      }
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = hashOTP(otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await db.execute(
      `UPDATE signup_otps
       SET consumed = TRUE
       WHERE college_email = ?
       AND purpose = 'signup'
       AND consumed = FALSE`,
      [email]
    );

    await db.execute(
      `INSERT INTO signup_otps
       (student_number, college_email, full_name, otp_hash, expires_at, purpose)
       VALUES (NULL, ?, ?, ?, ?, 'signup')`,
      [email, fullName, otpHash, expiresAt]
    );

    try {
      await sendOTP(email, otp, "signup");
    } catch (emailError) {
      console.error("OTP email error:", emailError.message);

      await db.execute(
        `UPDATE signup_otps
         SET consumed = TRUE
         WHERE college_email = ?
         AND purpose = 'signup'
         AND consumed = FALSE`,
        [email]
      );

      return res.status(502).json({
        success: false,
        message: "Could not send verification email right now. Please try again in a moment."
      });
    }

    return res.json({
      success: true,
      message: `OTP sent to ${email}. Check your inbox (or spam folder) — expires in 5 minutes.`
    });
  } catch (error) {
    console.error("Register error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again."
    });
  }
});

// ======================================
// FORGOT PASSWORD — STEP 1: SEND RESET OTP
// ======================================
router.post("/forgot-password", async function (req, res) {
  try {
    const email = normalizeEmail(req.body.email || req.body.collegeEmail || "");

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address."
      });
    }

    const [users] = await db.execute(
      "SELECT id, full_name, college_email FROM users WHERE college_email = ? LIMIT 1",
      [email]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No account found for this email. Please sign up first."
      });
    }

    const [recentOTPs] = await db.execute(
      `SELECT created_at FROM signup_otps
       WHERE college_email = ?
       AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
       ORDER BY created_at DESC`,
      [email]
    );

    if (recentOTPs.length >= MAX_OTP_PER_DAY) {
      return res.status(429).json({
        success: false,
        message: "OTP limit reached for today. Please try again tomorrow."
      });
    }

    if (recentOTPs.length > 0) {
      const lastSent = new Date(recentOTPs[0].created_at).getTime();
      const wait = RESEND_SECONDS * 1000 - (Date.now() - lastSent);
      if (wait > 0) {
        return res.status(429).json({
          success: false,
          message: `Please wait ${Math.ceil(wait / 1000)} seconds before requesting another OTP.`
        });
      }
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = hashOTP(otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await db.execute(
      `UPDATE signup_otps
       SET consumed = TRUE
       WHERE college_email = ?
       AND purpose = 'reset'
       AND consumed = FALSE`,
      [email]
    );

    await db.execute(
      `INSERT INTO signup_otps
       (student_number, college_email, full_name, otp_hash, expires_at, purpose)
       VALUES (NULL, ?, ?, ?, ?, 'reset')`,
      [email, users[0].full_name || null, otpHash, expiresAt]
    );

    try {
      await sendOTP(email, otp, "reset");
    } catch (emailError) {
      console.error("Reset OTP email error:", emailError.message);

      await db.execute(
        `UPDATE signup_otps
         SET consumed = TRUE
         WHERE college_email = ?
         AND purpose = 'reset'
         AND consumed = FALSE`,
        [email]
      );

      return res.status(502).json({
        success: false,
        message: "Could not send reset code right now. Please try again shortly."
      });
    }

    return res.json({
      success: true,
      message: `Reset code sent to ${email}. Check inbox or spam.`
    });
  } catch (error) {
    console.error("Forgot password error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again."
    });
  }
});

// ======================================
// FORGOT PASSWORD — STEP 2: VERIFY RESET OTP
// ======================================
router.post("/verify-reset-otp", async function (req, res) {
  try {
    const email = normalizeEmail(req.body.email || req.body.collegeEmail || "");
    const otp = String(req.body.otp || "").trim();

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address."
      });
    }

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: "Enter the six-digit OTP."
      });
    }

    const [rows] = await db.execute(
      `SELECT id, otp_hash, expires_at, failed_attempts
       FROM signup_otps
       WHERE college_email = ?
       AND purpose = 'reset'
       AND consumed = FALSE
       ORDER BY created_at DESC
       LIMIT 1`,
      [email]
    );

    if (rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No active reset code found. Please request a new one."
      });
    }

    const record = rows[0];

    if (record.failed_attempts >= MAX_ATTEMPTS) {
      await db.execute("UPDATE signup_otps SET consumed = TRUE WHERE id = ?", [record.id]);
      return res.status(429).json({
        success: false,
        message: "Too many attempts. Please request a new code."
      });
    }

    if (Date.now() > new Date(record.expires_at).getTime()) {
      await db.execute("UPDATE signup_otps SET consumed = TRUE WHERE id = ?", [record.id]);
      return res.status(400).json({
        success: false,
        message: "Code expired. Please request a new one."
      });
    }

    const submittedHash = hashOTP(otp);
    const correct = crypto.timingSafeEqual(
      Buffer.from(submittedHash, "hex"),
      Buffer.from(record.otp_hash, "hex")
    );

    if (!correct) {
      await db.execute(
        "UPDATE signup_otps SET failed_attempts = failed_attempts + 1 WHERE id = ?",
        [record.id]
      );
      return res.status(400).json({
        success: false,
        message: "Incorrect code. Please try again."
      });
    }

    await db.execute("UPDATE signup_otps SET verified_at = NOW() WHERE id = ?", [record.id]);

    const resetToken = createToken(
      {
        email,
        otpId: record.id,
        purpose: "reset-password"
      },
      "10m"
    );

    return res.json({
      success: true,
      resetToken,
      message: "Code verified! Enter your new password."
    });
  } catch (error) {
    console.error("Verify reset OTP error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again."
    });
  }
});

// ======================================
// FORGOT PASSWORD — STEP 3: SET NEW PASSWORD
// ======================================
router.post("/reset-password", async function (req, res) {
  let connection;
  try {
    const resetToken = String(req.body.resetToken || "");
    const password = String(req.body.password || "");

    if (!resetToken) {
      return res.status(400).json({
        success: false,
        message: "Please verify your reset code first."
      });
    }

    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 8 to 72 characters."
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({
        success: false,
        message: "Reset session expired. Please request a new code."
      });
    }

    if (
      decoded.purpose !== "reset-password" ||
      !decoded.otpId ||
      !isValidEmail(decoded.email || "")
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid reset session. Please start again."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [otpRows] = await connection.execute(
      `SELECT id, verified_at, consumed
       FROM signup_otps
       WHERE id = ?
       AND college_email = ?
       AND purpose = 'reset'
       FOR UPDATE`,
      [decoded.otpId, decoded.email]
    );

    if (otpRows.length === 0 || !otpRows[0].verified_at || otpRows[0].consumed) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Reset code is no longer valid. Please request a new one."
      });
    }

    const verifiedAt = new Date(otpRows[0].verified_at).getTime();
    if (Date.now() - verifiedAt > 10 * 60 * 1000) {
      await connection.rollback();
      return res.status(401).json({
        success: false,
        message: "Reset verification expired. Please request a new code."
      });
    }

    const [users] = await connection.execute(
      `SELECT id, full_name, college_email, role, phone, department, year_of_study, bio, avatar_url, created_at
       FROM users
       WHERE college_email = ?
       LIMIT 1`,
      [decoded.email]
    );

    if (users.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Account not found."
      });
    }

    await connection.execute(
      "UPDATE users SET password_hash = ?, email_verified = TRUE WHERE id = ?",
      [passwordHash, users[0].id]
    );

    await connection.execute("UPDATE signup_otps SET consumed = TRUE WHERE id = ?", [decoded.otpId]);

    await connection.commit();

    const user = users[0];
    const effectiveRole =
      user.role === "admin" || user.college_email.toLowerCase() === config.adminEmail
        ? "admin"
        : "student";
    const token = setLoginCookie(res, { ...user, role: effectiveRole });

    return res.json({
      success: true,
      message: "Password updated! You're now logged in.",
      token,
      user: formatUser(user, effectiveRole)
    });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Reset password error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not reset password. Please try again."
    });
  } finally {
    if (connection) connection.release();
  }
});

// ======================================
// STEP 2: VERIFY OTP
// ======================================
router.post("/verify-otp", async function (req, res) {
  try {
    const email = normalizeEmail(req.body.collegeEmail || req.body.email || "");
    const otp = String(req.body.otp || "").trim();

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address."
      });
    }

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: "Enter the six-digit OTP."
      });
    }

    const [rows] = await db.execute(
      `SELECT id, otp_hash, expires_at, failed_attempts
       FROM signup_otps
       WHERE college_email = ?
       AND purpose = 'signup'
       AND consumed = FALSE
       ORDER BY created_at DESC
       LIMIT 1`,
      [email]
    );

    if (rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No active OTP found. Please request a new one."
      });
    }

    const record = rows[0];

    if (record.failed_attempts >= MAX_ATTEMPTS) {
      await db.execute("UPDATE signup_otps SET consumed = TRUE WHERE id = ?", [record.id]);
      return res.status(429).json({
        success: false,
        message: "Too many attempts. Please request a new OTP."
      });
    }

    if (Date.now() > new Date(record.expires_at).getTime()) {
      await db.execute("UPDATE signup_otps SET consumed = TRUE WHERE id = ?", [record.id]);
      return res.status(400).json({
        success: false,
        message: "OTP expired. Please request a new one."
      });
    }

    const submittedHash = hashOTP(otp);
    const correct = crypto.timingSafeEqual(
      Buffer.from(submittedHash, "hex"),
      Buffer.from(record.otp_hash, "hex")
    );

    if (!correct) {
      await db.execute(
        "UPDATE signup_otps SET failed_attempts = failed_attempts + 1 WHERE id = ?",
        [record.id]
      );
      return res.status(400).json({
        success: false,
        message: "Incorrect OTP. Please try again."
      });
    }

    await db.execute("UPDATE signup_otps SET verified_at = NOW() WHERE id = ?", [record.id]);

    const signupToken = createToken(
      {
        email,
        otpId: record.id,
        purpose: "finish-signup"
      },
      "10m"
    );

    return res.json({
      success: true,
      signupToken,
      message: "Email verified! Now set your password."
    });
  } catch (error) {
    console.error("OTP verification error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again."
    });
  }
});

// ======================================
// STEP 3: CREATE PASSWORD + SAVE USER
// ======================================
router.post("/set-password", async function (req, res) {
  let connection;

  try {
    const signupToken = String(req.body.signupToken || "");
    const password = String(req.body.password || "");

    if (!signupToken) {
      return res.status(400).json({
        success: false,
        message: "Please verify your email first."
      });
    }

    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 8 to 72 characters."
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(signupToken, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({
        success: false,
        message: "Signup verification expired. Please verify your email again."
      });
    }

    if (
      decoded.purpose !== "finish-signup" ||
      !decoded.otpId ||
      !isValidEmail(decoded.email || "")
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid signup verification. Please start again."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [otpRows] = await connection.execute(
      `SELECT id, full_name, verified_at, consumed
       FROM signup_otps
       WHERE id = ?
       AND college_email = ?
       AND purpose = 'signup'
       FOR UPDATE`,
      [decoded.otpId, decoded.email]
    );

    if (otpRows.length === 0 || !otpRows[0].verified_at || otpRows[0].consumed) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Verification is no longer valid. Please start again."
      });
    }

    const verifiedAt = new Date(otpRows[0].verified_at).getTime();
    if (Date.now() - verifiedAt > 10 * 60 * 1000) {
      await connection.rollback();
      return res.status(401).json({
        success: false,
        message: "Signup verification expired. Please verify your email again."
      });
    }

    const [existing] = await connection.execute(
      "SELECT id FROM users WHERE college_email = ?",
      [decoded.email]
    );

    if (existing.length > 0) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "This email already has an account. Please log in."
      });
    }

    await connection.execute(
      `INSERT INTO users
       (full_name, college_email, password_hash, email_verified, role)
       VALUES (?, ?, ?, TRUE, 'student')`,
      [otpRows[0].full_name, decoded.email, passwordHash]
    );

    await connection.execute("UPDATE signup_otps SET consumed = TRUE WHERE id = ?", [decoded.otpId]);

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: "Account created! You can now log in with your email and password.",
      fullName: otpRows[0].full_name,
      email: decoded.email
    });
  } catch (error) {
    if (connection) await connection.rollback();
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "This email already has an account. Please log in."
      });
    }
    console.error("Set password error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not create your account. Please try again."
    });
  } finally {
    if (connection) connection.release();
  }
});

// ======================================
// STEP 4: LOGIN (strict bcrypt verification)
// ======================================
router.post("/login", async function (req, res) {
  try {
    const email = normalizeEmail(req.body.collegeEmail || req.body.emailOrId || req.body.email || "");
    const password = String(req.body.password || "");

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email address and password are required."
      });
    }

    const [users] = await db.execute(
      `SELECT id, full_name, college_email, password_hash, email_verified, role, phone, department, year_of_study, bio, avatar_url, created_at
       FROM users
       WHERE college_email = ?
       LIMIT 1`,
      [email]
    );

    if (users.length === 0 || !users[0].password_hash || !users[0].email_verified) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const user = users[0];
    const passwordMatches = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const isAdminUser = user.role === "admin" || user.college_email.toLowerCase() === config.adminEmail;
    const effectiveRole = isAdminUser ? "admin" : "student";
    const token = setLoginCookie(res, { ...user, role: effectiveRole });

    return res.json({
      success: true,
      message: "Login successful!",
      token,
      user: formatUser(user, effectiveRole)
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again."
    });
  }
});

// ======================================
// STEP 5: LOGOUT
// ======================================
router.post("/logout", function (req, res) {
  const isProduction = config.nodeEnv === "production";
  res.clearCookie("borrowbuddy_token", {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/"
  });

  return res.json({
    success: true,
    message: "Logged out successfully."
  });
});

// ======================================
// STEP 6: CURRENT USER / SESSION CHECK
// ======================================
router.get("/me", async function (req, res) {
  try {
    let token = null;

    if (req.cookies && req.cookies.borrowbuddy_token) {
      token = req.cookies.borrowbuddy_token;
    } else if (req.headers.authorization && req.headers.authorization.startsWith("Bearer ")) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "No active session."
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({
        success: false,
        message: "Session expired."
      });
    }

    if (decoded.purpose !== "session" || !decoded.sub) {
      return res.status(401).json({
        success: false,
        message: "Invalid session."
      });
    }

    const [users] = await db.execute(
      `SELECT id, full_name, college_email, role, phone, department, year_of_study, bio, avatar_url, created_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [decoded.sub]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: "User not found."
      });
    }

    const user = users[0];
    const effectiveRole =
      user.role === "admin" || user.college_email.toLowerCase() === config.adminEmail
        ? "admin"
        : "student";

    return res.json({
      success: true,
      user: formatUser(user, effectiveRole)
    });
  } catch (error) {
    console.error("Auth /me error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Internal server error."
    });
  }
});

module.exports = router;
