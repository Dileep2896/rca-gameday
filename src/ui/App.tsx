import { NavLink, Link, useLocation } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { AppRoutes } from "./routes";
import { Footer } from "./components/Footer";
import { Icon } from "./components/Icon";
import { useTheme } from "./theme";
export default function App() {
  const { dark, toggle } = useTheme(),
    location = useLocation();
  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`app ${location.pathname === "/story" ? "story-mode" : ""}`}
      >
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <header className="app-header">
          <Link to="/" className="wordmark">
            <span className="brand-mark">
              <Icon name="pulse" size={22} />
            </span>
            <span>
              RCA <strong>GameDay</strong>
            </span>
          </Link>
          <nav aria-label="Main navigation">
            <NavLink to="/" end>
              <Icon name="grid" size={15} />
              Console
            </NavLink>
            <NavLink to="/bench">
              <Icon name="chart" size={16} />
              GameDay
            </NavLink>
            <NavLink to="/story">
              <Icon name="play" size={15} />
              The story
            </NavLink>
          </nav>
          <div className="header-right">
            <span className="local-status">
              <i className="dot accent" /> LOCAL SIMULATION
            </span>
            <button
              className="theme-toggle"
              onClick={toggle}
              aria-label={`Switch to ${dark ? "light" : "dark"} theme`}
            >
              <Icon name={dark ? "sun" : "moon"} size={18} />
            </button>
          </div>
        </header>
        <div id="main-content" tabIndex={-1}>
          <AppRoutes />
        </div>
        <Footer />
      </div>
    </MotionConfig>
  );
}
