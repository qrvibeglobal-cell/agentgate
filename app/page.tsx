
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase";

type Endpoint = {
  id: string;
  name: string;
  description: string;
  price: number | string;
  total_calls: number;
};

export default function HomePage() {
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const supabase = getSupabase();

        const { data: sessionData } = await supabase.auth.getSession();
        setIsLoggedIn(!!sessionData.session);

        const { data, error } = await supabase
          .from("endpoint_catalog")
          .select("id,name,description,price,total_calls")
          .order("created_at", { ascending: false })
          .limit(50);

        if (error) throw error;

        setEndpoints(data || []);
      } catch (error) {
        console.error("Catalog loading failed.", error);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const money = (amount: number | string) =>
    Number(amount).toFixed(3);

  return (
    <main className="site-shell">

      <nav className="navbar container">
        <Link href="/" className="brand">
          <span className="brand-symbol">A</span>
          AGENTGATE
        </Link>

        <div className="nav-links">
          <a href="#marketplace">Marketplace</a>
          <a href="#how-it-works">How it works</a>
          <Link href="/seller">Sell an API</Link>
        </div>

        <div className="nav-actions">
          {isLoggedIn ? (
            <Link className="button button-primary" href="/dashboard">
              Dashboard
            </Link>
          ) : (
            <>
              <Link className="button button-ghost" href="/auth">
                Log in
              </Link>
              <Link className="button button-primary" href="/auth">
                Get Started
              </Link>
            </>
          )}
        </div>
      </nav>


      <section className="hero container">
        <div className="eyebrow">
          <span className="live-dot" />
          THE PAYMENT GATEWAY FOR AI AGENTS
        </div>

        <h1>
          Make every API
          <br />
          <span className="gradient-text">accessible to AI.</span>
        </h1>

        <p className="hero-description">
          One API key. One balance. Access thousands of data
          sources and tools with programmable micropayments.
          Built for the next generation of autonomous agents.
        </p>

        <div className="hero-actions">
          <Link href="/auth" className="button button-primary button-large">
            Start Building <span>→</span>
          </Link>

          <a href="#marketplace" className="button button-outline button-large">
            Explore Marketplace
          </a>
        </div>

        <div className="hero-footnote">
          No blockchain required. No subscriptions. Pay only for what you use.
        </div>

        <div className="terminal-card">
          <div className="terminal-top">
            <div className="terminal-dots">
              <span />
              <span />
              <span />
            </div>
            <span>AGENTGATE REQUEST</span>
            <span>LIVE EXAMPLE</span>
          </div>

          <pre>
            <code>
              <span className="code-muted">GET</span>{" "}
              /api/gate?id=YOUR_ENDPOINT_ID{"\n"}
              {"\n"}
              <span className="code-muted">Headers:</span>{"\n"}
              x-api-key: ag_live_your_key{"\n"}
              {"\n"}
              <span className="code-success">200 OK</span>{"\n"}
              {"{"}{"\n"}
              {"  "} "data": "Your requested API data",{"\n"}
              {"  "} "charged": "0.005000"{"\n"}
              {"}"}
            </code>
          </pre>
        </div>
      </section>


      <section className="stats-strip container">
        <div>
          <strong>1</strong>
          <span>Unified API Key</span>
        </div>
        <div>
          <strong>85 / 15</strong>
          <span>Revenue Split</span>
        </div>
        <div>
          <strong>0.005</strong>
          <span>Example Micropayment ($)</span>
        </div>
        <div>
          <strong>API</strong>
          <span>Agent-Native Access</span>
        </div>
      </section>


      <section className="section container" id="how-it-works">
        <div className="section-heading">
          <div className="eyebrow">THE INFRASTRUCTURE</div>
          <h2>One gateway. Infinite possibilities.</h2>
          <p>
            Connect data providers and AI developers through a
            single programmable payment layer.
          </p>
        </div>

        <div className="feature-grid">
          <article className="feature-card">
            <div className="feature-number">01</div>
            <h3>Connect</h3>
            <p>
              Register an API or data source. Receive a unique
              AgentGate endpoint for your service.
            </p>
          </article>

          <article className="feature-card">
            <div className="feature-number">02</div>
            <h3>Authorize</h3>
            <p>
              Developers use a single prepaid API key to access
              participating services.
            </p>
          </article>

          <article className="feature-card">
            <div className="feature-number">03</div>
            <h3>Settle</h3>
            <p>
              Each successful request triggers automatic balance
              settlement and an auditable revenue record.
            </p>
          </article>
        </div>
      </section>


      <section className="section marketplace container" id="marketplace">
        <div className="marketplace-top">
          <div>
            <div className="eyebrow">DISCOVER</div>
            <h2>API Marketplace</h2>
            <p>Explore data and tools available through AgentGate.</p>
          </div>

          <Link href="/seller" className="button button-outline">
            Become a Provider →
          </Link>
        </div>

        {loading ? (
          <div className="empty-state">Loading marketplace...</div>
        ) : endpoints.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">⌘</div>
            <h3>The marketplace is ready.</h3>
            <p>
              No APIs have been published yet.
              Be among the first providers to list your service.
            </p>
            <Link href="/seller" className="text-link">
              Publish your first API →
            </Link>
          </div>
        ) : (
          <div className="endpoint-grid">
            {endpoints.map((item) => (
              <article className="endpoint-card" key={item.id}>
                <div className="endpoint-card-top">
                  <span className="status-label">
                    <span className="live-dot" /> ACTIVE
                  </span>
                  <span className="endpoint-price">
                    ${money(item.price)} / call
                  </span>
                </div>

                <h3>{item.name}</h3>

                <p>{item.description}</p>

                <div className="endpoint-card-bottom">
                  <span>{item.total_calls} requests</span>
                  <span className="text-muted">AgentGate API</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>


      <section className="final-cta container">
        <div className="eyebrow">THE FUTURE IS PROGRAMMABLE</div>
        <h2>Build on top of AgentGate.</h2>
        <p>
          Monetize your data. Connect your agents.
          Create a more accessible internet.
        </p>
        <Link href="/auth" className="button button-primary button-large">
          Create Your Account →
        </Link>
      </section>


      <footer className="footer container">
        <Link href="/" className="brand">
          <span className="brand-symbol">A</span>
          AGENTGATE
        </Link>

        <span>© 2026 AgentGate. All rights reserved.</span>

        <div>
          <Link href="/auth">Account</Link>
          <Link href="/seller">Providers</Link>
        </div>
      </footer>

    </main>
  );
}
