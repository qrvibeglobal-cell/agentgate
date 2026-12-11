
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { accountRequest } from "@/lib/client-api";

type DashboardData = {
  user: {
    email?: string;
  };
  profile: {
    balance: number | string;
    pending_earnings: number | string;
    api_key_prefix: string | null;
    status: string;
  };
  buyerLogs: Array<{
    id: string;
    endpoint_name: string;
    amount: number | string;
    created_at: string;
    status: string;
  }>;
};

const money = (value: number | string) =>
  Number(value).toFixed(3);

export default function DashboardPage() {
  const router = useRouter();

  const [data, setData] = useState<DashboardData | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const testChargeEnabled =
    process.env.NEXT_PUBLIC_ENABLE_TEST_CHARGE === "true";

  async function loadDashboard() {
    setLoading(true);
    setError("");

    try {
      const supabase = getSupabase();
      const { data: sessionData } = await supabase.auth.getSession();

      if (!sessionData.session) {
        router.replace("/auth");
        return;
      }

      const result = await accountRequest();

      setData(result);

      if (!result.profile.api_key_prefix) {
        const keyResult = await accountRequest({
          action: "issue_key",
          rotate: false
        });

        if (keyResult.apiKey) {
          setApiKey(keyResult.apiKey);
          setMessage("Your first API key has been created. Copy and save it now.");
          setData({
            ...result,
            profile: {
              ...result.profile,
              api_key_prefix: keyResult.prefix
            }
          });
        }
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : "Loading failed.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  async function copyKey() {
    if (!apiKey) return;

    try {
      await navigator.clipboard.writeText(apiKey);
      setMessage("API key copied to clipboard.");
    } catch {
      setError("Copy failed. Please select the key manually.");
    }
  }

  async function rotateKey() {
    if (
      !window.confirm(
        "Rotate your API key? Your previous key will stop working immediately."
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const result = await accountRequest({
        action: "issue_key",
        rotate: true
      });

      setApiKey(result.apiKey);

      setData((previous) =>
        previous
          ? {
              ...previous,
              profile: {
                ...previous.profile,
                api_key_prefix: result.prefix
              }
            }
          : previous
      );

      setMessage("New API key created. Save it now.");

    } catch (err) {
      setError(err instanceof Error ? err.message : "Key rotation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function testCharge() {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      await accountRequest({
        action: "test_charge"
      });

      await loadDashboard();
      setMessage("$10.00 test credits added successfully.");

    } catch (err) {
      setError(err instanceof Error ? err.message : "Test charge failed.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await getSupabase().auth.signOut();
    router.push("/");
  }

  if (loading) {
    return <main className="loading-screen">Loading AgentGate...</main>;
  }

  if (!data) {
    return (
      <main className="loading-screen">
        {error || "Unable to load your account."}
        <Link href="/auth" className="text-link">Log in</Link>
      </main>
    );
  }

  return (
    <main className="dashboard-shell">

      <aside className="sidebar">
        <Link href="/" className="brand">
          <span className="brand-symbol">A</span>
          AGENTGATE
        </Link>

        <div className="sidebar-label">WORKSPACE</div>

        <Link href="/dashboard" className="sidebar-link selected">
          ◈ &nbsp; Overview
        </Link>

        <Link href="/seller" className="sidebar-link">
          ◈ &nbsp; Provider Studio
        </Link>

        <Link href="/#marketplace" className="sidebar-link">
          ◈ &nbsp; Marketplace
        </Link>

        <div className="sidebar-bottom">
          <span className="user-small">
            {data.user.email}
          </span>
          <button onClick={logout} className="sidebar-link logout-button">
            ↪ &nbsp; Sign out
          </button>
        </div>
      </aside>


      <section className="dashboard-main">

        <header className="dashboard-header">
          <div>
            <div className="eyebrow">BUYER WORKSPACE</div>
            <h1>Overview</h1>
          </div>

          <div className="header-email">
            {data.user.email}
          </div>
        </header>

        {message && (
          <div className="alert alert-success">{message}</div>
        )}

        {error && (
          <div className="alert alert-error">{error}</div>
        )}


        <div className="dashboard-stats">

          <article className="stat-card stat-card-main">
            <span className="stat-label">AVAILABLE BALANCE</span>
            <strong>${money(data.profile.balance)}</strong>
            <span className="stat-caption">USD-denominated test credits</span>
          </article>

          <article className="stat-card">
            <span className="stat-label">API REQUESTS</span>
            <strong>{data.buyerLogs.length}</strong>
            <span className="stat-caption">Recent recorded transactions</span>
          </article>

          <article className="stat-card">
            <span className="stat-label">ACCOUNT STATUS</span>
            <strong className="status-text">{data.profile.status}</strong>
            <span className="stat-caption">AgentGate account</span>
          </article>

        </div>


        <section className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">AUTHENTICATION</div>
              <h2>Your API Key</h2>
            </div>
            <span className="status-label">
              <span className="live-dot" /> SECURE
            </span>
          </div>

          <p className="panel-description">
            Use this key to authenticate requests to any AgentGate endpoint.
          </p>

          <div className="api-key-box">
            <code>
              {apiKey || (
                data.profile.api_key_prefix
                  ? data.profile.api_key_prefix + "••••••••••••••"
                  : "No API key generated"
              )}
            </code>

            {apiKey && (
              <button className="button button-outline" onClick={copyKey}>
                Copy Key
              </button>
            )}
          </div>

          <div className="key-actions">
            <span className="small-note">
              {apiKey
                ? "Full key is displayed only once."
                : "The full key cannot be retrieved after leaving this page."}
            </span>

            <button
              className="text-link"
              onClick={rotateKey}
              disabled={busy}
            >
              Generate / Rotate Key →
            </button>
          </div>

          <div className="code-example">
            <span className="code-label">REQUEST HEADER</span>
            <code>x-api-key: YOUR_AGENTGATE_API_KEY</code>
          </div>
        </section>


        <section className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">FUND YOUR ACCOUNT</div>
              <h2>Add Credits</h2>
            </div>
          </div>

          <div className="credit-grid">

            <div className="credit-option">
              <div className="credit-icon">↗</div>
              <h3>USDC Payments</h3>
              <p>
                Continue to the payment provider.
                Production payment verification is not connected yet.
              </p>

              <a
                className="button button-outline button-full"
                href="https://nowpayments.io"
                target="_blank"
                rel="noreferrer"
              >
                Open NOWPayments →
              </a>
            </div>

            <div className="credit-option">
              <div className="credit-icon">＋</div>
              <h3>Test Credits</h3>
              <p>
                Add $10.00 of development credits to test
                the AgentGate micropayment gateway.
              </p>

              <button
                className="button button-primary button-full"
                onClick={testCharge}
                disabled={busy || !testChargeEnabled}
              >
                {busy ? "Processing..." : "Test Charge (+$10.00)"}
              </button>

              {!testChargeEnabled && (
                <span className="small-note">
                  Enable the development test flag in Vercel first.
                </span>
              )}
            </div>

          </div>
        </section>


        <section className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">TRANSACTION HISTORY</div>
              <h2>Recent API Usage</h2>
            </div>
          </div>

          {data.buyerLogs.length === 0 ? (
            <div className="empty-state compact">
              <p>No API transactions yet.</p>
              <Link href="/#marketplace" className="text-link">
                Explore the marketplace →
              </Link>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>API / SERVICE</th>
                    <th>DATE</th>
                    <th>STATUS</th>
                    <th>AMOUNT</th>
                  </tr>
                </thead>

                <tbody>
                  {data.buyerLogs.map((log) => (
                    <tr key={log.id}>
                      <td>{log.endpoint_name}</td>
                      <td>
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td>
                        <span className="status-label">
                          {log.status}
                        </span>
                      </td>
                      <td className="amount-negative">
                        -${money(log.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

      </section>

    </main>
  );
}
