// src/pages/Login.jsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { login } from "../api/authApi";
import { Lock, Eye, EyeOff } from "lucide-react";
import logo from "../assets/logo.png"; // swap in your actual filename

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await login(username, password);
      localStorage.setItem("token", data.token);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF7F0] px-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white p-8 rounded-xl shadow-lg border border-[#10182B]/5 w-full max-w-sm transition-shadow duration-300 hover:shadow-xl"
      >
        <div className="flex justify-center mb-4">
          <img
            src={logo}
            alt="Pitch and Pulse Academy logo"
            className="w-14 h-14 object-contain rounded-full border border-[#C9A24B]/30 p-1"
          />
        </div>

        <h1 className="font-serif text-xl text-[#10182B] text-center tracking-wide">
          Pitch And Pulse Admin Dashboard
        </h1>
        <p className="text-xs text-[#8A8172] text-center mb-6">
          Sign in to manage the media library
        </p>

        <label className="block text-sm text-[#10182B]/70 mb-1">
          Username
        </label>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          className="w-full border border-[#10182B]/15 rounded-lg px-3 py-2 mb-4 text-[#10182B] transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#C9A24B] focus:border-[#C9A24B]"
          required
        />

        <label className="block text-sm text-[#10182B]/70 mb-1">
          Password
        </label>
        <div className="relative mb-4">
          <input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="w-full border border-[#10182B]/15 rounded-lg pl-3 pr-10 py-2 text-[#10182B] transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#C9A24B] focus:border-[#C9A24B]"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8172] hover:text-[#10182B] transition-colors duration-200"
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        {error && (
          <p className="text-[#7A2E2E] text-sm mb-3 bg-[#7A2E2E]/5 border border-[#7A2E2E]/20 rounded-md py-2 px-3 transition-opacity duration-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#10182B] text-[#F5EFDE] rounded-lg py-2.5 font-medium tracking-wide transition-colors duration-200 hover:bg-[#1B2740] disabled:opacity-50"
        >
          {loading ? "Logging in..." : "Log In"}
        </button>
      </form>
    </div>
  );
}