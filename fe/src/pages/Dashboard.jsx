// src/pages/Dashboard.jsx
import { useEffect, useState } from "react";
import UploadPanel from "../components/UploadPanel";
import MediaGrid from "../components/MediaGrid";
import { fetchMedia } from "../api/mediaApi";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import logo from "../assets/logo.png"; // swap in your actual filename

export default function Dashboard() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  const loadMedia = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await fetchMedia();
      setItems(data.items || []);
    } catch (err) {
      setError("Failed to load media. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMedia();
  }, []);

  // Assumes each item has a `type` field of "image" or "video".
  // Adjust this predicate if your API instead returns a mimeType or file extension.
  const images = items.filter((item) => item.type === "image");
  const videos = items.filter((item) => item.type === "video");

  return (
    <div className="min-h-screen bg-[#FAF7F0]">
      {/* Header */}
      <header className="bg-[#10182B] border-b-4 border-[#C9A24B]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={logo}
              alt="Pitch and Pulse Academy logo"
              className="w-10 h-10 object-contain rounded-full bg-[#F5EFDE]/5 p-1 transition-transform duration-300 hover:scale-105"
            />
            <div className="leading-tight">
              <h1 className="font-serif text-xl text-[#F5EFDE] tracking-wide">
                Pitch And Pulse Admin Dashboard
              </h1>
              <p className="text-[11px] text-[#C9A24B]/80">Media Library</p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-sm text-[#E8E1CE] hover:text-[#C9A24B] transition-colors duration-200"
          >
            <LogOut size={16} /> Logout
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-6xl mx-auto px-6 py-8">
        <section className="mb-10">
          <h2 className="font-serif text-lg text-[#10182B] mb-3 border-l-4 border-[#C9A24B] pl-3">
            Media Upload
          </h2>
          <UploadPanel onUploaded={loadMedia} />
        </section>

        <section className="mb-10">
          <h2 className="font-serif text-lg text-[#10182B] mb-3 border-l-4 border-[#C9A24B] pl-3">
            Show All Media
          </h2>

          {loading && (
            <p className="text-[#8A8172] text-center mt-4 font-serif italic transition-opacity duration-300 animate-pulse">
              Loading your recordings…
            </p>
          )}

          {error && (
            <p className="text-[#7A2E2E] text-center mt-4 bg-[#7A2E2E]/5 border border-[#7A2E2E]/20 rounded-md py-3 px-4 transition-opacity duration-300">
              {error}
            </p>
          )}
        </section>

        {!loading && !error && (
          <div className="space-y-10 transition-opacity duration-500 ease-in opacity-100">
            <section>
              <h3 className="font-serif text-base text-[#10182B] mb-3 border-l-4 border-[#C9A24B]/60 pl-3">
                Images {images.length > 0 && (
                  <span className="text-[#8A8172] text-xs font-sans">
                    ({images.length})
                  </span>
                )}
              </h3>
              {images.length > 0 ? (
                <MediaGrid items={images} refresh={loadMedia} />
              ) : (
                <p className="text-[#8A8172] text-sm italic">No images yet.</p>
              )}
            </section>

            <section>
              <h3 className="font-serif text-base text-[#10182B] mb-3 border-l-4 border-[#C9A24B]/60 pl-3">
                Videos {videos.length > 0 && (
                  <span className="text-[#8A8172] text-xs font-sans">
                    ({videos.length})
                  </span>
                )}
              </h3>
              {videos.length > 0 ? (
                <MediaGrid items={videos} refresh={loadMedia} />
              ) : (
                <p className="text-[#8A8172] text-sm italic">No videos yet.</p>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}