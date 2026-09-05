// src/components/Toast.jsx
import { useEffect } from "react";
import { CheckCircle2, XCircle } from "lucide-react";

export default function Toast({ message, type = "success", onClose }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const isSuccess = type === "success";

  return (
    <div className="fixed top-4 right-4 z-50">
      <div
        className={`flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-sm font-medium text-white
          ${isSuccess ? "bg-green-600" : "bg-red-600"}`}
      >
        {isSuccess ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
        {message}
      </div>
    </div>
  );
}
