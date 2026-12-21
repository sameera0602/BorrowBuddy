import { useAuth } from "../context/AuthContext";
import { ShieldCheck, LogOut } from "lucide-react";

export function Navbar() {
  const { user, currentTab, setCurrentTab, logout, appConfig } = useAuth();

  if (!user) return null;

  const isBeta = appConfig.appStage === "beta" || appConfig.allowPublicEmails || appConfig.autoApproveListings;

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 100
      }}
    >
      {/* Admin bar strictly for authenticated admin only */}
      {user.role === "admin" && (
        <div className="admin-banner">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldCheck size={15} color="#F6B83C" />
            <span>Moderator</span>
          </div>
          <button
            onClick={() => setCurrentTab("admin")}
            style={{
              background: currentTab === "admin" ? "var(--accent-yellow)" : "#FFFFFF",
              color: "#141414",
              fontWeight: 800,
              fontSize: 12,
              padding: "4px 12px",
              borderRadius: 999,
              border: "1.5px solid #141414"
            }}
          >
            Admin Portal
          </button>
        </div>
      )}

      <div
        style={{
          maxWidth: 1180,
          margin: "0 auto",
          padding: "12px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10
        }}
      >
        {/* Brand */}
        <button
          onClick={() => setCurrentTab("home")}
          style={{ display: "flex", alignItems: "center", gap: 9, textAlign: "left" }}
        >
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: "var(--accent-yellow)",
              color: "#141414",
              border: "2px solid #141414",
              boxShadow: "2px 2px 0 #141414",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: 16,
              fontFamily: "var(--font-display)"
            }}
          >
            BB
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <span
              style={{
                fontSize: 20,
                fontWeight: 800,
                color: "#141414",
                letterSpacing: "-0.03em",
                fontFamily: "var(--font-display)"
              }}
            >
              BorrowBuddy
            </span>
            {isBeta && (
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  padding: "2px 7px",
                  borderRadius: 999,
                  background: "#FFFFFF",
                  border: "1.5px solid #141414",
                  color: "#141414",
                  letterSpacing: "0.04em"
                }}
              >
                BETA
              </span>
            )}
          </div>
        </button>

        {/* Desktop Nav Pills */}
        <nav
          style={{
            display: "none",
            alignItems: "center",
            gap: 6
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
            { id: "share", label: "+ Share", accent: true },
            { id: "borrowings", label: "Borrowed" },
            { id: "lending", label: "Lending" },
            { id: "help", label: "Help" },
            { id: "chats", label: "Chats" }
          ].map((item) => {
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentTab(item.id as any)}
                style={{
                  padding: "7px 13px",
                  borderRadius: 999,
                  fontSize: 13,
                  fontWeight: 700,
                  fontFamily: "var(--font-display)",
                  border: active || item.accent ? "1.5px solid #141414" : "1.5px solid transparent",
                  boxShadow: active ? "2px 2px 0 #141414" : "none",
                  background: active
                    ? "var(--primary)"
                    : item.accent
                    ? "var(--accent-yellow)"
                    : "transparent",
                  color: active ? "#FFFFFF" : "#141414"
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* User Profile & Logout */}
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            onClick={() => setCurrentTab("profile")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "4px 11px 4px 5px",
              background: currentTab === "profile" ? "var(--accent-yellow)" : "#FFFFFF",
              borderRadius: 999,
              border: "2px solid #141414",
              boxShadow: "2px 2px 0 #141414"
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: "50%",
                background: "var(--accent-green)",
                color: "#FFFFFF",
                border: "1.5px solid #141414",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 12.5,
                fontWeight: 800
              }}
            >
              {(user.fullName || user.email).charAt(0).toUpperCase()}
            </div>
            <span
              className="user-name-text"
              style={{
                display: "none",
                fontSize: 13,
                fontWeight: 700,
                color: "#141414",
                maxWidth: 100,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis"
              }}
            >
              <style>{`@media (min-width: 640px) { .user-name-text { display: inline !important; } }`}</style>
              {(user.fullName || "Me").split(" ")[0]}
            </span>
          </button>

          <button
            onClick={logout}
            style={{
              width: 38,
              height: 38,
              borderRadius: "50%",
              color: "#141414",
              border: "2px solid #141414",
              background: "#FFFFFF",
              boxShadow: "2px 2px 0 #141414",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
            title="Log out"
          >
            <LogOut size={16} strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </header>
  );
}
