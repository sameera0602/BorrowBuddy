import React, { useState } from "react";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Lock,
  User as UserIcon,
  Mail,
  KeyRound,
  MessageSquare,
  ShieldCheck,
  Smartphone,
  FlaskConical,
  Package,
  Play
} from "lucide-react";

type Screen = "identify" | "login" | "signup" | "otp" | "password";

export function AuthPage() {
  const { setUser, setCurrentTab, appConfig, demoLogin } = useAuth();

  // Screen & Input States
  const [screen, setScreen] = useState<Screen>("identify");
  const [identifier, setIdentifier] = useState("");
  const [resolvedEmail, setResolvedEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [signupToken, setSignupToken] = useState("");
  const [useOtpVerification, setUseOtpVerification] = useState(false);

  // Feedback States
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const allowPublic = appConfig.allowPublicEmails;

  function resetToIdentify() {
    setMessage("");
    setIsError(false);
    setPassword("");
    setConfirmPassword("");
    setOtp("");
    setSignupToken("");
    setUseOtpVerification(false);
    setScreen("identify");
  }

  async function handleDemoAccess() {
    setMessage("");
    setIsError(false);
    setDemoLoading(true);
    try {
      await demoLogin();
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Could not start demo session.");
    } finally {
      setDemoLoading(false);
    }
  }

  // 1. IDENTIFY EMAIL
  async function handleIdentifySubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setIsError(false);
    setLoading(true);

    const norm = identifier.trim().toLowerCase().replace(/\s+/g, "");
    if (!norm) {
      setIsError(true);
      setMessage(
        allowPublic
          ? "Please enter a valid email address (e.g. you@gmail.com)."
          : `Please enter your official @${appConfig.collegeDomain} email.`
      );
      setLoading(false);
      return;
    }

    const emailRegex = allowPublic
      ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      : new RegExp(`^[^\\s@]+@${appConfig.collegeDomain.replace(/\./g, "\\.")}$`);

    if (!emailRegex.test(norm)) {
      setIsError(true);
      setMessage(
        allowPublic
          ? "Please enter a valid email address (Gmail, SRM, or personal email)."
          : `Only official @${appConfig.collegeDomain} emails are accepted.`
      );
      setLoading(false);
      return;
    }

    try {
      const checkRes = await api.checkUser(norm);
      setResolvedEmail(checkRes.email);

      if (checkRes.exists) {
        setFullName(checkRes.fullName || "Member");
        setScreen("login");
        setMessage(`Welcome back, ${checkRes.fullName || "Member"}! Enter your password to continue.`);
      } else {
        setFullName("");
        setScreen("signup");
        setMessage(
          allowPublic
            ? `New account for ${checkRes.email}. Set up your name & password in seconds — or verify via email OTP.`
            : `New student detected! Enter your name to receive a verification OTP on ${checkRes.email}.`
        );
      }
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Could not check email. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // 2. SIGNUP (Quick password signup OR OTP email verification)
  async function handleSignupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setIsError(false);
    setLoading(true);

    try {
      const cleanName = fullName.trim();
      if (cleanName.length < 2) {
        throw new Error("Please enter your full name (at least 2 characters).");
      }

      if (useOtpVerification || !allowPublic) {
        await api.register(cleanName, resolvedEmail);
        setScreen("otp");
        setMessage(`6-digit OTP sent to ${resolvedEmail}. Check your inbox or spam folder.`);
      } else {
        if (password.length < 8 || password.length > 72) {
          throw new Error("Password must be between 8 and 72 characters.");
        }
        const res = await api.quickSignup(cleanName, resolvedEmail, password);
        if (res.success && res.user) {
          setUser(res.user);
          setCurrentTab("home");
        }
      }
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Could not complete signup.");
    } finally {
      setLoading(false);
    }
  }

  // 3. VERIFY OTP
  async function handleOtpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setIsError(false);
    setLoading(true);

    try {
      const result = await api.verifyOtp(resolvedEmail, otp.trim());
      setSignupToken(result.signupToken);
      setScreen("password");
      setMessage("Email verified! Now create your account password.");
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Invalid or expired OTP.");
    } finally {
      setLoading(false);
    }
  }

  // 4. SET PASSWORD AFTER OTP
  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setIsError(false);
    setLoading(true);

    try {
      if (password.length < 8 || password.length > 72) {
        throw new Error("Password must be between 8 and 72 characters.");
      }
      if (password !== confirmPassword) {
        throw new Error("Passwords do not match.");
      }

      await api.setPassword(signupToken, password);
      const loginRes = await api.login(resolvedEmail, password);
      if (loginRes.success && loginRes.user) {
        setUser(loginRes.user);
        setCurrentTab("home");
      } else {
        setScreen("login");
        setMessage("Account created! Please enter your password to log in.");
      }
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setLoading(false);
    }
  }

  // 5. PASSWORD LOGIN
  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setIsError(false);
    setLoading(true);

    try {
      const res = await api.login(resolvedEmail, password);
      if (res.success && res.user) {
        setUser(res.user);
        setCurrentTab(res.user.role === "admin" ? "admin" : "home");
      }
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  }

  const featureHighlights = [
    {
      icon: Package,
      title: "P2P Item Marketplace",
      desc: "List, search, filter, and book campus gear with double-booking prevention."
    },
    {
      icon: MessageSquare,
      title: "Direct Chat & Price Negotiation",
      desc: "Persistent MySQL-backed conversations linked directly to listings & help posts."
    },
    {
      icon: ShieldCheck,
      title: "Dual-Confirmation Handover",
      desc: "Both borrower and lender confirm pickup & return using SQL transactions."
    },
    {
      icon: Smartphone,
      title: "Installable Offline-Ready PWA",
      desc: "Workbox service worker, app manifest, mobile bottom nav & home-screen install."
    }
  ];

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "18px 16px",
        background: "transparent"
      }}
    >
      <style>{`
        .auth-shell {
          width: 100%;
          max-width: 1080px;
          display: grid;
          grid-template-columns: 1fr;
          gap: 24px;
          align-items: center;
        }
        @media (min-width: 900px) {
          .auth-shell {
            grid-template-columns: 1.14fr 0.86fr;
            gap: 38px;
          }
        }
        .auth-hero {
          display: none;
        }
        @media (min-width: 900px) {
          .auth-hero {
            display: flex;
            flex-direction: column;
            gap: 18px;
          }
        }
      `}</style>

      <div className="auth-shell">
        {/* LEFT COLUMN: Portfolio Showcase Hero (Desktop) */}
        <div className="auth-hero">
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "6px 12px",
                borderRadius: 999,
                background: "var(--accent-yellow-light)",
                color: "var(--accent-yellow-text)",
                fontSize: 11.5,
                fontWeight: 800,
                letterSpacing: "0.06em",
                border: "1px solid rgba(245, 158, 11, 0.3)"
              }}
            >
              <FlaskConical size={13} />
              BETA • TESTING PHASE
            </span>
            <span className="campus-pill">OPEN FOR EVALUATION</span>
          </div>

          <div>
            <h1
              style={{
                fontSize: "clamp(34px, 4vw, 48px)",
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: "-0.04em",
                color: "var(--ink)"
              }}
            >
              Borrow smart.<br />
              <span style={{ color: "var(--primary)" }}>Share faster</span> on campus.
            </h1>
            <p
              style={{
                fontSize: 15.5,
                color: "var(--text-muted)",
                marginTop: 14,
                lineHeight: 1.65,
                maxWidth: 500
              }}
            >
              <strong>BorrowBuddy</strong> is a full-stack peer-to-peer rental marketplace & academic support Progressive Web App built originally for SRMIST Tiruchirappalli — currently in open <strong>Beta Testing Phase</strong> so anyone with Gmail or any email can explore every workflow.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {featureHighlights.map((item, i) => {
              const Icon = item.icon;
              return (
                <div
                  key={i}
                  style={{
                    background: "rgba(255,255,255,0.78)",
                    backdropFilter: "blur(10px)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "var(--radius-lg)",
                    padding: "16px",
                    boxShadow: "var(--shadow-sm)"
                  }}
                >
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      background: "var(--primary-light)",
                      color: "var(--primary)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      marginBottom: 10
                    }}
                  >
                    <Icon size={18} />
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--ink)" }}>{item.title}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4, lineHeight: 1.45 }}>
                    {item.desc}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tech Stack Pills */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-subtle)", marginRight: 4, letterSpacing: "0.06em" }}>
              STACK:
            </span>
            {["React 19", "TypeScript", "Node.js", "Express 5", "MySQL", "JWT + bcrypt", "PWA / Workbox"].map((tech) => (
              <span
                key={tech}
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: "var(--ink)",
                  background: "rgba(255,255,255,0.85)",
                  border: "1px solid var(--border-color)",
                  padding: "4px 10px",
                  borderRadius: 999
                }}
              >
                {tech}
              </span>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN: Auth Card */}
        <div
          className="bb-card"
          style={{
            width: "100%",
            maxWidth: 450,
            margin: "0 auto",
            padding: "24px 24px",
            position: "relative"
          }}
        >
          {/* Brand Header */}
          <div style={{ textAlign: "center", marginBottom: 22 }}>
            <div
              style={{
                width: 50,
                height: 50,
                borderRadius: "15px",
                background: "var(--ink)",
                color: "#A7F3D0",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 22,
                fontWeight: 800,
                margin: "0 auto 10px",
                boxShadow: "0 8px 24px rgba(23, 32, 51, 0.16)",
                fontFamily: "var(--font-display)"
              }}
            >
              BB
            </div>
            <h2 style={{ fontSize: 26, fontWeight: 700, color: "var(--text-main)", letterSpacing: "-0.03em" }}>
              BorrowBuddy
            </h2>
            <p style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 2 }}>
              Campus Sharing & Peer Support PWA
            </p>
            <div style={{ marginTop: 10, display: "flex", justifyContent: "center", gap: 6, flexWrap: "wrap" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "4px 10px",
                  borderRadius: 999,
                  background: "var(--accent-yellow-light)",
                  color: "var(--accent-yellow-text)",
                  fontSize: 10.5,
                  fontWeight: 800,
                  letterSpacing: "0.05em"
                }}
              >
                <FlaskConical size={11} />
                BETA TESTING
              </span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "4px 10px",
                  borderRadius: 999,
                  background: "var(--accent-green-light)",
                  color: "var(--accent-green-text)",
                  fontSize: 10.5,
                  fontWeight: 800,
                  letterSpacing: "0.05em"
                }}
              >
                {allowPublic ? "GMAIL & ALL EMAILS OPEN" : `@${appConfig.collegeDomain}`}
              </span>
            </div>
          </div>

          {/* Feedback Banner */}
          {message && (
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 9,
                padding: "11px 13px",
                borderRadius: "var(--radius-md)",
                background: isError ? "var(--accent-coral-light)" : "var(--accent-green-light)",
                color: isError ? "var(--accent-coral-text)" : "var(--accent-green-text)",
                fontSize: 12.5,
                fontWeight: 600,
                lineHeight: 1.45,
                marginBottom: 16
              }}
            >
              {isError ? (
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              ) : (
                <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              )}
              <span>{message}</span>
            </div>
          )}

          {/* 1. IDENTIFY SCREEN */}
          {screen === "identify" && (
            <div>
              {/* Instant 1-click Demo Button */}
              {appConfig.demoMode && (
                <div style={{ marginBottom: 18 }}>
                  <button
                    type="button"
                    onClick={handleDemoAccess}
                    disabled={demoLoading}
                    style={{
                      width: "100%",
                      padding: "13px 18px",
                      borderRadius: "var(--radius-md)",
                      background: "linear-gradient(135deg, #172033 0%, #2D235A 100%)",
                      color: "#FFFFFF",
                      fontWeight: 700,
                      fontSize: 14,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      boxShadow: "0 10px 24px -6px rgba(23, 32, 51, 0.35)"
                    }}
                  >
                    <Play size={16} fill="#A7F3D0" color="#A7F3D0" />
                    <span>{demoLoading ? "Launching Demo..." : "Try Instant Demo (No Signup)"}</span>
                  </button>
                  <p style={{ fontSize: 11.5, color: "var(--text-muted)", textAlign: "center", marginTop: 7 }}>
                    Pre-loaded with sample listings, active chat & booking flow.
                  </p>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      margin: "18px 0 14px",
                      color: "var(--text-subtle)",
                      fontSize: 11.5,
                      fontWeight: 700
                    }}
                  >
                    <span style={{ flex: 1, height: 1, background: "var(--border-color)" }} />
                    <span>OR SIGN IN WITH EMAIL</span>
                    <span style={{ flex: 1, height: 1, background: "var(--border-color)" }} />
                  </div>
                </div>
              )}

              <form onSubmit={handleIdentifySubmit}>
                <div className="form-group">
                  <label>Email Address</label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="email"
                      className="form-input"
                      placeholder={allowPublic ? "e.g. you@gmail.com or sm4557@srmist.edu.in" : "e.g. sm4557@srmist.edu.in"}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                      style={{ paddingLeft: 42 }}
                    />
                    <Mail
                      size={18}
                      style={{
                        position: "absolute",
                        left: 14,
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "var(--text-subtle)"
                      }}
                    />
                  </div>
                  <p style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 3 }}>
                    {allowPublic
                      ? "Any Gmail, work, or college email works during beta testing — no SRM ID needed."
                      : `Use your official @${appConfig.collegeDomain} college email.`}
                  </p>
                </div>

                <button
                  type="submit"
                  className="bb-btn-primary"
                  style={{ width: "100%", marginTop: 4 }}
                  disabled={loading}
                >
                  {loading ? "Checking email..." : (
                    <>
                      <span>Continue with Email</span>
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </form>

              <div
                style={{
                  marginTop: 18,
                  padding: "11px 13px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-canvas)",
                  border: "1px solid var(--border-color)",
                  fontSize: 11.5,
                  color: "var(--text-muted)",
                  lineHeight: 1.5
                }}
              >
                <strong style={{ color: "var(--ink)" }}>Testing Phase Note:</strong> New listings publish instantly without waiting for approval so you can test the entire marketplace, chat, and handover flow end-to-end.
              </div>
            </div>
          )}

          {/* 2. LOGIN SCREEN */}
          {screen === "login" && (
            <div>
              <div style={{ marginBottom: 18 }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "var(--primary-light)", color: "var(--primary)", padding: "4px 10px", borderRadius: 999, fontSize: 11.5, fontWeight: 700, marginBottom: 8 }}>
                  <CheckCircle2 size={13} />
                  <span>Account Found</span>
                </div>
                <h3 style={{ fontSize: 21, fontWeight: 700, color: "var(--text-main)" }}>
                  Welcome back, {fullName}!
                </h3>
                <p style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 3 }}>
                  Enter your password for <strong>{resolvedEmail}</strong>
                </p>
              </div>

              <form onSubmit={handleLoginSubmit}>
                <div className="form-group">
                  <label>Password</label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="password"
                      className="form-input"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoFocus
                      style={{ paddingLeft: 42 }}
                    />
                    <Lock
                      size={18}
                      style={{
                        position: "absolute",
                        left: 14,
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "var(--text-subtle)"
                      }}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="bb-btn-primary"
                  style={{ width: "100%", marginTop: 6 }}
                  disabled={loading}
                >
                  {loading ? "Signing in..." : (
                    <>
                      <span>Log In to BorrowBuddy</span>
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </form>

              <div style={{ marginTop: 18, textAlign: "center" }}>
                <button
                  type="button"
                  onClick={resetToIdentify}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--text-muted)", fontSize: 12.5, fontWeight: 600 }}
                >
                  <ArrowLeft size={14} />
                  <span>Use a different email</span>
                </button>
              </div>
            </div>
          )}

          {/* 3. SIGNUP SCREEN */}
          {screen === "signup" && (
            <div>
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "var(--accent-green-light)", color: "var(--accent-green-text)", padding: "4px 10px", borderRadius: 999, fontSize: 11.5, fontWeight: 700, marginBottom: 8 }}>
                  <Sparkles size={13} />
                  <span>Create Account</span>
                </div>
                <h3 style={{ fontSize: 21, fontWeight: 700, color: "var(--text-main)" }}>
                  Join BorrowBuddy Beta
                </h3>
                <p style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 3 }}>
                  Signing up with <strong>{resolvedEmail}</strong>
                </p>
              </div>

              <form onSubmit={handleSignupSubmit}>
                <div className="form-group">
                  <label>Full Name</label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Priya Sharma"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      autoFocus
                      maxLength={100}
                      style={{ paddingLeft: 42 }}
                    />
                    <UserIcon
                      size={18}
                      style={{
                        position: "absolute",
                        left: 14,
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "var(--text-subtle)"
                      }}
                    />
                  </div>
                </div>

                {!useOtpVerification && allowPublic && (
                  <div className="form-group">
                    <label>Create Password (8+ characters)</label>
                    <div style={{ position: "relative" }}>
                      <input
                        type="password"
                        className="form-input"
                        placeholder="Choose a secure password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        minLength={8}
                        maxLength={72}
                        required
                        style={{ paddingLeft: 42 }}
                      />
                      <Lock
                        size={18}
                        style={{
                          position: "absolute",
                          left: 14,
                          top: "50%",
                          transform: "translateY(-50%)",
                          color: "var(--text-subtle)"
                        }}
                      />
                    </div>
                  </div>
                )}

                {allowPublic && (
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 12,
                      color: "var(--text-muted)",
                      marginBottom: 14,
                      cursor: "pointer"
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={useOtpVerification}
                      onChange={(e) => setUseOtpVerification(e.target.checked)}
                    />
                    <span>Verify my email with a 6-digit SMTP OTP code instead</span>
                  </label>
                )}

                <button
                  type="submit"
                  className="bb-btn-primary"
                  style={{ width: "100%", marginTop: 4 }}
                  disabled={loading}
                >
                  {loading
                    ? useOtpVerification || !allowPublic
                      ? "Sending OTP..."
                      : "Creating account..."
                    : useOtpVerification || !allowPublic
                    ? "Send Verification OTP →"
                    : "Create Account & Enter →"}
                </button>
              </form>

              <div style={{ marginTop: 18, textAlign: "center" }}>
                <button
                  type="button"
                  onClick={resetToIdentify}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--text-muted)", fontSize: 12.5, fontWeight: 600 }}
                >
                  <ArrowLeft size={14} />
                  <span>Change email</span>
                </button>
              </div>
            </div>
          )}

          {/* 4. OTP SCREEN */}
          {screen === "otp" && (
            <div>
              <div style={{ marginBottom: 18 }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "var(--primary-light)", color: "var(--primary)", padding: "4px 10px", borderRadius: 999, fontSize: 11.5, fontWeight: 700, marginBottom: 8 }}>
                  <Mail size={13} />
                  <span>Check Your Inbox</span>
                </div>
                <h3 style={{ fontSize: 21, fontWeight: 700, color: "var(--text-main)" }}>
                  Enter Verification Code
                </h3>
                <p style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 3 }}>
                  We sent a 6-digit code to <strong>{resolvedEmail}</strong>.
                </p>
              </div>

              <form onSubmit={handleOtpSubmit}>
                <div className="form-group">
                  <label>6-Digit OTP Code</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="• • • • • •"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoFocus
                    style={{
                      fontSize: 22,
                      letterSpacing: "0.25em",
                      textAlign: "center",
                      fontFamily: "var(--font-display)",
                      fontWeight: 700
                    }}
                  />
                  <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4, textAlign: "center" }}>
                    Code expires in 5 minutes.
                  </p>
                </div>

                <button
                  type="submit"
                  className="bb-btn-primary"
                  style={{ width: "100%", marginTop: 6 }}
                  disabled={loading}
                >
                  {loading ? "Verifying..." : "Verify Code & Continue →"}
                </button>
              </form>

              <div style={{ marginTop: 18, textAlign: "center" }}>
                <button
                  type="button"
                  onClick={resetToIdentify}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--text-muted)", fontSize: 12.5, fontWeight: 600 }}
                >
                  <ArrowLeft size={14} />
                  <span>Start Over</span>
                </button>
              </div>
            </div>
          )}

          {/* 5. PASSWORD SCREEN (after OTP) */}
          {screen === "password" && (
            <div>
              <div style={{ marginBottom: 18 }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "var(--accent-green-light)", color: "var(--accent-green-text)", padding: "4px 10px", borderRadius: 999, fontSize: 11.5, fontWeight: 700, marginBottom: 8 }}>
                  <KeyRound size={13} />
                  <span>Final Step</span>
                </div>
                <h3 style={{ fontSize: 21, fontWeight: 700, color: "var(--text-main)" }}>
                  Create Password
                </h3>
                <p style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 3 }}>
                  Set a secure password for your BorrowBuddy account.
                </p>
              </div>

              <form onSubmit={handlePasswordSubmit}>
                <div className="form-group">
                  <label>New Password (8+ characters)</label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="password"
                      className="form-input"
                      placeholder="Enter new password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      minLength={8}
                      maxLength={72}
                      required
                      autoFocus
                      style={{ paddingLeft: 42 }}
                    />
                    <Lock
                      size={18}
                      style={{
                        position: "absolute",
                        left: 14,
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "var(--text-subtle)"
                      }}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Confirm Password</label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="password"
                      className="form-input"
                      placeholder="Re-type password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      minLength={8}
                      maxLength={72}
                      required
                      style={{ paddingLeft: 42 }}
                    />
                    <Lock
                      size={18}
                      style={{
                        position: "absolute",
                        left: 14,
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "var(--text-subtle)"
                      }}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="bb-btn-primary"
                  style={{ width: "100%", marginTop: 6 }}
                  disabled={loading}
                >
                  {loading ? "Creating account..." : "Complete & Enter BorrowBuddy →"}
                </button>
              </form>

              <div style={{ marginTop: 18, textAlign: "center" }}>
                <button
                  type="button"
                  onClick={resetToIdentify}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--text-muted)", fontSize: 12.5, fontWeight: 600 }}
                >
                  <ArrowLeft size={14} />
                  <span>Start Over</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
