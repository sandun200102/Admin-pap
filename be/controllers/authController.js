// controllers/authController.js
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

export const login = async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ status: "error", message: "Username and password required" });
  }

  if (username !== process.env.ADMIN_USERNAME) {
    return res.status(401).json({ status: "error", message: "Invalid credentials" });
  }

  const match = await bcrypt.compare(password, process.env.ADMIN_PASSWORD_HASH);
  if (!match) {
    return res.status(401).json({ status: "error", message: "Invalid credentials" });
  }

  const token = jwt.sign(
    { username },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );

  return res.json({ status: "success", token });
};