import { useEffect } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { screens, canOpen } from "../screens.js";

// Side menu from the wireframes. Items the role may not open are not shown (STAFF has no Suppliers).
export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const items = screens.filter((s) => s.menu && canOpen(user, s));

  // On phones the menu is one sideways-scrolling line: keep the current page's item in view.
  useEffect(() => {
    document.querySelector(".sidebar .nav-item.active")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">Stock Tracker</div>
        <nav aria-label="Main menu">
          {items.map((s) => {
            // Highlight only the exact page when another menu item lives below it (/movements vs /movements/new).
            const end = s.path === "/" || items.some((o) => o.path.startsWith(`${s.path}/`));
            return (
              <NavLink key={s.path} to={s.path} end={end} className="nav-item">
                {s.title}
              </NavLink>
            );
          })}
        </nav>
        <div className="user-box">
          <div>{user.name}</div>
          <div>
            {user.role} ·{" "}
            <button type="button" className="link-button" onClick={handleLogout}>
              Log out
            </button>
          </div>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
