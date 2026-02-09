import React, { useEffect, useState } from "react";

const API = process.env.REACT_APP_API_URL || "http://localhost:4000";

export default function ItemsList({ onLogout, onNavigate }) {
  const [items, setItems] = useState([]);
  const [cart, setCart] = useState(null);
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem("token");
  const username = localStorage.getItem("username");

  useEffect(() => {
    fetchItems();
    // try to refresh cart if we have cart_id
    const cid = localStorage.getItem("cart_id");
    if (cid) fetchCartById(cid);
  }, []);

  async function fetchItems() {
    setLoading(true);
    try {
      const res = await fetch("https://dummyjson.com/products");
      if (!res.ok) throw new Error("fetch failed");
      const data = await res.json();
      const items = data.products.map((p) => ({ id: p.id, name: p.title }));
      console.log("Fetched items from dummyjson:", items);
      setItems(items);
    } catch (err) {
      console.error("Failed to fetch items from dummyjson:", err);
      // fallback dummy items
      const dummy = [
        { id: 1, name: "Sample Item A" },
        { id: 2, name: "Sample Item B" },
        { id: 3, name: "Sample Item C" },
      ];
      setItems(dummy);
    }
    setLoading(false);
  }

  async function fetchCartById(id) {
    const res = await fetch(`${API}/carts`);
    const data = await res.json();
    const found = data.find((c) => c.cart.id === Number(id));
    if (found) {
      setCart(found.cart);
      setCartItems(found.items);
    }
  }

  async function addToCart(itemId) {
    if (!token) return window.alert("Please login");
    // try backend but always keep local cart (dummy)
    try {
      const res = await fetch(`${API}/carts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ itemIds: [itemId] }),
      });
      if (res.ok) {
        const data = await res.json();
        setCart(data.cart);
        setCartItems(data.items);
        localStorage.setItem("cart_id", data.cart.id);
      }
    } catch (err) {
      // ignore backend errors for dummy flow
    }

    // always update local cart storage
    const it = items.find((x) => x.id === itemId) || {
      id: itemId,
      name: `Item ${itemId}`,
    };
    const raw = localStorage.getItem("local_cart");
    const arr = raw ? JSON.parse(raw) : [];
    arr.push(it);
    localStorage.setItem("local_cart", JSON.stringify(arr));
    setCartItems(arr);
    window.alert(`${it.name} added to cart`);
  }

  function showCart() {
    // navigate to cart page which reads local storage
    if (onNavigate) onNavigate("cart");
  }

  async function showOrders() {
    try {
      const usersRes = await fetch(`${API}/users`);
      const users = await usersRes.json();
      const user = users.find((u) => u.username === username);
      if (!user) return window.alert("No orders");
      const ordersRes = await fetch(`${API}/orders`);
      const orders = await ordersRes.json();
      const userOrders = orders.filter((o) => o.order.user_id === user.id);
      if (!userOrders.length) return window.alert("No orders");
      const ids = userOrders.map((o) => `order_id:${o.order.id}`);
      window.alert(ids.join("\n"));
    } catch (err) {
      console.error(err);
      window.alert("Failed to fetch orders");
    }
  }

  async function checkout() {
    const cid = localStorage.getItem("cart_id");
    try {
      if (cid) {
        await fetch(`${API}/orders`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ cart_id: Number(cid) }),
        });
      }
    } catch (err) {
      // ignore backend error for dummy flow
    }
    // dummy success
    localStorage.removeItem("cart_id");
    localStorage.removeItem("local_cart");
    setCart(null);
    setCartItems([]);
    if (onNavigate) onNavigate("done");
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    localStorage.removeItem("cart_id");
    onLogout();
  }

  return (
    <div className="items-page">
      <div className="topbar">
        <div className="left">
          <button onClick={checkout}>Checkout</button>
          <button onClick={showCart}>Cart</button>
          <button onClick={showOrders}>Order History</button>
        </div>
        <div className="right">
          <span className="who">{username}</span>
          <button onClick={logout}>Logout</button>
        </div>
      </div>

      <div className="grid">
        {loading ? (
          <p>Loading items...</p>
        ) : items.length === 0 ? (
          <p>No items available</p>
        ) : (
          items.map((it) => (
            <div className="card" key={it.id} onClick={() => addToCart(it.id)}>
              <div className="card-title">{it.name}</div>
              <div className="card-id">#{it.id}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
