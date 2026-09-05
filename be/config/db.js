// config/db.js
import mongoose from "mongoose";

// In serverless environments (Vercel) the module can be re-invoked on every
// request, so we cache the connection promise on the global object to avoid
// opening a new MongoDB connection on every request.
let cached = global._mongooseConn;

if (!cached) {
  cached = global._mongooseConn = { conn: null, promise: null };
}

export async function connectDB() {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    const uri = process.env.MONGODB_URI;

    if (!uri) {
      throw new Error("MONGODB_URI is not set in environment variables");
    }

    cached.promise = mongoose
      .connect(uri, {
        // sensible defaults; mongoose 8 no longer needs the old
        // useNewUrlParser / useUnifiedTopology flags
      })
      .then((m) => m);
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
