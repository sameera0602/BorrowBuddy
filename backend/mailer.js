const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const nodemailer = require("nodemailer");

function getTransporter() {
  const host = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
  const port = Number((process.env.SMTP_PORT || "587").trim()) || 587;
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").replace(/\s+/g, "");

  return {
    user,
    transporter: nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user,
        pass
      }
    })
  };
}

async function sendOTP(email, otp, purpose = "signup") {
  const { user, transporter } = getTransporter();
  if (!user) {
    throw new Error("SMTP_USER is not configured.");
  }

  const isReset = purpose === "reset";
  const subject = isReset
    ? "BorrowBuddy - Password Reset Code"
    : "BorrowBuddy - Verify Your Email";

  const text = isReset
    ? `Hi,\n\nWe received a request to reset your BorrowBuddy password.\n\nYour password reset code is: ${otp}\n\nThis code expires in 5 minutes.\nIf you did not request this, you can safely ignore this email.`
    : `Welcome to BorrowBuddy!\n\nYour verification code is: ${otp}\n\nThis code expires in 5 minutes.\nIf you did not request this, you can safely ignore this email.`;

  await transporter.sendMail({
    from: `"BorrowBuddy" <${user}>`,
    to: email,
    subject,
    text
  });
}

async function verifyMailer() {
  const { transporter } = getTransporter();
  return transporter.verify();
}

module.exports = sendOTP;
module.exports.verifyMailer = verifyMailer;
