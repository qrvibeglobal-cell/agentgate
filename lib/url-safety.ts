
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

function isPublicIPv4(address: string) {
  const parts = address.split(".").map(Number);

  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return false;
  }

  const [a, b, c] = parts;

  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 192 && b === 0 && c === 0) return false;
  if (a === 192 && b === 0 && c === 2) return false;
  if (a === 192 && b === 88 && c === 99) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a === 198 && b === 51 && c === 100) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  if (a === 255) return false;

  return true;
}

export async function validatePublicHttpsUrl(value: string) {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new Error("Please enter a valid URL.");
  }

  if (url.protocol !== "https:") {
    throw new Error("Only HTTPS URLs are permitted.");
  }

  if (url.username || url.password) {
    throw new Error("URLs containing credentials are not permitted.");
  }

  if (url.port && url.port !== "443") {
    throw new Error("Only the standard HTTPS port is permitted.");
  }

  const hostname = url.hostname.toLowerCase();

  if (
    !hostname.includes(".") ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("This hostname is not permitted.");
  }

  if (isIP(hostname)) {
    throw new Error("IP address URLs are not permitted.");
  }

  let addresses;

  try {
    addresses = await lookup(hostname, {
      all: true,
      verbatim: true
    });
  } catch {
    throw new Error("The hostname could not be resolved.");
  }

  if (!addresses.length) {
    throw new Error("No public IP address was found.");
  }

  for (const item of addresses) {
    if (item.family !== 4 || !isPublicIPv4(item.address)) {
      throw new Error("The hostname resolves to a restricted IP address.");
    }
  }

  return url.toString();
}
