// AES-256-GCM: scrambles data so only our key can read it
const crypto = require("crypto");

// reads the key from .env (64 hex characters = 32 bytes = 256 bits)
const getKey = () => {
  const hex = process.env.ENCRYPTION_KEY || "";
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error("ENCRYPTION_KEY must be 64 hex characters.");
  return Buffer.from(hex, "hex");
};

// plain text -> { iv, authTag, ciphertext }
const encrypt = (text) => {
  const iv = crypto.randomBytes(12); // random, new every time
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return {
    iv: iv.toString("hex"),
    authTag: cipher.getAuthTag().toString("hex"), // proof the data wasn't changed
    ciphertext: ciphertext.toString("hex")        // the scrambled text
  };
};

// { iv, authTag, ciphertext } -> plain text
const decrypt = ({ iv, authTag, ciphertext }) => {
  const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), Buffer.from(iv, "hex"), { authTagLength: 16 });
  decipher.setAuthTag(Buffer.from(authTag, "hex"));
  // final() throws an error if the data or key is wrong
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "hex")), decipher.final()]).toString("utf8");
};

module.exports = { encrypt, decrypt };