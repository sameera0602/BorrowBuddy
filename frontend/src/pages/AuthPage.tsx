import React, { useState, useEffect } from "react";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Lock,
  User as UserIcon,
  Mail,
  KeyRound,
  Play,
  RotateCw
} from "lucide-react";

type Screen =
  | "identify"
  | "login"
  | "signup"
  | "otp"
  | "password"
  | "reset-otp"
  | "reset-password";

export function AuthPage() {
  const { setUser, setCurrentTab, appConfig, demoLogin } = useAuth();

  const [screen, setScreen] = useState<Screen>("identify");
  const [identifier, setIdentifier] = useState("");
  const [resolvedEmail, setResolvedEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [signupToken, setSignupToken] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const allowPublic = appConfig.allowPublicEmails;
  const requireOtp = Boolean(appConfig.requireEmailOtp);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  function resetToIdentify() {
    setMessage("");
    setIsError(false);
    setPassword("");
    setConfirmPassword("");
    setOtp("");
    setSignupToken("");
    setResetToken("");
    setResendCooldown(0);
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
      setMessage(err instanceof Error ? err.message : "Could not open demo.");
    } finally {
      setDemoLoading(false);
    }
  }

  // 1. IDENTIFY EMAIL -> Routes to Login (existing) or Signup+OTP (new)
  async function handleIdentifySubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setIsError(false);
    setLoading(true);

    const norm = identifier.trim().toLowerCase().replace(/\s+/g, "");
    const emailRegex = allowPublic
      ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      : new RegExp(`^[^\\s@]+@${appConfig.collegeDomain.replace(/\./g, "\\.")}$`);

    if (!norm || !emailRegex.test(norm)) {
      setIsError(true);
      setMessage(allowPublic ? "Enter a valid email." : `Use your @${appConfig.collegeDomain} email.`);
      setLoading(false);
      return;
    }

    try {
      const checkRes = await api.checkUser(norm);
      setResolvedEmail(checkRes.email);
      setPassword("");
      setConfirmPassword("");
      setOtp("");

      if (checkRes.exists) {
        setFullName(checkRes.fullName || "Member");
        setScreen("login");
      } else {
        setFullName("");
        setScreen("signup");
      }
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Try again.");
    } finally {
      setLoading(false);
    }
  }

  // 2. NEW USER: Signup (OTP when REQUIRE_EMAIL_OTP=true, direct email+password otherwise)
  async function handleSignupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setIsError(false);
    setLoading(true);

    try {
      const cleanName = fullName.trim();
      if (cleanName.length < 2) throw new Error("Enter your name.");

      if (requireOtp) {
        await api.register(cleanName, resolvedEmail);
        setOtp("");
        setResendCooldown(60);
        setScreen("otp");
        setMessage(`OTP sent to ${resolvedEmail}. Check inbox or spam.`);
      } else {
        if (password.length < 8 || password.length > 72) throw new Error("Password: 8+ characters.");
        if (password !== confirmPassword) throw new Error("Passwords don't match.");
        const res = await api.registerDirect(cleanName, resolvedEmail, password);
        if (res.success && res.user) {
          setUser(res.user);
          setCurrentTab("home");
        }
      }
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Could not sign up.");
    } finally {
      setLoading(false);
    }
  }

  // Resend signup OTP
  async function handleResendSignupOtp() {
    if (resendCooldown > 0 || loading) return;
    setMessage("");
    setIsError(false);
    setLoading(true);

    try {
      await api.register(fullName.trim(), resolvedEmail);
      setResendCooldown(60);
      setMessage("New OTP sent. Check inbox or spam.");
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Could not resend OTP.");
    } finally {
      setLoading(false);
    }
  }

  // 3. VERIFY SIGNUP OTP
  async function handleOtpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setIsError(false);
    setLoading(true);

    try {
      const result = await api.verifyOtp(resolvedEmail, otp.trim());
      setSignupToken(result.signupToken);
      setPassword("");
      setConfirmPassword("");
      setScreen("password");
      setMessage("Email verified. Set your password.");
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Invalid code.");
    } finally {
      setLoading(false);
    }
  }

  // 4. SET PASSWORD AFTER SIGNUP OTP -> Auto login
  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setIsError(false);
    setLoading(true);

    try {
      if (password.length < 8 || password.length > 72) throw new Error("Password: 8+ characters.");
      if (password !== confirmPassword) throw new Error("Passwords don't match.");

      await api.setPassword(signupToken, password);
      const loginRes = await api.login(resolvedEmail, password);
      if (loginRes.success && loginRes.user) {
        setUser(loginRes.user);
        setCurrentTab("home");
      } else {
        setScreen("login");
        setMessage("Account created. Please log in.");
      }
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Could not save password.");
    } finally {
      setLoading(false);
    }
  }

  // 5. EXISTING USER: PASSWORD LOGIN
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
      setMessage(err instanceof Error ? err.message : "Wrong email or password.");
    } finally {
      setLoading(false);
    }
  }

  // 6. FORGOT PASSWORD -> OTP when enabled, direct reset screen in beta mode
  async function handleStartForgotPassword() {
    if (loading) return;
    setMessage("");
    setIsError(false);

    if (!requireOtp) {
      setPassword("");
      setConfirmPassword("");
      setScreen("reset-password");
      return;
    }

    setLoading(true);
    try {
      await api.forgotPassword(resolvedEmail);
      setOtp("");
      setResendCooldown(60);
      setScreen("reset-otp");
      setMessage(`Reset code sent to ${resolvedEmail}. Check inbox or spam.`);
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Could not send reset code.");
    } finally {
      setLoading(false);
    }
  }

  // 7. VERIFY RESET OTP
  async function handleResetOtpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setIsError(false);
    setLoading(true);

    try {
      const res = await api.verifyResetOtp(resolvedEmail, otp.trim());
      setResetToken(res.resetToken);
      setPassword("");
      setConfirmPassword("");
      setScreen("reset-password");
      setMessage("Verified. Create a new password.");
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Invalid code.");
    } finally {
      setLoading(false);
    }
  }

  // 8. UPDATE PASSWORD -> OTP reset when enabled, direct beta reset otherwise
  async function handleResetPasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setIsError(false);
    setLoading(true);

    try {
      if (password.length < 8 || password.length > 72) throw new Error("Password: 8+ characters.");
      if (password !== confirmPassword) throw new Error("Passwords don't match.");

      const res = requireOtp
        ? await api.resetPassword(resetToken, password)
        : await api.resetPasswordDirect(resolvedEmail, password);
      if (res.success && res.user) {
        setUser(res.user);
        setCurrentTab(res.user.role === "admin" ? "admin" : "home");
      } else {
        setPassword("");
        setScreen("login");
        setMessage("Password updated. Please log in.");
      }
    } catch (err) {
      setIsError(true);
      setMessage(err instanceof Error ? err.message : "Could not reset password.");
    } finally {
      setLoading(false);
    }
  }

  const headingByScreen: Record<Screen, string> = {
    identify: "Let's go",
    login: "Welcome back",
    signup: requireOtp ? "Verify email" : "Create account",
    otp: "Enter OTP",
    password: "Create password",
    "reset-otp": "Reset code",
    "reset-password": "New password"
  };

  const subtitleByScreen: Record<Screen, string> = {
    identify: allowPublic ? "Gmail or college email works." : `Use @${appConfig.collegeDomain}`,
    login: resolvedEmail,
    signup: requireOtp ? `We'll email a code to ${resolvedEmail}` : resolvedEmail,
    otp: resolvedEmail,
    password: resolvedEmail,
    "reset-otp": resolvedEmail,
    "reset-password": resolvedEmail
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px 16px"
      }}
    >
      <style>{`
        .wallet-auth-grid {
          width: 100%;
          max-width: 920px;
          display: grid;
          grid-template-columns: 1fr;
          gap: 22px;
          align-items: stretch;
        }
        @media (min-width: 820px) {
          .wallet-auth-grid {
            grid-template-columns: 1.05fr 0.95fr;
            gap: 28px;
          }
        }
        .wallet-poster {
          display: none;
        }
        @media (min-width: 820px) {
          .wallet-poster {
            display: flex;
            flex-direction: column;
            justify-content: space-between;
          }
        }
      `}</style>

      <div className="wallet-auth-grid">
        {/* LEFT: Sunny Yellow Editorial Poster Card */}
        <div
          className="wallet-poster"
          style={{
            background: "var(--accent-yellow)",
            border: "2.5px solid #141414",
            borderRadius: "30px",
            boxShadow: "6px 6px 0 #141414",
            padding: "28px",
            position: "relative",
            overflow: "hidden"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                background: "#FFFFFF",
                border: "2px solid #141414",
                borderRadius: 999,
                padding: "4px 12px",
                fontSize: 11,
                fontWeight: 800,
                boxShadow: "2px 2px 0 #141414"
              }}
            >
              BETA
            </span>
            <span
              style={{
                background: "var(--accent-green)",
                color: "#FFFFFF",
                border: "2px solid #141414",
                borderRadius: 999,
                padding: "4px 12px",
                fontSize: 11,
                fontWeight: 800,
                boxShadow: "2px 2px 0 #141414"
              }}
            >
              PWA READY
            </span>
          </div>

          <div style={{ margin: "12px auto", width: "100%", maxWidth: 340 }}>
            <svg viewBox="0 0 360 220" style={{ width: "100%", height: "auto", display: "block" }} aria-hidden="true">
              <path d="M58 28 L61 40 L73 43 L61 46 L58 58 L55 46 L43 43 L55 40 Z" fill="none" stroke="#141414" strokeWidth="2.5" strokeLinejoin="round"/>
              <path d="M298 20 L300 29 L309 31 L300 33 L298 42 L296 33 L287 31 L296 29 Z" fill="#FFFFFF" stroke="#141414" strokeWidth="2" strokeLinejoin="round"/>
              <circle cx="315" cy="175" r="7" fill="#EA6F55" stroke="#141414" strokeWidth="2.5"/>
              <circle cx="48" cy="172" r="9" fill="#82B34B" stroke="#141414" strokeWidth="2.5"/>

              <g transform="rotate(-10 180 110)">
                <rect x="76" y="48" width="208" height="124" rx="20" fill="#141414" transform="translate(5, 6)"/>
                <rect x="76" y="48" width="208" height="124" rx="20" fill="#7B88D8" stroke="#141414" strokeWidth="3.5"/>
                <rect x="96" y="70" width="46" height="32" rx="8" fill="#F6B83C" stroke="#141414" strokeWidth="2.5"/>
                <circle cx="242" cy="84" r="13" fill="#EA6F55" stroke="#141414" strokeWidth="2.5"/>
                <circle cx="258" cy="84" r="13" fill="#82B34B" stroke="#141414" strokeWidth="2.5" opacity="0.92"/>
                <text x="98" y="138" fontFamily="system-ui, sans-serif" fontSize="21" fontWeight="800" fill="#FFFFFF">BorrowPass</text>
                <text x="98" y="156" fontFamily="system-ui, sans-serif" fontSize="11.5" fontWeight="700" fill="#E8EBFA">CAMPUS SHARING</text>
              </g>

              <g>
                <rect x="-12" y="122" width="76" height="36" rx="14" fill="#EA6F55" stroke="#141414" strokeWidth="3"/>
                <path d="M56 126 C78 122, 92 128, 92 138 C92 148, 78 154, 56 152 Z" fill="#FBD3C1" stroke="#141414" strokeWidth="3"/>
              </g>

              <g>
                <rect x="296" y="76" width="76" height="36" rx="14" fill="#FFFFFF" stroke="#141414" strokeWidth="3"/>
                <path d="M304 80 C282 76, 268 82, 268 92 C268 102, 282 108, 304 106 Z" fill="#FBD3C1" stroke="#141414" strokeWidth="3"/>
              </g>
            </svg>
          </div>

          <div style={{ textAlign: "center" }}>
            <h1
              style={{
                fontSize: 44,
                fontWeight: 800,
                lineHeight: 1.0,
                color: "var(--primary)",
                WebkitTextStroke: "2px #141414",
                textShadow: "3px 3px 0 #141414",
                letterSpacing: "-0.03em"
              }}
            >
              BorrowBuddy
            </h1>
            <p style={{ fontSize: 15, fontWeight: 700, color: "#141414", marginTop: 10 }}>
              Borrow, lend &amp; study on campus.
            </p>
          </div>
        </div>

        {/* RIGHT: Clean Outlined Sign-In Card */}
        <div
          className="bb-card-flat"
          style={{
            padding: "32px 26px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center"
          }}
        >
          <div style={{ textAlign: "center", marginBottom: 22 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                background: "var(--accent-yellow)",
                border: "2.5px solid #141414",
                boxShadow: "3px 3px 0 #141414",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: 20,
                margin: "0 auto 12px",
                fontFamily: "var(--font-display)"
              }}
            >
              BB
            </div>
            <h2 style={{ fontSize: 26, fontWeight: 800, color: "#141414" }}>
              {headingByScreen[screen]}
            </h2>
            <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginTop: 4, fontWeight: 500 }}>
              {subtitleByScreen[screen]}
            </p>
          </div>

          {/* Feedback Banner */}
          {message && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 12px",
                borderRadius: "var(--radius-md)",
                border: "2px solid #141414",
                background: isError ? "var(--accent-coral-light)" : "var(--accent-green-light)",
                color: "#141414",
                fontSize: 12.5,
                fontWeight: 700,
                marginBottom: 16
              }}
            >
              {isError ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
              <span>{message}</span>
            </div>
          )}

          {/* 1. IDENTIFY */}
          {screen === "identify" && (
            <div>
              {appConfig.demoMode && (
                <div style={{ marginBottom: 16 }}>
                  <button
                    type="button"
                    onClick={handleDemoAccess}
                    disabled={demoLoading}
                    className="bb-btn-yellow"
                    style={{ width: "100%", padding: "13px 20px", fontSize: 15 }}
                  >
                    <Play size={16} fill="#141414" />
                    <span>{demoLoading ? "Opening..." : "Try Demo"}</span>
                  </button>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      margin: "16px 0",
                      fontSize: 12,
                      fontWeight: 700,
                      color: "var(--text-subtle)"
                    }}
                  >
                    <span style={{ flex: 1, height: 1.5, background: "rgba(20,20,20,0.16)" }} />
                    <span>or</span>
                    <span style={{ flex: 1, height: 1.5, background: "rgba(20,20,20,0.16)" }} />
                  </div>
                </div>
              )}

              <form onSubmit={handleIdentifySubmit}>
                <div className="form-group">
                  <label>Email</label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="email"
                      className="form-input"
                      placeholder={allowPublic ? "you@gmail.com" : "sm4557@srmist.edu.in"}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                      style={{ paddingLeft: 42 }}
                    />
                    <Mail
                      size={18}
                      style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: "#141414" }}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="bb-btn-primary"
                  style={{ width: "100%", padding: "13px 20px", fontSize: 15 }}
                  disabled={loading}
                >
                  <span>{loading ? "Checking..." : "Continue"}</span>
                  <ArrowRight size={17} />
                </button>
              </form>

              <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 18, flexWrap: "wrap" }}>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "3px 10px",
                    borderRadius: 999,
                    background: "var(--accent-yellow-light)",
                    border: "1.5px solid #141414"
                  }}
                >
                  Beta Testing
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "3px 10px",
                    borderRadius: 999,
                    background: "var(--accent-green-light)",
                    border: "1.5px solid #141414"
                  }}
                >
                  {requireOtp ? "OTP Verified" : "Open Beta"}
                </span>
              </div>
            </div>
          )}

          {/* 2. LOGIN (Existing user) */}
          {screen === "login" && (
            <form onSubmit={handleLoginSubmit}>
              <div className="form-group">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <label>Password</label>
                  <button
                    type="button"
                    onClick={handleStartForgotPassword}
                    disabled={loading}
                    style={{
                      fontSize: 12,
                      fontWeight: 800,
                      color: "var(--primary)",
                      textDecoration: "underline"
                    }}
                  >
                    Forgot password?
                  </button>
                </div>
                <div style={{ position: "relative" }}>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="Your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoFocus
                    style={{ paddingLeft: 42 }}
                  />
                  <Lock
                    size={18}
                    style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: "#141414" }}
                  />
                </div>
              </div>

              <button type="submit" className="bb-btn-primary" style={{ width: "100%" }} disabled={loading}>
                <span>{loading ? "Signing in..." : "Log In"}</span>
                <ArrowRight size={17} />
              </button>

              <div style={{ marginTop: 16, textAlign: "center" }}>
                <button
                  type="button"
                  onClick={resetToIdentify}
                  style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: 700 }}
                >
                  <ArrowLeft size={14} />
                  <span>Use another email</span>
                </button>
              </div>
            </form>
          )}

          {/* 3. SIGNUP (New user -> OTP when enabled, direct password otherwise) */}
          {screen === "signup" && (
            <form onSubmit={handleSignupSubmit}>
              <div className="form-group">
                <label>Full Name</label>
                <div style={{ position: "relative" }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Your name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    autoFocus
                    maxLength={100}
                    style={{ paddingLeft: 42 }}
                  />
                  <UserIcon
                    size={18}
                    style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: "#141414" }}
                  />
                </div>
              </div>

              {!requireOtp && (
                <>
                  <div className="form-group">
                    <label>Password</label>
                    <div style={{ position: "relative" }}>
                      <input
                        type="password"
                        className="form-input"
                        placeholder="8+ characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        minLength={8}
                        maxLength={72}
                        required
                        style={{ paddingLeft: 42 }}
                      />
                      <Lock
                        size={18}
                        style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: "#141414" }}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Confirm Password</label>
                    <input
                      type="password"
                      className="form-input"
                      placeholder="Repeat password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      minLength={8}
                      maxLength={72}
                      required
                    />
                  </div>
                </>
              )}

              <button type="submit" className="bb-btn-primary" style={{ width: "100%" }} disabled={loading}>
                <span>
                  {loading
                    ? requireOtp
                      ? "Sending OTP..."
                      : "Creating..."
                    : requireOtp
                    ? "Send OTP"
                    : "Create Account"}
                </span>
                <ArrowRight size={17} />
              </button>

              <div style={{ marginTop: 16, textAlign: "center" }}>
                <button
                  type="button"
                  onClick={resetToIdentify}
                  style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: 700 }}
                >
                  <ArrowLeft size={14} />
                  <span>Back</span>
                </button>
              </div>
            </form>
          )}

          {/* 4. SIGNUP OTP VERIFICATION */}
          {screen === "otp" && (
            <form onSubmit={handleOtpSubmit}>
              <div className="form-group">
                <label>6-Digit OTP</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="000000"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  inputMode="numeric"
                  maxLength={6}
                  required
                  autoFocus
                  style={{
                    fontSize: 24,
                    letterSpacing: "0.28em",
                    textAlign: "center",
                    fontFamily: "var(--font-display)",
                    fontWeight: 800
                  }}
                />
              </div>

              <button type="submit" className="bb-btn-primary" style={{ width: "100%" }} disabled={loading}>
                {loading ? "Verifying..." : "Verify OTP"}
              </button>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
                <button
                  type="button"
                  onClick={resetToIdentify}
                  style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: 700 }}
                >
                  <ArrowLeft size={14} />
                  <span>Start over</span>
                </button>

                <button
                  type="button"
                  onClick={handleResendSignupOtp}
                  disabled={resendCooldown > 0 || loading}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    fontSize: 12.5,
                    fontWeight: 800,
                    color: resendCooldown > 0 ? "var(--text-subtle)" : "var(--primary)"
                  }}
                >
                  <RotateCw size={13} />
                  <span>{resendCooldown > 0 ? `Resend (${resendCooldown}s)` : "Resend OTP"}</span>
                </button>
              </div>
            </form>
          )}

          {/* 5. SET PASSWORD AFTER SIGNUP OTP */}
          {screen === "password" && (
            <form onSubmit={handlePasswordSubmit}>
              <div className="form-group">
                <label>Password</label>
                <div style={{ position: "relative" }}>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="8+ characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={8}
                    maxLength={72}
                    required
                    autoFocus
                    style={{ paddingLeft: 42 }}
                  />
                  <KeyRound
                    size={18}
                    style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: "#141414" }}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Confirm Password</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="Repeat password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  maxLength={72}
                  required
                />
              </div>

              <button type="submit" className="bb-btn-primary" style={{ width: "100%" }} disabled={loading}>
                {loading ? "Saving..." : "Create Account"}
              </button>
            </form>
          )}

          {/* 6. FORGOT PASSWORD OTP VERIFICATION */}
          {screen === "reset-otp" && (
            <form onSubmit={handleResetOtpSubmit}>
              <div className="form-group">
                <label>6-Digit Reset OTP</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="000000"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  inputMode="numeric"
                  maxLength={6}
                  required
                  autoFocus
                  style={{
                    fontSize: 24,
                    letterSpacing: "0.28em",
                    textAlign: "center",
                    fontFamily: "var(--font-display)",
                    fontWeight: 800
                  }}
                />
              </div>

              <button type="submit" className="bb-btn-primary" style={{ width: "100%" }} disabled={loading}>
                {loading ? "Verifying..." : "Verify Code"}
              </button>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
                <button
                  type="button"
                  onClick={() => {
                    setMessage("");
                    setIsError(false);
                    setOtp("");
                    setScreen("login");
                  }}
                  style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: 700 }}
                >
                  <ArrowLeft size={14} />
                  <span>Back to login</span>
                </button>

                <button
                  type="button"
                  onClick={handleStartForgotPassword}
                  disabled={resendCooldown > 0 || loading}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    fontSize: 12.5,
                    fontWeight: 800,
                    color: resendCooldown > 0 ? "var(--text-subtle)" : "var(--primary)"
                  }}
                >
                  <RotateCw size={13} />
                  <span>{resendCooldown > 0 ? `Resend (${resendCooldown}s)` : "Resend OTP"}</span>
                </button>
              </div>
            </form>
          )}

          {/* 7. RESET PASSWORD */}
          {screen === "reset-password" && (
            <form onSubmit={handleResetPasswordSubmit}>
              <div className="form-group">
                <label>New Password</label>
                <div style={{ position: "relative" }}>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="8+ characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={8}
                    maxLength={72}
                    required
                    autoFocus
                    style={{ paddingLeft: 42 }}
                  />
                  <KeyRound
                    size={18}
                    style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: "#141414" }}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Confirm New Password</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="Repeat password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  maxLength={72}
                  required
                />
              </div>

              <button type="submit" className="bb-btn-primary" style={{ width: "100%" }} disabled={loading}>
                {loading ? "Updating..." : "Update Password"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
