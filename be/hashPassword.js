import bcrypt from "bcryptjs";
const password = process.argv[2];
if (!password) {
  console.log("Usage: node hashPassword.js yourPasswordHere");
  process.exit(1);
}
bcrypt.hash(password, 10).then((hash) => console.log(hash));