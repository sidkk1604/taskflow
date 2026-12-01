
import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import { CheckSquare, Mail } from "lucide-react";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    setResetToken("");

    try {
      const response = await api.post("/auth/forgot-password", { email });

      setMessage(response.data.message);
      setResetToken(response.data.development_reset_token || "");
    } catch (err) {
      setError(err.response?.data?.detail || "Request failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand">
          <CheckSquare size={34} />
          <h1>TaskFlow</h1>
        </div>

        <h2>Forgot password?</h2>
        <p className="subtitle">
          Enter your registered email to request a password reset.
        </p>

        {error && <div className="error-message">{error}</div>}
        {message && <div className="success-message">{message}</div>}

        <form onSubmit={handleSubmit}>
          <label>Email address</label>
          <div className="input-wrapper">
            <Mail size={18} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <button className="primary-btn" disabled={loading}>
            {loading ? "Requesting..." : "Request password reset"}
          </button>
        </form>

        {resetToken && (
          <div className="reset-token-box">
            <strong>Development reset token</strong>
            <textarea readOnly value={resetToken} rows={4} />
            <p>Copy this token and use it on the reset page.</p>
            <Link to={`/reset-password?token=${encodeURIComponent(resetToken)}`}>
              Continue to reset password
            </Link>
          </div>
        )}

        <p className="auth-footer">
          Remember your password? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
