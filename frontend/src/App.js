import "./App.css";
import React, { useState, useEffect } from "react";
import Login from "./components/Login";
import ItemsList from "./components/ItemsList";
import Cart from "./components/Cart";
import Done from "./components/Done";

function App() {
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    const t = localStorage.getItem("token");
    setLoggedIn(!!t);
  }, []);

  function handleLogin() {
    setLoggedIn(true);
  }

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    setLoggedIn(false);
  }

  return (
    <div className="App">
      {loggedIn ? (
        <MainFlow onLogout={handleLogout} />
      ) : (
        <Login onLogin={handleLogin} />
      )}
    </div>
  );
}

function MainFlow({ onLogout }) {
  const [view, setView] = useState("items"); // items | cart | done

  function go(v) {
    setView(v);
  }

  return (
    <>
      {view === "items" && <ItemsList onLogout={onLogout} onNavigate={go} />}
      {view === "cart" && <Cart onNavigate={go} />}
      {view === "done" && <Done onNavigate={go} />}
    </>
  );
}

export default App;
