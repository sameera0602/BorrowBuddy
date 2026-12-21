import React, { useState } from "react";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { ImageUpload } from "../components/ImageUpload";
import { PlusCircle, CheckCircle2, AlertCircle } from "lucide-react";

export function SharePage() {
  const { appConfig, setCurrentTab } = useAuth();
  const autoApprove = appConfig.autoApproveListings;

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Books and Notes");
  const [description, setDescription] = useState("");
  const [itemCondition, setItemCondition] = useState("good");
  const [rentalPricePerDay, setRentalPricePerDay] = useState("");
  const [depositAmount, setDepositAmount] = useState("");
  const [pickupLocation, setPickupLocation] = useState("SRMIST Main Campus / Tech Park");
  const [rules, setRules] = useState("");
  const [images, setImages] = useState<File[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const categories = [
    "Books and Notes",
    "Electronics",
    "Lab Equipment",
    "Calculators",
    "Sports Equipment",
    "Clothing and Accessories",
    "Event Supplies",
    "Other"
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (parseFloat(rentalPricePerDay) < 0 || isNaN(parseFloat(rentalPricePerDay))) {
      setError("Please provide a valid rental price per day.");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("title", title);
      formData.append("category", category);
      formData.append("description", description);
      formData.append("itemCondition", itemCondition);
      formData.append("rentalPricePerDay", rentalPricePerDay);
      formData.append("depositAmount", depositAmount || "0");
      formData.append("pickupLocation", pickupLocation);
      formData.append("rules", rules);

      images.forEach((img) => {
        formData.append("images", img);
      });

      await api.createListing(formData);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create listing.");
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div style={{ maxWidth: 580, margin: "40px auto", textAlign: "center" }}>
        <div className="bb-card" style={{ padding: "44px 32px" }}>
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: "50%",
              background: "var(--accent-green-light)",
              color: "var(--accent-green-text)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 18px"
            }}
          >
            <CheckCircle2 size={34} />
          </div>

          <h2 style={{ fontSize: 24, fontWeight: 800 }}>
            {autoApprove ? "It's live!" : "Submitted!"}
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-muted)", marginTop: 8, fontWeight: 600 }}>
            {autoApprove
              ? "Your item is now on the marketplace."
              : "Waiting for quick review."}
          </p>

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 24 }}>
            <button
              onClick={() => {
                setSuccess(false);
                setTitle("");
                setDescription("");
                setRentalPricePerDay("");
                setDepositAmount("");
                setRules("");
                setImages([]);
              }}
              className="bb-btn-secondary"
              style={{ flex: 1, minWidth: 140 }}
            >
              List Another Item
            </button>
            <button
              onClick={() => setCurrentTab(autoApprove ? "borrow" : "lending")}
              className="bb-btn-primary"
              style={{ flex: 1, minWidth: 160 }}
            >
              {autoApprove ? "View on Marketplace" : "Go to My Lending"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 680, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 28, fontWeight: 800 }}>Share an item</h1>
        <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginTop: 2, fontWeight: 600 }}>
          Goes live right away.
        </p>
      </div>

      <div className="bb-card" style={{ padding: "32px 28px" }}>
        {error && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "12px 16px",
              borderRadius: "var(--radius-md)",
              background: "var(--accent-coral-light)",
              color: "var(--accent-coral-text)",
              fontSize: 13.5,
              fontWeight: 500,
              marginBottom: 20
            }}
          >
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Photo Upload Section */}
          <div className="form-group" style={{ marginBottom: 20 }}>
            <label style={{ fontSize: 14 }}>Photos (optional)</label>
            <ImageUpload files={images} onChange={setImages} maxFiles={5} />
          </div>

          {/* Title */}
          <div className="form-group">
            <label>Item Name / Title</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Casio fx-991EX Scientific Calculator"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={150}
              required
            />
          </div>

          {/* Category & Condition */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div className="form-group">
              <label>Category</label>
              <select
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Condition</label>
              <select
                className="form-select"
                value={itemCondition}
                onChange={(e) => setItemCondition(e.target.value)}
                required
              >
                <option value="brand_new">Brand New (Unused)</option>
                <option value="like_new">Like New (Mint)</option>
                <option value="good">Good (Fully Functional)</option>
                <option value="fair">Fair (Usable with signs of wear)</option>
              </select>
            </div>
          </div>

          {/* Pricing: Rental Charge & Deposit */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div className="form-group">
              <label>Rental Charge per Day (₹ INR)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-input"
                placeholder="e.g. 50"
                value={rentalPricePerDay}
                onChange={(e) => setRentalPricePerDay(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Security Deposit (₹ INR, Refundable)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-input"
                placeholder="e.g. 200 (optional)"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
              />
            </div>
          </div>

          {/* Pickup Location */}
          <div className="form-group">
            <label>Pickup & Return Location on Campus</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. SRM Central Library, Tech Park 2nd Floor, or Boys Hostel Block 2"
              value={pickupLocation}
              onChange={(e) => setPickupLocation(e.target.value)}
              required
            />
          </div>

          {/* Description */}
          <div className="form-group">
            <label>Item Description</label>
            <textarea
              className="form-textarea"
              rows={4}
              placeholder="Provide details about the item's specifications, included accessories (cables, covers), and condition notes..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          {/* Rental Rules */}
          <div className="form-group">
            <label>Rental Rules / Care Instructions (Optional)</label>
            <textarea
              className="form-textarea"
              rows={2}
              placeholder="e.g. Return in clean condition; avoid water exposure; return by 6 PM on the end date."
              value={rules}
              onChange={(e) => setRules(e.target.value)}
            />
          </div>

          {/* Submit */}
          <div style={{ marginTop: 28 }}>
            <button
              type="submit"
              className="bb-btn-coral"
              style={{ width: "100%", padding: 14, fontSize: 15 }}
              disabled={loading}
            >
              <PlusCircle size={18} />
              <span>
                {loading
                  ? "Publishing..."
                  : autoApprove
                  ? "Publish now"
                  : "Submit for review"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
