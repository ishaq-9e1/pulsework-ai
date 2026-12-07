require("dotenv").config({ path: require("node:path").join(__dirname, "../.env"), quiet: true });
const mongoose = require("mongoose");
const User = require("../model/user");

async function main() {
  const role = process.argv[2] === "--admin" ? "Admin" : "Manager";
  const email = process.argv[role === "Admin" ? 3 : 2]?.trim().toLowerCase();
  if (!email) throw new Error("Supply the email of an existing registered account");
  try {
    await require("../dbConfig")();
    const user = await User.findOneAndUpdate({ email }, { $set: { role } }, { returnDocument: "after" });
    if (!user) throw new Error("Register this account before promoting it");
    console.log(role + " role enabled for " + user.email);
  } finally {
    await mongoose.disconnect();
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
