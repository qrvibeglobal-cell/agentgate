
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { accountRequest } from "@/lib/client-api";

type Endpoint = {
  id: string;
  name: string;
  description: string;
  price: number | string;
  wallet_address: string;
  status: string;
  total_calls: number;
  pending_earnings: number | string;
};

type SellerData = {
  user: {
    email?: string;
  };
  profile: {
    balance: number | string;
    pending_earnings: number | string;
  };
  endpoints: Endpoint[];
  sellerLogs: Array<{
    id: string;
    endpoint_name: string;
    amount: number | string;
    seller_amount: number | string;
    created_at: string;
    status: string;
  }>;
};

const money = (value: number | string) =>
  Number(value).toFixed(3);

export default function SellerPage() {
  const router = useRouter();

  const [data, setData] = useState<SellerData | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [price, setPrice] = useState("0.005");
  const [wallet, setWallet] = useState("");

  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true);
    setError("");

    try {
      const supabase = getSupabase();
      const { data: session } = await supabase.auth.getSession();

      if (!session.session) {
        router.replace("/auth");
        return;
      }

      const result = await accountRequest();
      setData(result);

    } catch (err) {
      setError(err instanceof Error ? err.message : "Loading failed.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createEndpoint(e: React.FormEvent) {
    e.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const result = await accountRequest({
        action: "create_endpoint",
        name,
        description,
        source_url: sourceUrl,
        price,
        wallet_address: wallet
      });

      setName("");
      setDescription("");
      setSourceUrl("");
      setPrice("0.005");
      setWallet("");

      await load();

      if (result.endpoint?.id) {
        const gateway =
          window.location.origin +
          "/api/gate?id=" +
          result.endpoint.id;

        try {
          await navigator.clipboard.writeText(gateway);
          setMessage("Endpoint published. Gateway URL copied to clipboard.");
        } catch {
          setMessage(
            "Endpoint published successfully. Copy the Gateway URL from your endpoint list."
          );
        }
      } else {
        setMessage("Endpoint published successfully.");
      }

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Endpoint creation failed."
      );
    } finally {
      setBusy(false);
    }
  }

  async function copyGateway(id: string) {
    const gateway =
      window.location.origin + "/api/gate?id=" + id;

    try {
      await navigator.clipboard.writeText(gateway);
      setMessage("Gateway URL copied.");
    } catch {
      setError("Could not copy the gateway URL.");
    }
  }

  async function logout() {
    await getSupabase().auth.signOut();
    router.push("/");
  }

  if (loading) {
    return <main className="loading-screen">Loading Provider Studio...</main>;
  }

  if (!data) {
    return (
      <main className="loading-screen">
        {error || "Unable to load provider account."}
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

        <div className="sidebar-label">PROVIDER WORKSPACE</div>

        <Link href="/dashboard" className="sidebar-link">
          ◈ &nbsp; Buyer Dashboard
        </Link>

        <Link href="/seller" className="sidebar-link selected">
          ◈ &nbsp; Provider Studio
        </Link>

        <Link href="/#marketplace" className="sidebar-link">
          ◈ &nbsp; Marketplace
        </Link>

        <div className="sidebar-bottom">
          <span className="user-small">{data.user.email}</span>
          <button onClick={logout} className="sidebar-link logout-button">
            ↪ &nbsp; Sign out
          </button>
        </div>
      </aside>


      <section className="dashboard-main">

        <header className="dashboard-header">
          <div>
            <div className="eyebrow">PROVIDER WORKSPACE</div>
            <h1>Provider Studio</h1>
            <p className="panel-description">
              Publish data and monetize API access.
            </p>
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
            <span className="stat-label">UNPAID EARNINGS</span>
            <strong>${money(data.profile.pending_earnings)}</strong>
            <span className="stat-caption">
              Provider earnings pending payout
            </span>
          </article>

          <article className="stat-card">
            <span className="stat-label">PUBLISHED APIS</span>
            <strong>{data.endpoints.length}</strong>
            <span className="stat-caption">Registered endpoints</span>
          </article>

          <article className="stat-card">
            <span className="stat-label">TOTAL REQUESTS</span>
            <strong>
              {data.endpoints.reduce(
                (sum, endpoint) => sum + Number(endpoint.total_calls),
                0
              )}
            </strong>
            <span className="stat-caption">Successful paid requests</span>
          </article>

        </div>


        <section className="dashboard-panel">

          <div className="panel-heading">
            <div>
              <div className="eyebrow">NEW LISTING</div>
              <h2>Register an API</h2>
            </div>
            <span className="status-label">PROVIDER</span>
          </div>

          <p className="panel-description">
            Connect an existing HTTPS JSON or text API and set
            your price per successful request.
          </p>

          <form className="form-stack" onSubmit={createEndpoint}>

            <label>
              API Name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Global Weather API"
                required
                minLength={2}
                maxLength={80}
              />
            </label>

            <label>
              Description
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what data or functionality your API provides..."
                required
                minLength={10}
                maxLength={1000}
                rows={4}
              />
            </label>

            <label>
              Source API URL
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://example.com/api/data"
                required
              />
              <span className="small-note">
                Public HTTPS endpoint returning JSON or text. Redirects are not supported.
              </span>
            </label>

            <div className="form-grid">

              <label>
                Price per Request (USD)
                <input
                  type="number"
                  min="0.000001"
                  max="1000000"
                  step="0.000001"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                />
              </label>

              <label>
                USDC Wallet Address
                <input
                  value={wallet}
                  onChange={(e) => setWallet(e.target.value)}
                  placeholder="0x..."
                  minLength={42}
                  maxLength={42}
                  required
                />
              </label>

            </div>

            <button
              className="button button-primary"
              type="submit"
              disabled={busy}
            >
              {busy ? "Publishing..." : "Publish API →"}
            </button>

          </form>

          <div className="notice-box">
            <strong>Revenue allocation</strong>
            <p>
              85% of each successful payment is credited to your
              pending earnings. AgentGate retains 15%.
            </p>
          </div>

        </section>


        <section className="dashboard-panel">

          <div className="panel-heading">
            <div>
              <div className="eyebrow">YOUR INVENTORY</div>
              <h2>Published Endpoints</h2>
            </div>
            <span>{data.endpoints.length} listings</span>
          </div>

          {data.endpoints.length === 0 ? (
            <div className="empty-state compact">
              <p>You haven't registered any APIs yet.</p>
            </div>
          ) : (
            <div className="endpoint-manage-list">

              {data.endpoints.map((endpoint) => {
                const gateway =
                  window.location.origin +
                  "/api/gate?id=" +
                  endpoint.id;

                return (
                  <article key={endpoint.id} className="managed-endpoint">

                    <div className="managed-endpoint-heading">
                      <div>
                        <span className="status-label">
                          <span className="live-dot" />
                          {endpoint.status}
                        </span>
                        <h3>{endpoint.name}</h3>
                      </div>

                      <strong>${money(endpoint.price)}</strong>
                    </div>

                    <p>{endpoint.description}</p>

                    <div className="endpoint-metrics">
                      <span>
                        {endpoint.total_calls} requests
                      </span>
                      <span>
                        ${money(endpoint.pending_earnings)} earned
                      </span>
                    </div>

                    <div className="gateway-url">
                      <code>{gateway}</code>
                      <button
                        className="button button-outline"
                        onClick={() => copyGateway(endpoint.id)}
                        type="button"
                      >
                        Copy URL
                      </button>
                    </div>

                  </article>
                );
              })}

            </div>
          )}

        </section>


        <section className="dashboard-panel">

          <div className="panel-heading">
            <div>
              <div className="eyebrow">REVENUE HISTORY</div>
              <h2>Recent Sales</h2>
            </div>
          </div>

          {data.sellerLogs.length === 0 ? (
            <div className="empty-state compact">
              <p>No paid requests received yet.</p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ENDPOINT</th>
                    <th>DATE</th>
                    <th>GROSS</th>
                    <th>YOUR 85%</th>
                  </tr>
                </thead>

                <tbody>
                  {data.sellerLogs.map((log) => (
                    <tr key={log.id}>
                      <td>{log.endpoint_name}</td>
                      <td>{new Date(log.created_at).toLocaleString()}</td>
                      <td>${money(log.amount)}</td>
                      <td className="amount-positive">
                        +${money(log.seller_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        </section>

        <p className="small-note footer-note">
          Pending earnings represent accounting records only.
          On-chain transfers and withdrawals are not yet automated.
        </p>

      </section>

    </main>
  );
}
