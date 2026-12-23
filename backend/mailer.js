const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const nodemailer = require("nodemailer");

function buildEmailContent(otp, purpose = "signup") {
  const isReset = purpose === "reset";
  const subject = isReset
    ? "BorrowBuddy — Password Reset Code"
    : "BorrowBuddy — Verify Your Email";

  const heading = isReset ? "Reset your password" : "Verify your email";
  const intro = isReset
    ? "Use this 6-digit code to reset your BorrowBuddy password."
    : "Welcome to BorrowBuddy! Use this 6-digit code to verify your email address.";

  const text =
    `${intro}\n\n` +
    `Code: ${otp}\n\n` +
    `This code expires in 5 minutes.\n` +
    `If you did not request this, you can safely ignore this email.`;

  const html = `
    <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; max-width: 440px; margin: 0 auto; background: #F5F4EE; padding: 28px 20px; border-radius: 18px; border: 2px solid #141414;">
      <div style="background: #F6B83C; border: 2px solid #141414; border-radius: 12px; width: 44px; height: 44px; line-height: 44px; text-align: center; font-weight: 800; font-size: 18px; color: #141414; margin-bottom: 16px;">BB</div>
      <h2 style="margin: 0 0 8px; color: #141414; font-size: 22px;">${heading}</h2>
      <p style="margin: 0 0 20px; color: #404040; font-size: 14px; line-height: 1.5;">${intro}</p>
      <div style="background: #FFFFFF; border: 2px solid #141414; border-radius: 14px; padding: 18px; text-align: center; box-shadow: 3px 3px 0 #141414;">
        <span style="font-size: 32px; font-weight: 800; letter-spacing: 0.25em; color: #141414;">${otp}</span>
      </div>
      <p style="margin: 18px 0 0; color: #666666; font-size: 12px;">Expires in 5 minutes. Ignore this email if you didn't request it.</p>
    </div>
  `;

  return { subject, text, html };
}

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
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 12000,
      auth: {
        user,
        pass
      }
    })
  };
}

async function sendViaWebhook({ url, secret, to, subject, text, html }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        secret: secret || "",
        to,
        subject,
        text,
        html
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      throw new Error(`Email webhook error (${response.status}): ${errBody}`);
    }
    const resultText = await response.text().catch(() => "");
    if (resultText && resultText.toLowerCase().includes("unauthorized")) {
      throw new Error("Email webhook rejected secret.");
    }
  } finally {
    clearTimeout(timeout);
  }
}

async function sendViaBrevo({ apiKey, senderEmail, to, subject, text, html }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        sender: { name: "BorrowBuddy", email: senderEmail },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      throw new Error(`Brevo API error (${response.status}): ${errBody}`);
    }
  } finally {
    clearTimeout(timeout);
  }
}

async function sendViaResend({ apiKey, senderEmail, to, subject, text, html }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: `BorrowBuddy <${senderEmail}>`,
        to: [to],
        subject,
        html,
        text
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      throw new Error(`Resend API error (${response.status}): ${errBody}`);
    }
  } finally {
    clearTimeout(timeout);
  }
}

async function sendOTP(email, otp, purpose = "signup") {
  const { subject, text, html } = buildEmailContent(otp, purpose);

  const webhookUrl = (process.env.EMAIL_WEBHOOK_URL || "").trim();
  const webhookSecret = (process.env.EMAIL_WEBHOOK_SECRET || "").trim();
  const brevoKey = (process.env.BREVO_API_KEY || "").trim();
  const resendKey = (process.env.RESEND_API_KEY || "").trim();
  const senderEmail = (
    process.env.BREVO_SENDER_EMAIL ||
    process.env.EMAIL_FROM ||
    process.env.SMTP_USER ||
    ""
  ).trim();

  // 0. 100% Free Gmail via Google Apps Script Web App (HTTPS port 443 — works on Render free tier)
  if (webhookUrl) {
    await sendViaWebhook({ url: webhookUrl, secret: webhookSecret, to: email, subject, text, html });
    return;
  }

  // 1. Preferred for cloud hosts (Render free tier blocks outbound SMTP ports 25/465/587)
  if (brevoKey) {
    if (!senderEmail) {
      throw new Error("BREVO_SENDER_EMAIL (or SMTP_USER) is required with BREVO_API_KEY.");
    }
    await sendViaBrevo({ apiKey: brevoKey, senderEmail, to: email, subject, text, html });
    return;
  }

  // 2. Optional Resend HTTPS API
  if (resendKey) {
    await sendViaResend({
      apiKey: resendKey,
      senderEmail: senderEmail || "onboarding@resend.dev",
      to: email,
      subject,
      text,
      html
    });
    return;
  }

  // 3. Fallback: direct SMTP (works locally; blocked on Render free tier)
  const { user, transporter } = getTransporter();
  if (!user) {
    throw new Error("No email provider configured (set BREVO_API_KEY or SMTP_USER/SMTP_PASS).");
  }

  await transporter.sendMail({
    from: `"BorrowBuddy" <${user}>`,
    to: email,
    subject,
    text,
    html
  });
}

async function verifyMailer() {
  if ((process.env.EMAIL_WEBHOOK_URL || "").trim()) {
    return true;
  }
  if ((process.env.BREVO_API_KEY || "").trim()) {
    return true;
  }
  if ((process.env.RESEND_API_KEY || "").trim()) {
    return true;
  }
  const { transporter } = getTransporter();
  return transporter.verify();
}

module.exports = sendOTP;
module.exports.verifyMailer = verifyMailer;
