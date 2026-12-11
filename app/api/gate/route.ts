
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { getAdmin } from "@/lib/server";
import { validatePublicHttpsUrl } from "@/lib/url-safety";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "x-api-key, Content-Type",
  "Cache-Control": "no-store"
};

function jsonError(message: string, status: number, code?: string) {
  return NextResponse.json(
    {
      error: message,
      code
    },
    {
      status,
      headers: CORS_HEADERS
    }
  );
}

function hashKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS
  });
}

export async function GET(request: Request) {
  try {
    // 1. GET API KEY AND ENDPOINT ID

    const url = new URL(request.url);

    const endpointId = url.searchParams.get("id");
    const apiKey = request.headers.get("x-api-key")?.trim();

    if (!apiKey || !apiKey.startsWith("ag_live_")) {
      return jsonError(
        "A valid x-api-key header is required.",
        401,
        "INVALID_KEY"
      );
    }

    if (
      !endpointId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(endpointId)
    ) {
      return jsonError(
        "A valid endpoint ID is required.",
        400,
        "INVALID_ENDPOINT_ID"
      );
    }

    const apiKeyHash = hashKey(apiKey);
    const admin = getAdmin();


    // 2. PREFLIGHT: VALIDATE KEY + ENDPOINT + BALANCE

    const { data: preflight, error: preflightError } = await admin.rpc(
      "preflight_gate_access",
      {
        p_api_key_hash: apiKeyHash,
        p_endpoint_id: endpointId
      }
    );

    if (preflightError) {
      console.error("AgentGate preflight database error.");
      return jsonError(
        "Gateway validation failed.",
        500,
        "GATEWAY_ERROR"
      );
    }

    if (!preflight?.ok) {
      switch (preflight?.code) {
        case "invalid_key":
          return jsonError(
            "Invalid API key.",
            401,
            "INVALID_KEY"
          );

        case "endpoint_not_found":
          return jsonError(
            "Endpoint not found or unavailable.",
            404,
            "ENDPOINT_NOT_FOUND"
          );

        case "self_purchase_not_allowed":
          return jsonError(
            "You cannot purchase your own endpoint.",
            403,
            "SELF_PURCHASE_NOT_ALLOWED"
          );

        case "insufficient_balance":
          return jsonError(
            "残高不足です。チャージしてください",
            402,
            "INSUFFICIENT_BALANCE"
          );

        default:
          return jsonError(
            "Access denied.",
            403,
            "ACCESS_DENIED"
          );
      }
    }


    // 3. VALIDATE THE UPSTREAM SOURCE URL

    let sourceUrl: string;

    try {
      sourceUrl = await validatePublicHttpsUrl(preflight.source_url);
    } catch {
      return jsonError(
        "The provider's source URL is unavailable or restricted.",
        502,
        "INVALID_SOURCE"
      );
    }


    // 4. FETCH UPSTREAM DATA
    // No charge occurs if fetching fails.

    let upstream: Response;

    try {
      upstream = await fetch(sourceUrl, {
        method: "GET",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
        headers: {
          "Accept": "application/json, text/plain, text/csv"
        }
      });
    } catch {
      return jsonError(
        "The provider's API could not be reached.",
        502,
        "UPSTREAM_UNAVAILABLE"
      );
    }

    if (!upstream.ok) {
      return jsonError(
        "The provider's API returned an unsuccessful response.",
        502,
        "UPSTREAM_ERROR"
      );
    }

    const contentType =
      upstream.headers.get("content-type") || "application/octet-stream";

    const isAllowedContent =
      /^application\/(?:json|[a-z0-9.+-]+\+json)/i.test(contentType) ||
      /^text\/(?:plain|csv|xml)/i.test(contentType);

    if (!isAllowedContent) {
      return jsonError(
        "Only JSON and text data are supported.",
        415,
        "UNSUPPORTED_CONTENT_TYPE"
      );
    }

    const contentLength = Number(
      upstream.headers.get("content-length") || "0"
    );

    const MAX_BYTES = 1024 * 1024;

    if (contentLength > MAX_BYTES) {
      return jsonError(
        "The provider's response is too large.",
        413,
        "RESPONSE_TOO_LARGE"
      );
    }

    const responseBuffer = await upstream.arrayBuffer();

    if (responseBuffer.byteLength > MAX_BYTES) {
      return jsonError(
        "The provider's response is too large.",
        413,
        "RESPONSE_TOO_LARGE"
      );
    }


    // 5. ATOMIC CHARGE AND REVENUE DISTRIBUTION

    const { data: settlement, error: settlementError } = await admin.rpc(
      "settle_gate_charge",
      {
        p_api_key_hash: apiKeyHash,
        p_endpoint_id: endpointId,
        p_request_path: "/api/gate",
        p_response_status: upstream.status
      }
    );

    if (settlementError) {
      console.error("AgentGate settlement database error.");
      return jsonError(
        "Payment processing failed.",
        500,
        "SETTLEMENT_ERROR"
      );
    }

    if (!settlement?.ok) {
      if (settlement?.code === "insufficient_balance") {
        return jsonError(
          "残高不足です。チャージしてください",
          402,
          "INSUFFICIENT_BALANCE"
        );
      }

      if (settlement?.code === "invalid_key") {
        return jsonError(
          "Invalid API key.",
          401,
          "INVALID_KEY"
        );
      }

      return jsonError(
        "Payment could not be completed.",
        402,
        "PAYMENT_FAILED"
      );
    }


    // 6. RETURN THE ORIGINAL DATA

    return new Response(responseBuffer, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": contentType,
        "X-AgentGate-Charged": String(settlement.charged),
        "X-AgentGate-Log-ID": String(settlement.log_id)
      }
    });

  } catch {
    return jsonError(
      "An unexpected gateway error occurred.",
      500,
      "INTERNAL_ERROR"
    );
  }
}
