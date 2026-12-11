
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

function isPublicIPv4(address: string) {
  const parts = address.split(".").map(Number);

  if (
    parts.length !== 4 ||
    parts.some(
      (part) =>
        !Number.isInteger(part) ||
        part < 0 ||
        part > 255
    )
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

function ipv6ToBigInt(address: string): bigint | null {
  let value = address.toLowerCase();

  if (value.includes("%")) {
    return null;
  }

  // Convert an embedded IPv4 address into two IPv6 groups.
  if (value.includes(".")) {
    const lastColon = value.lastIndexOf(":");

    if (lastColon < 0) return null;

    const ipv4 = value.substring(lastColon + 1);
    const octets = ipv4.split(".").map(Number);

    if (
      octets.length !== 4 ||
      octets.some(
        (part) =>
          !Number.isInteger(part) ||
          part < 0 ||
          part > 255
      )
    ) {
      return null;
    }

    const first = ((octets[0] << 8) | octets[1]).toString(16);
    const second = ((octets[2] << 8) | octets[3]).toString(16);

    value =
      value.substring(0, lastColon + 1) +
      first +
      ":" +
      second;
  }

  const halves = value.split("::");

  if (halves.length > 2) return null;

  let groups: string[];

  if (halves.length === 2) {
    const left = halves[0] ? halves[0].split(":") : [];
    const right = halves[1] ? halves[1].split(":") : [];

    const missing = 8 - left.length - right.length;

    if (missing < 1) return null;

    groups = [
      ...left,
      ...Array(missing).fill("0"),
      ...right
    ];
  } else {
    groups = value.split(":");
  }

  if (groups.length !== 8) return null;

  if (
    groups.some(
      (group) => !/^[0-9a-f]{1,4}$/.test(group)
    )
  ) {
    return null;
  }

  let result = 0n;

  for (const group of groups) {
    result = (result << 16n) | BigInt("0x" + group);
  }

  return result;
}

function isPublicIPv6(address: string) {
  if (isIP(address) !== 6) {
    return false;
  }

  const value = ipv6ToBigInt(address);

  if (value === null) {
    return false;
  }

  // Permit only globally allocated unicast IPv6: 2000::/3.
  if ((value >> 125n) !== 1n) {
    return false;
  }

  // Reject documentation range 2001:db8::/32.
  if ((value >> 96n) === 0x20010db8n) {
    return false;
  }

  // Reject special-purpose range 2001::/23.
  if ((value >> 105n) === 0x100080n) {
    return false;
  }

  // Reject 6to4 range 2002::/16.
  if ((value >> 112n) === 0x2002n) {
    return false;
  }

  // Reject IPv6 documentation range 3fff::/20.
  if ((value >> 108n) === 0x3fff0n) {
    return false;
  }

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
    const isPublic =
      item.family === 4
        ? isPublicIPv4(item.address)
        : item.family === 6
          ? isPublicIPv6(item.address)
          : false;

    if (!isPublic) {
      throw new Error(
        "The hostname resolves to a restricted IP address."
      );
    }
  }

  return url.toString();
}
