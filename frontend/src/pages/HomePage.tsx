import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { api, getAssetUrl } from "../services/api";
import type { Listing, HelpRequest } from "../types";
import { BookingModal } from "../components/BookingModal";
import {
  Package,
  Plus,
  HelpCircle,
  MessageSquare,
  BookOpen,
  Cpu,
  FlaskConical,
  Calculator,
  Trophy,
  Shirt,
  PartyPopper,
  Layers,
  MapPin
} from "lucide-react";

export function HomePage() {
  const { user, setCurrentTab } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);
  const [helpRequests, setHelpRequests] = useState<HelpRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);

  useEffect(() => {
    loadHomeData();
  }, []);

  async function loadHomeData() {
    setLoading(true);
    try {
      const [listingsRes, helpRes] = await Promise.all([
        api.getListings(),
        api.getHelpRequests()
      ]);
      if (listingsRes.success) setListings(listingsRes.listings);
      if (helpRes.success) setHelpRequests(helpRes.requests);
    } catch (err) {
      console.warn("Home data error:", err);
    } finally {
      setLoading(false);
    }
  }

  const featuredListings = listings.slice(0, 4);
  const recentHelp = helpRequests.slice(0, 3);
  const firstName = (user?.fullName || "there").split(" ")[0];

  // Dynamic category counts for the MyWallet-style bar chart!
  const chartBars = [
    {
      label: "Tech",
      count: listings.filter((l) => ["Electronics", "Calculators"].includes(l.category)).length,
      color: "var(--accent-green)",
      icon: Cpu
    },
    {
      label: "Lab",
      count: listings.filter((l) => l.category === "Lab Equipment").length,
      color: "var(--accent-coral)",
      icon: FlaskConical
    },
    {
      label: "Notes",
      count: listings.filter((l) => l.category === "Books and Notes").length,
      color: "var(--primary)",
      icon: BookOpen
    },
    {
      label: "Help",
      count: helpRequests.length,
      color: "var(--accent-yellow)",
      icon: HelpCircle
    }
  ];
  const maxBar = Math.max(1, ...chartBars.map((b) => b.count));

  const categories = [
    { name: "Books and Notes", short: "Notes", icon: BookOpen, color: "#7B88D8" },
    { name: "Electronics", short: "Tech", icon: Cpu, color: "#82B34B" },
    { name: "Lab Equipment", short: "Lab", icon: FlaskConical, color: "#EA6F55" },
    { name: "Calculators", short: "Calc", icon: Calculator, color: "#F6B83C" },
    { name: "Sports Equipment", short: "Sports", icon: Trophy, color: "#EA6F55" },
    { name: "Clothing and Accessories", short: "Wear", icon: Shirt, color: "#7B88D8" },
    { name: "Event Supplies", short: "Events", icon: PartyPopper, color: "#F6B83C" },
    { name: "Other", short: "More", icon: Layers, color: "#82B34B" }
  ];

  const quickActions = [
    { label: "Borrow", icon: Package, tab: "borrow" as const },
    { label: "Share", icon: Plus, tab: "share" as const },
    { label: "Help", icon: HelpCircle, tab: "help" as const },
    { label: "Chats", icon: MessageSquare, tab: "chats" as const }
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
      <style>{`
        .home-top-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 18px;
        }
        @media (min-width: 860px) {
          .home-top-grid {
            grid-template-columns: 1.25fr 0.75fr;
            gap: 20px;
          }
        }
      `}</style>

      {/* 1. HERO + SNAPSHOT BAR CHART (MyWallet center + right cards!) */}
      <section className="home-top-grid">
        {/* Periwinkle Blue Hero Card */}
        <div
          style={{
            background: "var(--primary)",
            border: "2.5px solid #141414",
            borderRadius: "28px",
            boxShadow: "5px 5px 0 #141414",
            padding: "28px 26px",
            color: "#FFFFFF",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 24,
            position: "relative",
            overflow: "hidden"
          }}
        >
          {/* Decorative shapes */}
          <div
            style={{
              position: "absolute",
              right: -24,
              top: -24,
              width: 110,
              height: 110,
              borderRadius: "50%",
              background: "var(--accent-yellow)",
              border: "2.5px solid #141414",
              opacity: 0.9
            }}
          />
          <div
            style={{
              position: "absolute",
              right: 70,
              top: 18,
              width: 18,
              height: 18,
              borderRadius: "50%",
              background: "var(--accent-coral)",
              border: "2px solid #141414"
            }}
          />

          <div style={{ position: "relative", zIndex: 1 }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                background: "#FFFFFF",
                color: "#141414",
                border: "2px solid #141414",
                borderRadius: 999,
                padding: "4px 12px",
                fontSize: 11,
                fontWeight: 800,
                boxShadow: "2px 2px 0 #141414"
              }}
            >
              Hey, {firstName} 👋
            </span>

            <h1
              style={{
                fontSize: "clamp(28px, 4vw, 40px)",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.08,
                marginTop: 16,
                letterSpacing: "-0.03em",
                maxWidth: 420
              }}
            >
              Borrow smart.<br />Share on campus.
            </h1>
          </div>

          {/* 4 Signature Yellow Circular Action Buttons */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              flexWrap: "wrap",
              position: "relative",
              zIndex: 1
            }}
          >
            {quickActions.map((a) => {
              const Icon = a.icon;
              return (
                <button
                  key={a.tab}
                  onClick={() => setCurrentTab(a.tab)}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}
                >
                  <div className="bb-circle-btn">
                    <Icon size={23} strokeWidth={2.4} />
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 800, color: "#FFFFFF" }}>{a.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Campus Snapshot Vertical Bar Chart Card */}
        <div
          className="bb-card-flat"
          style={{
            padding: "22px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 14
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h3 style={{ fontSize: 17, fontWeight: 800 }}>Campus Live</h3>
            <span
              style={{
                fontSize: 11,
                fontWeight: 800,
                background: "var(--accent-green-light)",
                border: "1.5px solid #141414",
                borderRadius: 999,
                padding: "3px 10px"
              }}
            >
              {listings.length} items
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 10,
              alignItems: "end",
              height: 146,
              paddingTop: 10
            }}
          >
            {chartBars.map((bar) => {
              const Icon = bar.icon;
              const pct = Math.max(26, Math.round((bar.count / maxBar) * 100));
              return (
                <div
                  key={bar.label}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    height: "100%",
                    gap: 6
                  }}
                >
                  <Icon size={16} strokeWidth={2.3} color="#141414" />
                  <div
                    style={{
                      width: "100%",
                      height: `${pct}%`,
                      minHeight: 36,
                      background: bar.color,
                      border: "2px solid #141414",
                      borderRadius: "12px 12px 8px 8px",
                      display: "flex",
                      alignItems: "flex-end",
                      justifyContent: "center",
                      paddingBottom: 6,
                      color: bar.color === "var(--accent-yellow)" ? "#141414" : "#FFFFFF",
                      fontSize: 14,
                      fontWeight: 800,
                      fontFamily: "var(--font-display)"
                    }}
                  >
                    {bar.count}
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#141414" }}>{bar.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. CATEGORIES STRIP */}
      <section>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <h2 style={{ fontSize: 19, fontWeight: 800 }}>Categories</h2>
          <button
            onClick={() => setCurrentTab("borrow")}
            style={{ fontSize: 13, fontWeight: 800, textDecoration: "underline" }}
          >
            See all
          </button>
        </div>

        <div
          className="hide-scrollbar"
          style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 4 }}
        >
          {categories.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.name}
                onClick={() => setCurrentTab("borrow")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 14px 8px 8px",
                  borderRadius: 999,
                  background: "#FFFFFF",
                  border: "2px solid #141414",
                  boxShadow: "2px 2px 0 #141414",
                  fontWeight: 700,
                  fontSize: 13,
                  whiteSpace: "nowrap",
                  flexShrink: 0
                }}
              >
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: "50%",
                    background: cat.color,
                    border: "1.5px solid #141414",
                    color: "#FFFFFF",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                >
                  <Icon size={15} strokeWidth={2.4} />
                </span>
                <span>{cat.short}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. AVAILABLE ITEMS */}
      <section>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <h2 style={{ fontSize: 19, fontWeight: 800 }}>Available now</h2>
          <button
            onClick={() => setCurrentTab("borrow")}
            style={{ fontSize: 13, fontWeight: 800, textDecoration: "underline" }}
          >
            View all
          </button>
        </div>

        {loading ? (
          <div style={{ padding: "32px 0", textAlign: "center", fontWeight: 700, color: "var(--text-muted)" }}>
            Loading items...
          </div>
        ) : featuredListings.length === 0 ? (
          <div className="bb-card-flat" style={{ padding: "36px 20px", textAlign: "center" }}>
            <h3 style={{ fontSize: 18 }}>Nothing listed yet</h3>
            <button onClick={() => setCurrentTab("share")} className="bb-btn-yellow" style={{ marginTop: 12 }}>
              List first item
            </button>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 16 }}>
            {featuredListings.map((item) => (
              <div key={item.id} className="bb-card" style={{ display: "flex", flexDirection: "column" }}>
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    height: 164,
                    borderBottom: "2px solid #141414",
                    background: "var(--bg-surface-soft)"
                  }}
                >
                  <img
                    src={getAssetUrl(item.primary_image)}
                    alt={item.title}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = "/demo-items/books-notes.svg";
                    }}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  <span
                    style={{
                      position: "absolute",
                      top: 10,
                      left: 10,
                      background: "#FFFFFF",
                      color: "#141414",
                      border: "1.5px solid #141414",
                      fontSize: 10.5,
                      fontWeight: 800,
                      padding: "3px 9px",
                      borderRadius: 999
                    }}
                  >
                    {item.category}
                  </span>
                </div>

                <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between", gap: 12 }}>
                  <div>
                    <h4 style={{ fontSize: 15.5, fontWeight: 800, lineHeight: 1.25 }}>{item.title}</h4>
                    <p style={{ fontSize: 12, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 4, marginTop: 5, fontWeight: 600 }}>
                      <MapPin size={12} />
                      <span>{item.pickup_location}</span>
                    </p>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: 17, fontWeight: 800, fontFamily: "var(--font-display)" }}>
                      ₹{item.rental_price_per_day}
                      <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-muted)" }}>/day</span>
                    </span>
                    <button
                      onClick={() => setSelectedListing(item)}
                      className="bb-btn-coral"
                      style={{ padding: "7px 14px", fontSize: 12.5 }}
                    >
                      Borrow
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. HELP BOARD (compact list like MyWallet transactions!) */}
      <section>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <h2 style={{ fontSize: 19, fontWeight: 800 }}>Help board</h2>
          <button
            onClick={() => setCurrentTab("help")}
            style={{ fontSize: 13, fontWeight: 800, textDecoration: "underline" }}
          >
            All requests
          </button>
        </div>

        {recentHelp.length === 0 ? (
          <div className="bb-card-flat" style={{ padding: "20px", textAlign: "center", fontWeight: 600, color: "var(--text-muted)" }}>
            No open requests right now.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {recentHelp.map((req, idx) => {
              const dotColors = ["var(--accent-yellow)", "var(--accent-green)", "var(--accent-coral)"];
              return (
                <button
                  key={req.id}
                  onClick={() => setCurrentTab("help")}
                  className="bb-card"
                  style={{
                    padding: "14px 16px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    textAlign: "left",
                    width: "100%"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: "50%",
                        background: dotColors[idx % dotColors.length],
                        border: "2px solid #141414",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0
                      }}
                    >
                      <HelpCircle size={18} strokeWidth={2.4} color="#141414" />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 14.5,
                          fontWeight: 800,
                          color: "#141414",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis"
                        }}
                      >
                        {req.title}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
                        {req.category} • {req.requester_name}
                      </div>
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: 13.5,
                      fontWeight: 800,
                      fontFamily: "var(--font-display)",
                      whiteSpace: "nowrap",
                      flexShrink: 0
                    }}
                  >
                    {req.budget && Number(req.budget) > 0 ? `₹${req.budget}` : "Free"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {selectedListing && (
        <BookingModal
          listing={selectedListing}
          onClose={() => setSelectedListing(null)}
          onSuccess={() => {
            setSelectedListing(null);
            setCurrentTab("borrowings");
          }}
        />
      )}
    </div>
  );
}
