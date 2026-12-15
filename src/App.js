import React, { useState, useEffect, useMemo } from 'react';
import './App.css';
import Chat from './Chat';

function App() {
  const [currentText, setCurrentText] = useState('');
  const fullText = 'ButteredBothSides';
  const [textIndex, setTextIndex] = useState(0);
  const [isChatModalOpen, setIsChatModalOpen] = useState(false);
  const [hasOpenedChat, setHasOpenedChat] = useState(false);

  const openChat = () => {
    setHasOpenedChat(true);
    setIsChatModalOpen(true);
  };

  const showPrivacy = () => {
    setIsChatModalOpen(false);
    requestAnimationFrame(() => {
      document.getElementById('privacy')?.scrollIntoView({ behavior: 'smooth' });
    });
  };

  const shapes = useMemo(
    () =>
      [...Array(24)].map((_, i) => ({
        left: `${(i * 17 + 7) % 100}%`,
        delay: `${(i * 0.7) % 4}s`,
        duration: `${4 + (i % 5)}s`,
      })),
    []
  );

  useEffect(() => {
    if (textIndex < fullText.length) {
      const timeout = setTimeout(() => {
        setCurrentText((prev) => prev + fullText[textIndex]);
        setTextIndex((prev) => prev + 1);
      }, 120);
      return () => clearTimeout(timeout);
    }
  }, [textIndex, fullText]);

  useEffect(() => {
    if (!isChatModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsChatModalOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isChatModalOpen]);

  return (
    <div className="App">
      <div className="grid-overlay" aria-hidden="true" />
      <div className="scanline" aria-hidden="true" />

      <div className="background-animation" aria-hidden="true">
        <div className="floating-shapes">
          {shapes.map((shape, i) => (
            <div
              key={i}
              className={`shape shape-${i % 4}`}
              style={{
                left: shape.left,
                animationDelay: shape.delay,
                animationDuration: shape.duration,
              }}
            />
          ))}
        </div>
      </div>

      <main className="page">
        <header className="hero">
          <div className="brand-mark">
            <span className="brand-bracket">&lt;</span>
            <span className="brand-icon">◈</span>
            <span className="brand-bracket">/&gt;</span>
          </div>

          <p className="tagline">web &amp; software development</p>

          <h1 className="domain-title">
            {currentText}
            <span className="cursor">▌</span>
          </h1>

          <div className="hero-actions">
            <div className="status-badge">
              <span className="status-dot status-dot-active" />
              <span className="status-label">status:</span>
              <span className="status-value">taking on select projects</span>
            </div>

            <button onClick={openChat} className="hero-cta">
              Start a project chat
            </button>
          </div>
        </header>

        <section className="intro-card">
          <p>
            We&apos;re a small, founder-led studio in Johannesburg that builds software for real businesses —
            including our own. We specialise in custom web applications, point-of-sale systems,
            back-office tools, and platforms that handle the messy bits: accounts, documents,
            payments, and offline operation.
          </p>
          <p>
            If you need something built properly, with care and an understanding of how businesses
            actually work, let&apos;s chat.
          </p>
        </section>

        <section className="work-section">
          <h2 className="section-heading">
            <span className="section-prompt">&gt;_</span>
            Work
          </h2>

          <div className="case-study">
            <h3 className="case-study-title">
              <a href="https://cognipos.com" target="_blank" rel="noopener noreferrer">
                CogniPOS
              </a>
            </h3>
            <p className="case-study-subtitle">
              Point-of-sale &amp; back-office system for retail
            </p>
            <p>
              <strong>The problem:</strong> Running a retail business means juggling a till, stock, suppliers,
              staff shifts, lay-bys, loyalty programmes, and house accounts — often with patchy internet.
              Most POS systems are either too rigid, too expensive, or fall over when the connection drops.
            </p>
            <p>
              <strong>What we built:</strong> A full retail management system shaped in a live retail environment.
              Multi-till checkout with offline selling, stock management, supplier orders, shift and Z reports,
              lay-by handling, loyalty points, house accounts, and a ShopAssist phone app for on-the-floor stock checks.
              It works when the internet doesn&apos;t.
            </p>
            <p className="case-study-stack">
              <span className="stack-label">Stack:</span> React · Node.js · PostgreSQL · Electron · Offline-first architecture
            </p>
          </div>

          <div className="case-study">
            <h3 className="case-study-title">
              <a href="https://collectivecause.org" target="_blank" rel="noopener noreferrer">
                Collective Cause
              </a>
            </h3>
            <p className="case-study-subtitle">
              Evidence-backed municipal billing-dispute platform
            </p>
            <p>
              <strong>The problem:</strong> Municipal billing disputes in South Africa are common, stressful,
              and hard to navigate. Residents need a way to submit disputes with proper evidence, and reviewers
              need a workflow that respects POPIA and handles sensitive documents securely.
            </p>
            <p>
              <strong>What we built:</strong> A platform for members to create dispute cases with a multi-step form,
              upload PDF bills with automatic data extraction, and provide supporting evidence. A reviewer workflow
              with role-based access, POPIA-compliant consent handling, and secure document management. Clear,
              transparent, and built for South African municipal realities.
            </p>
            <p className="case-study-stack">
              <span className="stack-label">Stack:</span> React · Node.js · PostgreSQL · PDF parsing · Secure document handling
            </p>
          </div>
        </section>

        <section className="services-section">
          <h2 className="section-heading">
            <span className="section-prompt">&gt;_</span>
            Services
          </h2>

          <div className="services-grid">
            <div className="service-card">
              <div className="service-icon">🌐</div>
              <h3 className="service-title">Websites &amp; Web Apps</h3>
              <p>
                Marketing sites, web applications, member portals. Responsive, fast, and built to convert or serve.
              </p>
            </div>

            <div className="service-card">
              <div className="service-icon">🏪</div>
              <h3 className="service-title">Custom Business Systems</h3>
              <p>
                Point-of-sale, stock management, back-office tools. Built for how your business actually works.
              </p>
            </div>

            <div className="service-card">
              <div className="service-icon">📄</div>
              <h3 className="service-title">Platforms &amp; Data Handling</h3>
              <p>
                User accounts, multi-step forms, document uploads, PDF parsing, secure data handling, POPIA compliance.
              </p>
            </div>

            <div className="service-card">
              <div className="service-icon">🛠️</div>
              <h3 className="service-title">Care &amp; Hosting</h3>
              <p>
                Ongoing maintenance, feature additions, hosting management, and support. We stick around.
              </p>
            </div>
          </div>
        </section>

        <section className="about-section">
          <h2 className="section-heading">
            <span className="section-prompt">&gt;_</span>
            About
          </h2>
          <p>
            Buttered Both Sides is a small, founder-led software studio in Johannesburg. We build the tools we run
            our own businesses on, which means we understand what it takes to make software that actually works in
            the real world. If you need something built with care and an understanding of the trade-offs, we&apos;d
            love to hear from you.
          </p>
        </section>

        <div className="tech-strip">
          <div className="tech-item">
            <span className="tech-key">stack</span>
            <span className="tech-val">react · node · cloud</span>
          </div>
          <div className="tech-item">
            <span className="tech-key">mode</span>
            <span className="tech-val">build mode: ON</span>
          </div>
          <div className="tech-item">
            <span className="tech-key">uptime</span>
            <span className="tech-val">100% caffeinated</span>
          </div>
        </div>

        <section className="contact-section" id="contact">
          <div className="form-header">
            <span className="form-prompt">&gt;_</span>
            <h2>Get in Touch</h2>
          </div>

          <p className="form-intro">
            Ready to talk about your project? Have a quick chat with our project interviewer, or
            email us directly at{' '}
            <a href="mailto:hello@butteredbothsides.com">hello@butteredbothsides.com</a>
          </p>

          <button onClick={openChat} className="hero-cta contact-cta">
            Start a project chat
          </button>
        </section>

        <section className="privacy-section" id="privacy">
          <h3 className="privacy-heading">Privacy &amp; Data</h3>
          <p>
            When you chat with us, we collect your name, email, phone (optional), company (optional),
            and your project details. We use this information to understand your project and follow up
            with you personally.
          </p>
          <p>
            Your chat is processed by our AI provider, xAI. According to their{' '}
            <a href="https://x.ai/legal/privacy-policy" target="_blank" rel="noopener noreferrer">
              privacy policy
            </a>
            , they don&apos;t train models on API data and retain it for 30 days for abuse prevention.
          </p>
          <p>
            Nothing is sent to Nico until you tick the consent box and press &quot;Send to Nico&quot;. The
            website doesn&apos;t store your chat: the brief and transcript go only to Nico&apos;s inbox and
            our private project-intake system. To stop abuse, we also keep your IP address and a chat
            counter in a rate-limiting service for up to a day.
          </p>
          <p>
            We keep your brief only for as long as we need it to discuss and deliver your project.
            Your information is handled in line with POPIA. To see, correct or delete it, email{' '}
            <a href="mailto:hello@butteredbothsides.com">hello@butteredbothsides.com</a>.
          </p>
        </section>

        <footer className="footer">
          <a href="mailto:hello@butteredbothsides.com" className="footer-link">
            hello@butteredbothsides.com
          </a>
          <span className="footer-divider">·</span>
          <span className="footer-copy">© {new Date().getFullYear()} Buttered Both Sides</span>
        </footer>
      </main>

      {/* Chat Modal */}
      {hasOpenedChat && (
        <div
          className="chat-modal-overlay"
          hidden={!isChatModalOpen}
          onClick={() => setIsChatModalOpen(false)}
        >
          <div
            className="chat-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Project chat"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="chat-modal-close"
              onClick={() => setIsChatModalOpen(false)}
              aria-label="Close chat"
            >
              <span>✕</span>
            </button>
            
            <div className="chat-modal-header">
              <div className="form-header">
                <span className="form-prompt">&gt;_</span>
                <h2>Tell us about your project</h2>
              </div>
              <p className="form-intro">
                Chat with our AI project interviewer. It&apos;ll ask a few questions to understand what
                you&apos;re building, then pass the details to Nico (founder) for a personal follow-up.
              </p>
            </div>

            <div className="chat-modal-content">
              <Chat active={isChatModalOpen} onShowPrivacy={showPrivacy} />
            </div>

            <div className="chat-modal-footer">
              <p className="fallback-contact">
                Prefer email?{' '}
                <a href="mailto:hello@butteredbothsides.com">hello@butteredbothsides.com</a>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
