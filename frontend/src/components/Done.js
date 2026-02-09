import React from "react";

export default function Done({ onNavigate }) {
  return (
    <div style={{ padding: 24, textAlign: "center" }}>
      <h2>Done!</h2>
      <p>Your order was placed successfully.</p>
      <div style={{ marginTop: 16 }}>
        <button onClick={() => onNavigate("items")}>Back to Items</button>
      </div>
    </div>
  );
}
