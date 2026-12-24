import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from "firebase/firestore";
import { adminEmail, auth, db, firebaseConfigured } from "./firebase";
import { FaArrowLeft, FaBoxOpen, FaCoffee, FaEdit, FaLock, FaPlus, FaSearch, FaSignOutAlt, FaTrash } from "react-icons/fa";
import { MdLocalBar } from "react-icons/md";
import "./AdminDashboard.css";

const categories = [
  { id: "alcoholic-beverages", name: "Alcoholic beverages" },
  { id: "beers", name: "Beers" },
  { id: "soft-drinks", name: "Soft drinks" },
  { id: "bitters-spirits", name: "Bitters & spirits" },
  { id: "hot-beverages", name: "Hot beverages" },
  { id: "other", name: "Other" },
];

const emptyForm = { name: "", price: "", category: "other" };
const errorMessage = (error) => {
  if (error.response?.data?.error) return error.response.data.error;
  if (["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"].includes(error.code)) {
    return "The Firebase admin account may not exist yet, or the password is incorrect. Create the account in Firebase Console → Authentication → Users, then try again.";
  }
  if (error.code === "auth/operation-not-allowed") {
    return "Email/Password sign-in is not enabled. Turn it on in Firebase Console → Authentication → Sign-in method.";
  }
  if (error.code === "permission-denied") {
    return "Firestore blocked this request. Publish the rules from firestore.rules in Firebase Console -> Firestore Database -> Rules.";
  }
  if (error.code?.startsWith("auth/")) return "Firebase sign-in failed. Check your Firebase Authentication setup and try again.";
  return "Something went wrong. Please try again.";
};

function AdminDashboard() {
  const [authReady, setAuthReady] = useState(false);
  const configured = firebaseConfigured && Boolean(adminEmail);
  const [authenticated, setAuthenticated] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [busy, setBusy] = useState(false);
  const [drinks, setDrinks] = useState([]);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState("");
  const [pageError, setPageError] = useState("");

  useEffect(() => {
    if (!configured || !auth) {
      setAuthReady(true);
      return undefined;
    }

    return onAuthStateChanged(auth, (user) => {
      const isAllowedAdmin = user?.email?.trim().toLowerCase() === adminEmail;
      setAuthenticated(Boolean(isAllowedAdmin));
      if (user && !isAllowedAdmin) {
        setLoginError("This Firebase account is not allowed to manage the lounge menu.");
        signOut(auth).catch(() => {});
      }
      setAuthReady(true);
    });
  }, [configured]);

  useEffect(() => {
    if (!authenticated) return;
    setPageError("");
    if (!db) {
      setPageError("Firestore is not configured. Check the Firebase web settings in Vercel.");
      return undefined;
    }

    return onSnapshot(collection(db, "menuItems"), (snapshot) => {
        const items = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        setDrinks(items.filter((drink) => drink && typeof drink.name === "string").map((drink) => ({
          ...drink,
          price: Number(drink.price) || 0,
        })));
      }, (error) => setPageError(errorMessage(error)));
  }, [authenticated]);

  const filteredDrinks = useMemo(() => {
    const term = query.trim().toLowerCase();
    return drinks.filter((drink) => drink.name.toLowerCase().includes(term));
  }, [drinks, query]);

  async function handleLogin(event) {
    event.preventDefault();
    setBusy(true);
    setLoginError("");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword("");
    } catch (error) {
      setLoginError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await signOut(auth).catch(() => {});
    setAuthenticated(false);
    setDrinks([]);
  }

  function startEdit(drink) {
    setEditingId(drink.id);
    setForm({ name: drink.name, price: String(drink.price), category: drink.category || "other" });
    setNotice("");
    document.getElementById("product-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function saveProduct(event) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setPageError("");
    const product = { ...form, name: form.name.trim(), price: Number(form.price) };
    try {
      if (editingId) {
        await updateDoc(doc(db, "menuItems", editingId), product);
        setNotice(`${product.name} updated.`);
      } else {
        await addDoc(collection(db, "menuItems"), product);
        setNotice(`${product.name} added to the public menu.`);
      }
      cancelEdit();
    } catch (error) {
      setPageError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function deleteProduct(drink) {
    if (!window.confirm(`Remove ${drink.name} from the public menu?`)) return;
    setPageError("");
    try {
      await deleteDoc(doc(db, "menuItems", drink.id));
      setNotice(`${drink.name} removed from the public menu.`);
      if (editingId === drink.id) cancelEdit();
    } catch (error) {
      setPageError(errorMessage(error));
    }
  }

  if (!authReady) {
    return <main className="admin-auth-page"><p role="status">Connecting to the menu...</p></main>;
  }

  if (!authenticated) {
    return (
      <main className="admin-auth-page">
        <a className="admin-back-link" href="/"><FaArrowLeft /> Back to public menu</a>
        <section className="admin-login-card">
          <div className="admin-brand-mark"><MdLocalBar /></div>
          <p className="admin-eyebrow">REAL OBAFUNSO LOUNGE</p>
          <h1>Menu administration</h1>
          <p className="admin-muted">Sign in to manage the drinks on your public menu. Create your admin account in Firebase Authentication first.</p>
          {!configured ? (
            <div className="admin-alert" role="alert">Firebase sign-in is not configured. Add the Firebase web app values and admin email to <code>.env</code>, then restart the app.</div>
          ) : (
            <form onSubmit={handleLogin} className="admin-login-form">
              <label htmlFor="admin-email">Admin email</label>
              <input className="admin-auth-input" id="admin-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
              <label htmlFor="admin-password">Password</label>
              <div className="admin-password-wrap"><FaLock /><input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></div>
              {loginError && <p className="admin-alert" role="alert">{loginError}</p>}
              <button className="admin-primary-button" disabled={busy}>{busy ? "Signing in..." : "Sign in with Firebase"}</button>
            </form>
          )}
        </section>
      </main>
    );
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <a className="admin-sidebar-brand" href="/admin"><span className="admin-brand-mark"><MdLocalBar /></span><span>Real Obafunso<small>LOUNGE ADMIN</small></span></a>
        <div className="admin-nav-label">WORKSPACE</div>
        <a className="admin-nav-item active" href="#menu-products"><FaBoxOpen /> Menu products</a>
        <a className="admin-nav-item" href="/"><FaCoffee /> Public menu</a>
        <div className="admin-sidebar-foot">Menu changes are saved instantly.</div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar"><div><span className="admin-status-dot" /> Menu API connected</div><button className="admin-logout-button" onClick={handleLogout}><FaSignOutAlt /> Sign out</button></header>
        <div className="admin-content">
          <div className="admin-heading-row"><div><p className="admin-eyebrow">YOUR LOUNGE</p><h1>Menu products</h1><p className="admin-muted">Add, update, and organize the drinks shown on your public menu.</p></div><a href="/" className="admin-view-menu-link">View public menu <FaArrowLeft className="admin-arrow-up" /></a></div>

          <section className="admin-stat-grid" aria-label="Menu summary">
            <article className="admin-stat-card"><span className="admin-stat-icon"><FaBoxOpen /></span><div><p>Total products</p><strong>{drinks.length}</strong></div></article>
            <article className="admin-stat-card"><span className="admin-stat-icon warm"><MdLocalBar /></span><div><p>Categories</p><strong>{new Set(drinks.map((drink) => drink.category)).size}</strong></div></article>
          </section>

          {pageError && <p className="admin-alert admin-page-alert" role="alert">{pageError}</p>}
          {notice && <p className="admin-notice" role="status">{notice}</p>}

          <section className="admin-panel" id="product-form">
            <div className="admin-panel-heading"><div><h2>{editingId ? "Edit product" : "Add a product"}</h2><p>{editingId ? "Update the details below." : "New products appear on the public menu right away."}</p></div>{editingId && <button className="admin-text-button" type="button" onClick={cancelEdit}>Cancel editing</button>}</div>
            <form className="admin-product-form" onSubmit={saveProduct}>
              <label>Product name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. House coffee" required maxLength="100" /></label>
              <label>Price (₦)<input type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="e.g. 2500" required /></label>
              <label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select></label>
              <button className="admin-primary-button admin-save-button" disabled={busy}>{editingId ? <><FaEdit /> Save changes</> : <><FaPlus /> Add product</>}</button>
            </form>
          </section>

          <section className="admin-panel" id="menu-products">
            <div className="admin-panel-heading admin-list-heading"><div><h2>All products</h2><p>These items are currently available on the public menu.</p></div><label className="admin-search"><FaSearch /><input aria-label="Search products" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" /></label></div>
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>PRODUCT</th><th>CATEGORY</th><th>PRICE</th><th className="admin-actions-head">ACTIONS</th></tr></thead><tbody>
              {filteredDrinks.map((drink) => <tr key={drink.id}><td><strong>{drink.name}</strong></td><td><span className="admin-category-pill">{categories.find((category) => category.id === drink.category)?.name || "Other"}</span></td><td className="admin-price">₦{Number(drink.price).toLocaleString("en-NG")}</td><td><div className="admin-row-actions"><button className="admin-icon-button" aria-label={`Edit ${drink.name}`} onClick={() => startEdit(drink)}><FaEdit /></button><button className="admin-icon-button danger" aria-label={`Delete ${drink.name}`} onClick={() => deleteProduct(drink)}><FaTrash /></button></div></td></tr>)}
              {filteredDrinks.length === 0 && <tr><td className="admin-empty" colSpan="4">{query ? "No products match your search." : "No products yet. Add your first drink above."}</td></tr>}
            </tbody></table></div>
          </section>
        </div>
      </main>
    </div>
  );
}

export default AdminDashboard;
