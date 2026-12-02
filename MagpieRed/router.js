// router.js – client-side routing & page templates

const BRAND = '<span class="brand">Magpie.<span>Red</span></span>';

function renderServices() {
  return `
    <section class="services" aria-labelledby="services-heading">
      <div class="section-header">
        <h2 id="services-heading"><i class="fa-cogs"></i> Our services</h2>
        <span class="sub">Everything you need</span>
      </div>

      <div class="service-grid">
        <div class="service-card">
          <div class="icon"><i class="fa-globe"></i></div>
          <h3>Web hosting</h3>
          <p>Fast, secure &amp; scalable hosting with 99.9% uptime and 24/7 monitoring.</p>
        </div>
        <div class="service-card">
          <div class="icon"><i class="fa-envelope"></i></div>
          <h3>Mail hosting</h3>
          <p>Professional email with custom domains, spam protection, and easy migration.</p>
        </div>
        <div class="service-card">
          <div class="icon"><i class="fa-headset"></i></div>
          <h3>IT support</h3>
          <p>On‑site &amp; remote support, network setup, and proactive maintenance.</p>
        </div>
        <div class="service-card">
          <div class="icon"><i class="fa-desktop"></i></div>
          <h3>Computer repair</h3>
          <p>Hardware &amp; software repair, virus removal, data recovery, and upgrades.</p>
        </div>
        <div class="service-card">
          <div class="icon"><i class="fa-code"></i></div>
          <h3>Software development</h3>
          <p>Custom apps, integrations, and legacy modernisation — built to scale.</p>
        </div>
        <div class="service-card">
          <div class="icon"><i class="fa-paint-brush"></i></div>
          <h3>Website development</h3>
          <p>Responsive, SEO‑friendly websites from design to deployment &amp; maintenance.</p>
        </div>
        <div class="service-card">
          <div class="icon"><i class="fa-lock"></i></div>
          <h3>Security</h3>
          <p>With accredited qualifications, cybersecurity and protection of you and your data to the highest level.</p>
        </div>
      </div>
    </section>
  `;
}

function pageHeader(icon, title, pill) {
  return `
    <div class="page-header">
      <h1 class="page-title"><i class="${icon}"></i> ${title}</h1>
      ${pill ? `<span class="page-pill">${pill}</span>` : ''}
    </div>
  `;
}

const pages = {
  home: {
    title: 'IT support, computer repair & web services',
    html: `
    <section class="hero">
      <div class="hero-text">
        <ul class="tags">
          <li class="tag"><i class="fa-bolt"></i>IT</li>
          <li class="tag"><i class="fa-desktop"></i>MSP</li>
          <li class="tag"><i class="fa-wrench"></i>Repair</li>
          <li class="tag"><i class="fa-code"></i>Development</li>
        </ul>

        <h1>Swooping in<br> for all your tech needs</h1>
        <p>From hosting to development to repair — we deliver reliable, secure, and fast IT services tailored to your needs.</p>
        <p>Whether you need ongoing support, have a specific project, or just need your tech working again, ${BRAND} is here for you!</p>
        <div class="hero-cta">
          <a href="?page=contact" data-page="contact" class="btn-primary"><i class="fa-rocket"></i> Get started</a>
          <a href="tel:+61487178768" class="btn-outline btn-light"><i class="fa-phone-alt"></i> 0487 178 768</a>
        </div>
      </div>
      <div class="hero-image">
        <img src="MagpieRed/code-1600.jpg"
             srcset="MagpieRed/code-800.jpg 800w, MagpieRed/code-1600.jpg 1600w"
             sizes="(max-width: 768px) 100vw, 600px"
             width="1600" height="1200"
             alt="Code on a computer screen">
      </div>
    </section>

    <div class="feature-row">
      <div class="item"><i class="fa-map-pin"></i><div><strong>Australia wide</strong> <span>service area</span></div></div>
      <div class="item"><i class="fa-headset"></i><div><strong>Remote &amp; on‑site</strong> <span>support</span></div></div>
      <div class="item"><i class="fa-shield-halved"></i><div><strong>Security first</strong> <span>your data stays yours</span></div></div>
      <div class="item"><i class="fa-people-group"></i><div><strong>Co‑op bound</strong> <span>worker‑owned future</span></div></div>
    </div>

    ${renderServices()}

    <section class="coop-callout" aria-labelledby="coop-heading">
      <i class="fa-hand-holding-heart"></i>
      <div>
        <h2 id="coop-heading">An IT business built to be owned by its workers</h2>
        <p>${BRAND} is starting small with a clear plan: grow sustainably, then become a registered worker co‑operative, so the people doing the work and the clients they serve both have a real voice.</p>
        <a href="?page=plan" data-page="plan" class="text-link">Read our plan <i class="fa-arrow-right"></i></a>
      </div>
    </section>
  `
  },

  plan: {
    title: 'Our plan',
    html: `
    <section class="plan-section">
      ${pageHeader('fa-sitemap', 'Magpie.Red Plan', 'co‑operative roadmap')}

      <p class="lead">For too long the IT sector has been dominated by individual providers with only one focus: money.</p>
      <p class="lead">${BRAND} is doing things differently. We are bringing democracy and client and worker voices together, to create IT solutions that are better for everyone and enable the best outcomes for clients and workers alike.</p>

      <h2><i class="fa-route"></i> Road Map</h2>

      <div class="plan-card">
        <span class="phase-badge">Phase 1</span>
        <h3><i class="fa-file-signature"></i> Foundation &amp; Establishment</h3>
        <ul>
          <li><strong>Initial Registration:</strong> Sole trader ABN.</li>
          <li>Establish legal &amp; operational foundation.</li>
        </ul>
      </div>

      <div class="plan-card">
        <span class="phase-badge">Phase 2</span>
        <h3><i class="fa-chart-line"></i> Growth &amp; Stabilisation</h3>
        <ul>
          <li><strong>Build client base &amp; reputation</strong> — deliver services, earn trust.</li>
          <li><strong>Sustainable income:</strong> transition from investment to financial stability.</li>
        </ul>
      </div>

      <div class="plan-card">
        <span class="phase-badge">Phase 3</span>
        <h3><i class="fa-user-plus"></i> Scaling &amp; Employment</h3>
        <ul>
          <li><strong>Grow the business:</strong> marketing, expand services, larger clients.</li>
          <li><strong>Hire employees</strong> when practical &amp; sustainable — transforms into multi‑person org.</li>
        </ul>
      </div>

      <div class="plan-card">
        <span class="phase-badge">Phase 4</span>
        <h3><i class="fa-hand-holding-heart"></i> Transition to Co‑operative</h3>
        <ul>
          <li><strong>Critical mass (5 employees)</strong> — trigger point for co‑op conversion.</li>
          <li><strong>Register as a Co‑operative</strong> under Co‑operatives National Law (CNL).</li>
        </ul>
        <div class="coop-steps">
          <p class="coop-steps-title"><i class="fa-gavel"></i> Steps under CNL:</p>
          <ol>
            <li><strong>Draft Rules:</strong> governance, active membership, democratic process, board role.</li>
            <li><strong>Pre‑approval:</strong> submit rules &amp; proposed name (include “Co‑operative” &amp; “Limited”) to registrar.</li>
            <li><strong>Formation Meeting:</strong> at least 5 founding members approve rules &amp; transition.</li>
            <li><strong>Application to Register:</strong> lodge application, deregister previous entity.</li>
          </ol>
        </div>
      </div>

      <blockquote class="plan-quote">
        <p><i class="fa-quote-left"></i> From sole trader to co‑operative — a democratic, values‑driven future.</p>
      </blockquote>
    </section>
  `
  },

  values: {
    title: 'Our values',
    html: `
    <section class="plan-section">
      ${pageHeader('fa-heart', 'Our Values', 'Values')}
      <p class="lead">Delivering computer &amp; technology services across Australia — built on equity, service, democracy, and security.</p>

      <div class="values-grid">
        <div class="value-item"><i class="fa-scale-balanced"></i><h2>Equity &amp; Fairness</h2><p>Fair dealings with clients &amp; employees, aligned with the co‑operative model.</p></div>
        <div class="value-item"><i class="fa-handshake"></i><h2>Service</h2><p>Exceptional, reliable, client‑focused service — our key differentiator.</p></div>
        <div class="value-item"><i class="fa-people-group"></i><h2>Democracy</h2><p>Employees and clients alike have a voice in our business, foundational to the future co‑op.</p></div>
        <div class="value-item"><i class="fa-shield-halved"></i><h2>Security</h2><p>Highest standards to protect client data and systems.</p></div>
        <div class="value-item"><i class="fa-user-secret"></i><h2>Privacy</h2><p>In the modern era, every tech company is trying to steal your data. At ${BRAND} we strive to ensure your data remains private and controlled by you.</p></div>
      </div>
    </section>
  `
  },

  services: {
    title: 'Services',
    html: renderServices()
  },

  support: {
    title: 'Support',
    html: `
    <section class="page-section">
      ${pageHeader('fa-headset', 'Support')}
      <p class="lead">We're here to help. Reach out anytime.</p>
      <ul class="contact-card">
        <li><i class="fa-phone"></i> <a href="tel:+61487178768">(+61) 0487 178 768</a></li>
        <li><i class="fa-envelope"></i> <a href="mailto:schmilly@proton.me">schmilly@proton.me</a></li>
      </ul>
    </section>
  `
  },

  contact: {
    title: 'Contact',
    html: `
    <section class="page-section">
      ${pageHeader('fa-paper-plane', 'Contact')}
      <p class="lead">Let's talk about your IT needs.</p>
      <ul class="contact-card">
        <li><i class="fa-map-pin"></i> Australia wide</li>
        <li><i class="fa-envelope"></i> <a href="mailto:schmilly@proton.me">schmilly@proton.me</a></li>
        <li><i class="fa-phone"></i> <a href="tel:+61487178768">(+61) 0487 178 768</a></li>
      </ul>
    </section>
  `
  }
};

function currentPage() {
  return new URLSearchParams(window.location.search).get('page') || 'home';
}

// mode: 'push' (link click), 'replace' (first load), 'none' (back/forward)
function navigate(page, mode = 'push') {
  const content = document.getElementById('page-content');
  const entry = pages[page];

  content.innerHTML = entry ? entry.html : '<h1 class="page-title not-found">Page not found</h1>';
  document.title = `Magpie.Red · ${entry ? entry.title : 'Page not found'}`;
  renderIcons(content);

  document.querySelectorAll('.nav-links a[data-page]').forEach(link => {
    const active = link.dataset.page === page;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  // highlight "About Us" when one of its pages is open
  document.querySelector('.dropdown-toggle')
    .classList.toggle('active', page === 'plan' || page === 'values');

  const url = page === 'home' ? window.location.pathname : `?page=${page}`;
  if (mode === 'push') history.pushState({ page }, '', url);
  else if (mode === 'replace') history.replaceState({ page }, '', url);
}

// in-site link clicks (let ctrl/cmd/shift/middle clicks open new tabs normally)
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[data-page]');
  if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  closeDropdown();
  navigate(link.dataset.page);
  window.scrollTo(0, 0);
  // move focus to the new content for keyboard and screen reader users
  document.getElementById('page-content').focus({ preventScroll: true });
});

// back / forward
window.addEventListener('popstate', () => navigate(currentPage(), 'none'));

// About Us dropdown: works with click, keyboard and hover
const dropdown = document.querySelector('.dropdown');
const toggle = dropdown.querySelector('.dropdown-toggle');

function closeDropdown() {
  dropdown.classList.remove('open');
  toggle.setAttribute('aria-expanded', 'false');
}

toggle.addEventListener('click', () => {
  const open = !dropdown.classList.contains('open');
  dropdown.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
});

dropdown.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeDropdown(); toggle.focus(); }
});

document.addEventListener('click', (e) => {
  if (!dropdown.contains(e.target)) closeDropdown();
});

dropdown.addEventListener('focusout', (e) => {
  if (!dropdown.contains(e.relatedTarget)) closeDropdown();
});

// initial load
renderIcons(document);
navigate(currentPage(), 'replace');
