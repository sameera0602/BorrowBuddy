import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { ShieldCheck, LogOut, FlaskConical, X } from "lucide-react";

export function Navbar() {
  const { user, currentTab, setCurrentTab, logout, appConfig } = useAuth();
  const [bannerDismissed, setBannerDismissed] = useState(false);

  if (!user) return null;

  const isBeta = appConfig.appStage === "beta" || appConfig.allowPublicEmails || appConfig.autoApproveListings;

  return (
    <header
      style={{
        background: "var(--bg-surface)",
        borderBottom: "1px solid var(--border-color)",
        position: "sticky",
        top: 0,
        zIndex: 100,
        boxShadow: "var(--shadow-sm)"
      }}
    >
      {/* Subtle Beta / Testing Phase Strip */}
      {isBeta && !bannerDismissed && user.role !== "admin" && (
        <div
          style={{
            background: "linear-gradient(90deg, #172033 0%, #2B2158 55%, #172033 100%)",
            color: "#F8FAFC",
            padding: "6px 14px",
            fontSize: 12,
            fontWeight: 500,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            position: "relative"
          }}
        >
          <FlaskConical size={13} color="#FCD34D" style={{ flexShrink: 0 }} />
          <span style={{ textAlign: "center", lineHeight: 1.35 }}>
            <strong style={{ color: "#FCD34D" }}>Beta Testing Phase:</strong> Open email access &amp; instant listing publish are enabled for evaluation with sample campus data.
          </span>
          <button
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss beta notice"
            style={{
              position: "absolute",
              right: 10,
              color: "#CBD5E1",
              padding: 4,
              display: "flex",
              alignItems: "center"
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Admin quick bar strictly for authenticated admin only */}
      {user.role === "admin" && (
        <div className="admin-banner">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldCheck size={16} color="var(--accent-yellow)" />
            <span>Moderator Console</span>
          </div>
          <button
            onClick={() => setCurrentTab("admin")}
            style={{
              background: currentTab === "admin" ? "var(--accent-yellow)" : "rgba(255,255,255,0.15)",
              color: currentTab === "admin" ? "#1F2937" : "#FFFFFF",
              fontWeight: 700,
              fontSize: 12,
              padding: "4px 10px",
              borderRadius: "var(--radius-sm)"
            }}
          >
            Open Admin Portal
          </button>
        </div>
      )}

      <div
        style={{
          maxWidth: 1280,
          margin: "0 auto",
          padding: "12px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10
        }}
      >
        {/* Brand & Beta Badge */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            onClick={() => setCurrentTab("home")}
            style={{ display: "flex", alignItems: "center", gap: 9, textAlign: "left" }}
          >
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: "12px",
                background: "var(--ink)",
                color: "#A7F3D0",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: 17,
                boxShadow: "0 4px 14px rgba(23, 32, 51, 0.18)",
                fontFamily: "var(--font-display)"
              }}
            >
              BB
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 19, fontWeight: 800, color: "var(--ink)", letterSpacing: "-0.025em", fontFamily: "var(--font-display)" }}>
                  BorrowBuddy
                </span>
                {isBeta && (
                  <span
                    style={{
                      fontSize: 9.5,
                      fontWeight: 800,
                      letterSpacing: "0.06em",
                      padding: "2px 6px",
                      borderRadius: 6,
                      background: "var(--accent-yellow-light)",
                      color: "var(--accent-yellow-text)"
                    }}
                  >
                    BETA
                  </span>
                )}
              </div>
              <div style={{ fontSize: 10.5, fontWeight: 600, color: "var(--text-subtle)", marginTop: -2 }}>
                Campus Marketplace • PWA
              </div>
            </div>
          </button>
        </div>

        {/* Desktop Navigation Links */}
        <nav
          style={{
            display: "none",
            alignItems: "center",
            gap: 4
          }}
          className="desktop-nav"
        >
          <style>{`
            @media (min-width: 900px) {
              .desktop-nav { display: flex !important; }
            }
          `}</style>
          {[
            { id: "home", label: "Home" },
            { id: "borrow", label: "Borrow" },
            { id: "share", label: "+ Share", highlight: true },
            { id: "borrowings", label: "My Borrowings" },
            { id: "lending", label: "My Lending" },
            { id: "help", label: "Help a Buddy" },
            { id: "chats", label: "My Chats" },
            { id: "my-help", label: "My Requests" }
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id as any)}
              style={{
                padding: "8px 11px",
                borderRadius: "var(--radius-sm)",
                fontSize: 13,
                fontWeight: 600,
                color:
                  currentTab === item.id
                    ? item.highlight
                      ? "var(--accent-coral)"
                      : "var(--primary)"
                    : item.highlight
                    ? "var(--accent-coral)"
                    : "var(--text-muted)",
                background:
                  currentTab === item.id
                    ? item.highlight
                      ? "var(--accent-coral-light)"
                      : "var(--primary-light)"
                    : "transparent"
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* User profile & Logout */}
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            onClick={() => setCurrentTab("profile")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "5px 11px",
              background: currentTab === "profile" ? "var(--primary-light)" : "var(--bg-canvas)",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--border-color)"
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: "50%",
                background: "var(--primary)",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 12,
                fontWeight: 700
              }}
            >
              {(user.fullName || user.email).charAt(0).toUpperCase()}
            </div>
            <div style={{ textAlign: "left", display: "none" }} className="user-name-text">
              <style>{`@media (min-width: 640px) { .user-name-text { display: block !important; } }`}</style>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-main)", maxWidth: 120, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {user.fullName || "Member"}
              </div>
              {user.isDemo && (
                <div style={{ fontSize: 9.5, fontWeight: 700, color: "var(--primary)", marginTop: -2 }}>
                  Demo Reviewer
                </div>
              )}
            </div>
          </button>

          <button
            onClick={logout}
            style={{
              padding: "8px",
              borderRadius: "var(--radius-md)",
              color: "var(--text-muted)",
              border: "1px solid var(--border-color)",
              background: "var(--bg-surface)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
            title="Log Out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </header>
  );
}
