
import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { getAdmin, requireUser } from "@/lib/server";
import { validatePublicHttpsUrl } from "@/lib/url-safety";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function getErrorStatus(error: unknown) {
  return error instanceof Error && error.message === "Unauthorized"
    ? 401
    : 500;
}

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const admin = getAdmin();

    const [
      profileResult,
      buyerLogsResult,
      sellerLogsResult,
      endpointsResult
    ] = await Promise.all([
      admin
        .from("users")
        .select("id,balance,pending_earnings,api_key_prefix,status,created_at")
        .eq("id", user.id)
        .single(),

      admin
        .from("logs")
        .select("id,endpoint_name,amount,seller_amount,platform_amount,created_at,status")
        .eq("buyer_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50),

      admin
        .from("logs")
        .select("id,endpoint_name,amount,seller_amount,created_at,status")
        .eq("seller_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50),

      admin
        .from("endpoints")
        .select("id,name,description,source_url,price,wallet_address,status,total_calls,pending_earnings,created_at")
        .eq("seller_id", user.id)
        .order("created_at", { ascending: false })
    ]);

    if (profileResult.error || !profileResult.data) {
      return fail("Account profile could not be loaded.", 500);
    }

    if (buyerLogsResult.error || sellerLogsResult.error || endpointsResult.error) {
      return fail("Account data could not be loaded.", 500);
    }

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email
      },
      profile: profileResult.data,
      buyerLogs: buyerLogsResult.data || [],
      sellerLogs: sellerLogsResult.data || [],
      endpoints: endpointsResult.data || []
    }, {
      headers: {
        "Cache-Control": "no-store"
      }
    });

  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Server error",
      getErrorStatus(error)
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const admin = getAdmin();

    const body = await request.json();
    const action = body?.action;

    // ISSUE OR ROTATE API KEY

    if (action === "issue_key") {
      const rotate = body.rotate === true;

      const { data: existing, error: existingError } = await admin
        .from("users")
        .select("api_key_hash,api_key_prefix")
        .eq("id", user.id)
        .single();

      if (existingError || !existing) {
        return fail("User profile not found.", 404);
      }

      if (existing.api_key_hash && !rotate) {
        return NextResponse.json({
          ok: true,
          alreadyExists: true,
          prefix: existing.api_key_prefix
        });
      }

      const rawKey = "ag_live_" + randomBytes(32).toString("base64url");
      const keyHash = sha256(rawKey);
      const prefix = rawKey.slice(0, 18);

      let updateQuery = admin
        .from("users")
        .update({
          api_key_hash: keyHash,
          api_key_prefix: prefix
        })
        .eq("id", user.id);

      if (!rotate) {
        updateQuery = updateQuery.is("api_key_hash", null);
      }

      const { data: updated, error: updateError } = await updateQuery
        .select("id")
        .maybeSingle();

      if (updateError) {
        return fail("API key could not be created.", 500);
      }

      if (!updated) {
        const { data: latest } = await admin
          .from("users")
          .select("api_key_prefix")
          .eq("id", user.id)
          .single();

        return NextResponse.json({
          ok: true,
          alreadyExists: true,
          prefix: latest?.api_key_prefix || null
        });
      }

      return NextResponse.json({
        ok: true,
        apiKey: rawKey,
        prefix
      });
    }


    // DEVELOPMENT TEST CHARGE +$10

    if (action === "test_charge") {
      if (process.env.ENABLE_TEST_CHARGE !== "true") {
        return fail("Test charging is disabled.", 403);
      }

      const { data, error } = await admin.rpc("add_test_credit", {
        p_user_id: user.id
      });

      if (error || !data?.ok) {
        return fail("Test credit could not be added.", 500);
      }

      return NextResponse.json({
        ok: true,
        balance: data.balance
      });
    }


    // CREATE SELLER ENDPOINT

    if (action === "create_endpoint") {
      const name = String(body.name || "").trim();
      const description = String(body.description || "").trim();
      const rawUrl = String(body.source_url || "").trim();
      const wallet = String(body.wallet_address || "").trim();
      const rawPrice = String(body.price || "").trim();

      if (name.length < 2 || name.length > 80) {
        return fail("API name must be between 2 and 80 characters.");
      }

      if (description.length < 10 || description.length > 1000) {
        return fail("Description must be between 10 and 1000 characters.");
      }

      if (!wallet || !/^0x[a-fA-F0-9]{40}$/.test(wallet)) {
        return fail("Enter a valid 42-character EVM wallet address.");
      }

      if (!/^\d+(\.\d{1,6})?$/.test(rawPrice)) {
        return fail("Price must have no more than 6 decimal places.");
      }

      const price = Number(rawPrice);

      if (!Number.isFinite(price) || price <= 0 || price > 1000000) {
        return fail("Price must be greater than 0.");
      }

      let safeUrl: string;

      try {
        safeUrl = await validatePublicHttpsUrl(rawUrl);
      } catch (error) {
        return fail(
          error instanceof Error ? error.message : "Invalid source URL."
        );
      }

      const { data, error } = await admin
        .from("endpoints")
        .insert({
          seller_id: user.id,
          name,
          description,
          source_url: safeUrl,
          price: rawPrice,
          wallet_address: wallet,
          status: "published"
        })
        .select("id,name,description,price,total_calls,pending_earnings,status,created_at")
        .single();

      if (error || !data) {
        return fail("Endpoint registration failed.", 500);
      }

      return NextResponse.json({
        ok: true,
        endpoint: data,
        gateway_path: `/api/gate?id=${data.id}`
      });
    }

    return fail("Unknown action.");

  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Server error",
      getErrorStatus(error)
    );
  }
}
