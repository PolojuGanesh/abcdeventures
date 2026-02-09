import React, { useEffect, useState } from "react";

export default function Cart({ onNavigate }) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const raw = localStorage.getItem("local_cart");
    if (raw) setItems(JSON.parse(raw));
  }, []);

  function placeOrder() {
    // dummy checkout: clear cart and mark done
    localStorage.removeItem("local_cart");
    localStorage.removeItem("cart_id");
    onNavigate("done");
  }

  return (
    <div style={{ padding: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <h2>Your Cart</h2>
        <div>
          <button onClick={() => onNavigate("items")}>Back to Items</button>
        </div>
      </div>

      {items.length === 0 ? (
        <p>Cart is empty.</p>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {items.map((it, idx) => (
            <div
              key={idx}
              style={{ padding: 8, border: "1px solid #ddd", borderRadius: 6 }}
            >
              <div style={{ fontWeight: 600 }}>{it.name}</div>
              <div style={{ fontSize: 12, color: "#666" }}>id: {it.id}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: 16 }}>
        <button onClick={placeOrder} disabled={items.length === 0}>
          Checkout & Place Order
        </button>
      </div>
    </div>
  );
}
