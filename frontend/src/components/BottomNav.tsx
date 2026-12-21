import { useAuth } from "../context/AuthContext";
import { Compass, Package, Plus, HelpCircle, MessageSquare, User } from "lucide-react";

export function BottomNav() {
  const { user, currentTab, setCurrentTab } = useAuth();

  if (!user) return null;

  const items = [
    { id: "home", label: "Home", icon: Compass },
    { id: "borrow", label: "Borrow", icon: Package },
    { id: "share", label: "Share", icon: Plus, center: true },
    { id: "help", label: "Help", icon: HelpCircle },
    { id: "chats", label: "Chats", icon: MessageSquare },
    { id: "profile", label: "Me", icon: User }
  ];

  return (
    <nav
      className="mobile-bottom-nav"
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-around",
        padding: "8px 6px calc(8px + env(safe-area-inset-bottom))",
        zIndex: 100
      }}
    >
      <style>{`
        @media (min-width: 900px) {
          .mobile-bottom-nav { display: none !important; }
        }
      `}</style>

      {items.map((item) => {
        const Icon = item.icon;
        const active = currentTab === item.id;

        if (item.center) {
          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab("share")}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 2,
                flex: 1
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  background: "var(--accent-yellow)",
                  color: "#141414",
                  border: "2px solid #141414",
                  boxShadow: "2px 2px 0 #141414",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: -22
                }}
              >
                <Plus size={22} strokeWidth={2.8} />
              </div>
              <span style={{ fontSize: 10.5, fontWeight: 800, color: "#141414" }}>Share</span>
            </button>
          );
        }

        return (
          <button
            key={item.id}
            onClick={() => setCurrentTab(item.id as any)}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 3,
              flex: 1,
              color: "#141414"
            }}
          >
            <div
              style={{
                width: 34,
                height: 28,
                borderRadius: 999,
                background: active ? "var(--primary)" : "transparent",
                color: active ? "#FFFFFF" : "#141414",
                border: active ? "1.5px solid #141414" : "1.5px solid transparent",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              <Icon size={18} strokeWidth={2.3} />
            </div>
            <span style={{ fontSize: 10.5, fontWeight: active ? 800 : 600 }}>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
