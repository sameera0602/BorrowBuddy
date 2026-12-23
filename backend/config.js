const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

function parseBool(value, defaultValue) {
  if (value === undefined || value === null || value === "") return defaultValue;
  const normalized = String(value).trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes";
}

const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  collegeDomain: (process.env.COLLEGE_EMAIL_DOMAIN || "srmist.edu.in").trim().toLowerCase(),
  adminEmail: (process.env.ADMIN_EMAIL || "sm4721@srmist.edu.in").trim().toLowerCase(),
  // Testing / Portfolio evaluation flags
  // ALLOW_PUBLIC_EMAILS: allows Gmail and any valid email address alongside @srmist.edu.in
  allowPublicEmails: parseBool(process.env.ALLOW_PUBLIC_EMAILS, true),
  // AUTO_APPROVE_LISTINGS: publishes new listings immediately during testing phase
  autoApproveListings: parseBool(process.env.AUTO_APPROVE_LISTINGS, true),
  // DEMO_MODE: enables 1-click Demo Reviewer login without OTP verification
  demoMode: parseBool(process.env.DEMO_MODE, true),
  // REQUIRE_EMAIL_OTP: set true once EMAIL_WEBHOOK_URL (or Brevo/SMTP) is configured on Render
  requireEmailOtp: parseBool(process.env.REQUIRE_EMAIL_OTP, false),
  appStage: process.env.APP_STAGE || "beta",
  demoUserEmail: "demo.reviewer@gmail.com",
  demoUserName: "Alex (Demo Reviewer)"
};

module.exports = config;
