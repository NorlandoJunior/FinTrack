
import React, { useState } from "react";
import { supabase } from "./lib/supabaseClient";

// Renders the registration form and manages account creation feedback.
function Signup() {
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Updates the matching form field and clears previous feedback.
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrorMessage("");
    setSuccessMessage("");
  };

  // Validates registration details and creates a Supabase account.
  const handleSubmit = async (event) => {
    event.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    const fullName = formData.fullName.trim();
    const email = formData.email.trim();

    if (!fullName) {
      setErrorMessage("Please enter your full name.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    if (formData.password.length < 6) {
      setErrorMessage("Password must contain at least 6 characters.");
      return;
    }

    try {
      setLoading(true);

      const { data, error } = await supabase.auth.signUp({
        email,
        password: formData.password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      if (error) {
        throw error;
      }

      if (data.session) {
        window.location.href = "/dashboard";
        return;
      }

      setSuccessMessage(
        "Account created successfully! Please check your email to confirm your account."
      );
    } catch (error) {
      console.error("Signup error:", error);

      setErrorMessage(
        error.message || "Unable to create your account. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-container">
        <div className="auth-brand">
          <a href="/" className="auth-logo">
            FinTrack
          </a>

          <div className="auth-brand-content">
            <span className="auth-eyebrow">
              PERSONAL FINANCE MANAGEMENT
            </span>

            <h1>
              Take control of your
              <span> financial future.</span>
            </h1>

            <p>
              Organize your finances, track your expenses, and make
              smarter financial decisions with FinTrack.
            </p>
          </div>

          <span className="auth-copyright">
            © 2026 FinTrack. All rights reserved.
          </span>
        </div>

        <div className="auth-form-section">
          <div className="auth-form-wrapper">
            <span className="auth-eyebrow">GET STARTED</span>

            <h2>Create your account</h2>

            <p className="auth-description">
              Join FinTrack and start managing your money better.
            </p>

            <form onSubmit={handleSubmit} className="auth-form">
              <div className="auth-field">
                <label htmlFor="fullName">Full name</label>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  placeholder="Enter your full name"
                  value={formData.fullName}
                  onChange={handleChange}
                  autoComplete="name"
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="email">Email address</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleChange}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="Create a password"
                  value={formData.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  minLength={6}
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="confirmPassword">Confirm password</label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  placeholder="Confirm your password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                  minLength={6}
                  required
                />
              </div>

              {errorMessage && (
                <p className="auth-error" role="alert">
                  {errorMessage}
                </p>
              )}

              {successMessage && (
                <p className="auth-success" role="status">
                  {successMessage}
                </p>
              )}

              <button
                type="submit"
                className="auth-submit"
                disabled={loading}
              >
                {loading ? "Creating account..." : "Create account"}
              </button>
            </form>

            <p className="auth-switch">
              Already have an account? <a href="/login">Sign in</a>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Signup;
