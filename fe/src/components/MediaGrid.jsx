// src/components/MediaGrid.jsx
import { useState } from "react";
import { Trash2, Pencil, Check, X } from "lucide-react";
import { deleteMedia, updateVideoMeta } from "../api/mediaApi";
import { COUNTRIES } from "../constants/countries";

export default function MediaGrid({ items, refresh }) {
  const [editingKey, setEditingKey] = useState(null);
  const [editDescription, setEditDescription] = useState("");
  const [editCountry, setEditCountry] = useState("");
  const [saving, setSaving] = useState(false);

  const handleDelete = async (key) => {
    if (!confirm("Delete this file?")) return;
    try {
      await deleteMedia(key);
      refresh();
    } catch (err) {
      alert("Delete failed: " + (err.response?.data?.message || err.message));
    }
  };

  const startEdit = (item) => {
    setEditingKey(item.key);
    setEditDescription(item.description || "");
    setEditCountry(item.country || "");
  };

  const cancelEdit = () => setEditingKey(null);

  const saveEdit = async (key) => {
    setSaving(true);
    try {
      await updateVideoMeta(key, { description: editDescription, country: editCountry });
      setEditingKey(null);
      refresh();
    } catch (err) {
      alert("Update failed: " + (err.response?.data?.message || err.message));
    } finally {
      setSaving(false);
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

          {item.type === "video" && editingKey !== item.key && (
            <button
              onClick={() => startEdit(item)}
              className="absolute top-2 right-10 bg-gray-800/80 text-white p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
              title="Edit description/country"
            >
              <Pencil size={16} />
            </button>
          )}

          <p className="text-xs text-gray-500 truncate px-2 pt-1">
            {item.key.split("/").pop()}
          </p>

          {item.type === "video" && editingKey === item.key ? (
            <div className="px-2 pb-2 space-y-1.5">
              <input
                type="text"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Description"
                className="w-full border rounded px-1.5 py-1 text-xs"
              />
              <select
                value={editCountry}
                onChange={(e) => setEditCountry(e.target.value)}
                className="w-full border rounded px-1.5 py-1 text-xs"
              >
                <option value="">Select country</option>
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <div className="flex gap-1 justify-end">
                <button
                  onClick={() => saveEdit(item.key)}
                  disabled={saving}
                  className="p-1 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
                  title="Save"
                >
                  <Check size={14} />
                </button>
                <button
                  onClick={cancelEdit}
                  className="p-1 bg-gray-300 text-gray-700 rounded hover:bg-gray-400"
                  title="Cancel"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          ) : (
            item.type === "video" && (
              <div className="px-2 pb-2">
                <p className="text-xs text-gray-700 truncate" title={item.description}>
                  {item.description || <span className="text-gray-400 italic">No description</span>}
                </p>
                <p className="text-[11px] text-gray-400 truncate">
                  {item.country || "—"}
                </p>
              </div>
            )
          )}
        </div>
      ))}
    </div>
  );
}
