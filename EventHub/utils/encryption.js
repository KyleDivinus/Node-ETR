const crypto = require("crypto");
function getKey() {
  const value = process.env.ENCRYPTION_KEY;
  if (!value || !/^[0-9a-fA-F]{64}$/.test(value)) {
    throw new Error("ENCRYPTION_KEY must be exactly 64 hexadecimal characters (32 bytes).");
  }
  return Buffer.from(value, "hex");
}
function encryptText(plainText) {
  if (typeof plainText !== "string" || !plainText.length) throw new Error("A non-empty string is required.");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  return { iv: iv.toString("hex"), authTag: cipher.getAuthTag().toString("hex"), ciphertext: ciphertext.toString("hex") };
}
function decryptText(encrypted) {
  if (!encrypted?.iv || !encrypted?.authTag || !encrypted?.ciphertext) throw new Error("Encrypted value is incomplete.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), Buffer.from(encrypted.iv, "hex"));
  decipher.setAuthTag(Buffer.from(encrypted.authTag, "hex"));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, "hex")), decipher.final()
  ]).toString("utf8");
}
module.exports = { encryptText, decryptText };
