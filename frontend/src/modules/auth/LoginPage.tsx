import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.detail || "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 d-flex bg-white">
      {/* Left Half: Unsplash Travel Photography + Neo Aspire Branding */}
      <div
        className="d-none d-lg-flex col-lg-6 position-relative flex-column justify-content-between p-5 text-white"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1400&q=80')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div
          className="position-absolute top-0 start-0 w-100 h-100"
          style={{
            background:
              "linear-gradient(180deg, rgba(15, 23, 42, 0.55) 0%, rgba(124, 58, 237, 0.25) 55%, rgba(15, 23, 42, 0.72) 100%)",
          }}
        />
        <div className="position-relative text-center mt-3" style={{ zIndex: 1 }}>
          <h1 className="fw-bold mb-2" style={{ fontSize: "2.4rem", letterSpacing: "-0.02em" }}>
            Neo Aspire
          </h1>
          <p className="small mx-auto mb-0" style={{ maxWidth: 420, opacity: 0.92 }}>
            Travel is the only purchase that enriches you in ways beyond material wealth.
          </p>
        </div>
        <div className="position-relative text-center small" style={{ zIndex: 1, opacity: 0.85 }}>
          Travel Beyond Boundaries &bull; Customized Travel Experiences
        </div>
      </div>

      {/* Right Half: Clean Login Form */}
      <div className="col-12 col-lg-6 d-flex align-items-center justify-content-center p-4 p-md-5 bg-white">
        <div className="w-100" style={{ maxWidth: 400 }}>
          <div className="text-center mb-4">
            <img
              src="/aspire-logo.png"
              alt="Neo Aspire"
              className="mb-3"
              style={{ maxHeight: 54, maxWidth: "100%", objectFit: "contain" }}
            />
            <h2 className="fw-bold mb-1" style={{ color: "#7C3AED", fontSize: "2rem" }}>
              Welcome
            </h2>
            <p className="text-muted small mb-0">Login with Email</p>
          </div>

          {error && (
            <div className="alert alert-danger py-2 small" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="form-label small fw-semibold text-dark mb-1">Email Address</label>
              <div
                className="d-flex align-items-center bg-light"
                style={{ border: "1.5px solid #E2E8F0", borderRadius: 12, overflow: "hidden" }}
              >
                <span className="px-3 text-muted">
                  <i className="bi bi-envelope" />
                </span>
                <input
                  type="email"
                  className="form-control border-0 bg-transparent shadow-none py-2"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@neoaspire.in"
                  required
                />
              </div>
            </div>
            <div className="mb-4">
              <label className="form-label small fw-semibold text-dark mb-1">Password</label>
              <div
                className="d-flex align-items-center bg-light"
                style={{ border: "1.5px solid #E2E8F0", borderRadius: 12, overflow: "hidden" }}
              >
                <span className="px-3 text-muted">
                  <i className="bi bi-lock" />
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  className="form-control border-0 bg-transparent shadow-none py-2"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  className="btn btn-link text-muted px-3 text-decoration-none"
                  onClick={() => setShowPassword((prev) => !prev)}
                  tabIndex={-1}
                  aria-label="Toggle password visibility"
                >
                  <i className={`bi ${showPassword ? "bi-eye-slash" : "bi-eye"}`} />
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn w-100 py-2 text-white fw-semibold shadow-sm"
              style={{
                background: "linear-gradient(90deg, #7C3AED 0%, #EC4899 100%)",
                border: "none",
                borderRadius: 12,
                letterSpacing: "0.04em",
              }}
            >
              {loading ? "Signing in..." : "LOGIN"}
            </button>
          </form>
          <p className="text-center text-muted mt-4 mb-0" style={{ fontSize: "0.75rem" }}>
            &copy; Neo Aspire &bull; Internal Operations Portal
          </p>
        </div>
      </div>
    </div>
  );
};
