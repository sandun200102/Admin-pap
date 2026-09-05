// src/components/MediaGrid.jsx
import { Trash2 } from "lucide-react";
import { deleteMedia } from "../api/mediaApi";

export default function MediaGrid({ items, refresh }) {
  const handleDelete = async (key) => {
    if (!confirm("Delete this file?")) return;
    try {
      await deleteMedia(key);
      refresh();
    } catch (err) {
      alert("Delete failed: " + (err.response?.data?.message || err.message));
    }
  };

  if (items.length === 0) {
    return <p className="text-gray-400 text-center mt-10">No media uploaded yet.</p>;
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 mt-6">
      {items.map((item) => (
        <div key={item.key} className="relative group rounded-lg overflow-hidden border bg-white shadow-sm">
          {item.type === "video" ? (
            <video src={item.url} className="w-full h-40 object-cover" muted />
          ) : (
            <img src={item.url} alt={item.key} className="w-full h-40 object-cover" />
          )}
          <button
            onClick={() => handleDelete(item.key)}
            className="absolute top-2 right-2 bg-red-600 text-white p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
            title="Delete"
          >
            <Trash2 size={16} />
          </button>
          <p className="text-xs text-gray-500 truncate px-2 py-1">
            {item.key.split("/").pop()}
          </p>
        </div>
      ))}
    </div>
  );
}