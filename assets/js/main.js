/* =========================================================
   Dohat — shared site logic
   👉 EDIT YOUR CONTACT DETAILS HERE:
   ========================================================= */
const CONFIG = {
  whatsappNumber: "918239474289", // country code + number, no +, no spaces
  whatsappMessage: "Hi Dohat! I'd like to know how you can help me capture and convert more leads.",
  email: "sawai@dohatsolutions.com",
  // ---- PLACEHOLDERS — replace these three values with real links ----
  // While a value is still the placeholder, buttons fall back to a safe default
  // (booking → the contact form, demo video → "How it works", intro video → hidden).
  bookingUrl: "BOOKING_URL",       // calendar link for "Book a 15-min call" buttons
  loomUrl: "LOOM_URL",             // 90-second demo video (UK Lettings page)
  loomIntroUrl: "LOOM_INTRO_URL",  // short founder intro video (UK Lettings page)
  // ---- Vapi voice demo (Services page "Talk to Demo AI") ----
  vapiPublicKey: "b8b89f91-fd21-4a27-aac6-a47748d01092", // Vapi PUBLIC key (safe in browser)
  vapiAssistantId: "ebe5e1c5-2a67-4339-b8f1-1729b4e1c546", // the demo assistant to call
};

function whatsappLink(message) {
  return "https://wa.me/" + CONFIG.whatsappNumber + "?text=" + encodeURIComponent(message);
}

/* ---- Wire up all WhatsApp links ([data-wa]) ---- */
(function wireWhatsApp() {
  document.querySelectorAll("[data-wa]").forEach((el) => {
    const message = el.dataset.package
      ? "Hi Dohat! I’m interested in the " + el.dataset.package + " package."
      : CONFIG.whatsappMessage;
    el.href = whatsappLink(message);
    el.target = "_blank";
    el.rel = "noopener";
  });
  document.querySelectorAll("[data-email]").forEach((el) => {
    el.href = "mailto:" + CONFIG.email + "?subject=" + encodeURIComponent("Discovery Call Request — Dohat");
  });
})();

/* ---- Booking / video links ([data-booking], [data-loom], [data-loom-intro]) ---- */
(function wireLinks() {
  const isSet = (v) => v && !/^[A-Z0-9_]+$/.test(v); // still "BOOKING_URL" etc. = not filled in yet
  const external = (el, url) => { el.href = url; el.target = "_blank"; el.rel = "noopener"; };
  document.querySelectorAll("[data-booking]").forEach((el) => { if (isSet(CONFIG.bookingUrl)) external(el, CONFIG.bookingUrl); });
  document.querySelectorAll("[data-loom]").forEach((el) => { if (isSet(CONFIG.loomUrl)) external(el, CONFIG.loomUrl); else el.textContent = "See how it works"; });
  document.querySelectorAll("[data-loom-intro]").forEach((el) => {
    if (isSet(CONFIG.loomIntroUrl)) external(el, CONFIG.loomIntroUrl); else el.hidden = true;
  });
})();

/* ---- Navbar: scroll state + mobile menu ---- */
(function nav() {
  const nav = document.getElementById("nav");
  if (!nav) return;
  const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 10);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const burger = nav.querySelector(".nav__burger");
  if (!burger) return;

  const setMenuOpen = (open) => {
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", String(open));
  };
  const menu = nav.querySelector(".nav__links");
  const actions = nav.querySelectorAll(".nav__right > a");
  const mobile = window.matchMedia("(max-width: 880px)");
  function placeActions() {
    setMenuOpen(false);
    if (!menu) return;
    if (mobile.matches) menu.append(...actions);
    else burger.before(...actions);
  }
  placeActions();
  mobile.addEventListener("change", placeActions);

  burger.addEventListener("click", () => {
    const opening = !nav.classList.contains("open");
    setMenuOpen(opening);
    if (opening) menu.querySelector("a")?.focus({preventScroll: true});
  });
  document.addEventListener("click", event => {
    if (!nav.contains(event.target)) setMenuOpen(false);
  });
  nav.addEventListener("focusout", event => {
    if (event.relatedTarget && !nav.contains(event.relatedTarget)) setMenuOpen(false);
  });
  nav.querySelectorAll(".nav__links a").forEach((link) =>
    link.addEventListener("click", () => setMenuOpen(false))
  );
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("open")) {
      setMenuOpen(false);
      burger.focus();
    }
  });
})();

/* ---- Scroll reveal (with stagger via data-delay) ---- */
(function reveal() {
  const els = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.01, rootMargin: "0px 0px -40px 0px" }
  );
  document.documentElement.classList.add("motion-ready");
  els.forEach((el) => io.observe(el));
})();

(function enquiries() {
  const form = document.getElementById("leadForm");
  if (!form) return;
  const status = document.getElementById("contactStatus");
  const button = form.querySelector('[type="submit"]');
  const query = new URLSearchParams(location.search);
  const gap = query.get("interest") === "gap-report";
  const selection = query.get("plan");
  const plan = !gap && ["Pilot", "Monthly plan", "Custom build"].includes(selection) ? selection : "";
  const context = document.getElementById("enquiryContext");
  const prefix = gap ? "Certificate gap report requested. " : "";
  if (context && (plan || gap)) {
    context.hidden = false;
    context.textContent = gap
      ? "Leave your contact details. We’ll follow up to discuss your property list and missing certificates."
      : "Selected plan: " + plan;
    if (gap) {
      document.querySelector("#contact summary").textContent = "Request a certificate gap report";
      button.textContent = "Request a gap report";
      form.elements.message.maxLength -= prefix.length;
    }
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = "Sending enquiry…";
    try {
      const enquiry = Object.fromEntries(new FormData(form));
      enquiry.message = prefix + enquiry.message;
      if (enquiry.message.length > 600) throw new Error("Please shorten your message to " + form.elements.message.maxLength + " characters.");
      const res = await fetch("https://backend-for-getxh-automation.onrender.com/api/enquiries", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({...enquiry,plan})});
      if (!res.ok) throw new Error(res.status === 400 ? "Check your name, phone number and email address." : "Could not send. Please try again.");
      form.reset();
      status.textContent = "Enquiry received. Our team will contact you.";
    } catch (error) {status.textContent = error.message;}
    finally {button.disabled = false;}
  });
})();

/* ---- Footer year ---- */
document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

/* ---- Interactive WhatsApp demo (branching, Maya @ Skyline) ---- */
(function demoChat() {
  const body = document.getElementById("demoBody");
  const optsBox = document.getElementById("demoOpts");
  if (!body || !optsBox) return;

  const intro = body.innerHTML;
  const fields = document.querySelectorAll("[data-enquiry-field]");
  const startOpts = [{ t: "Buy", r: "I want to buy" }, { t: "Rent", r: "Looking to rent" }];

  const steps = [
    { bot: "What's your purchase budget?", opts: [{ t: "Under ₹50L", r: "Under ₹50L" }, { t: "₹50L–1Cr", r: "₹50L to 1Cr" }, { t: "₹1Cr+", r: "Above ₹1Cr" }] },
    { bot: "Perfect. When are you planning to move in?", opts: [{ t: "This month", r: "This month" }, { t: "1–3 months", r: "In 1–3 months" }, { t: "Just exploring", r: "Just exploring" }] },
    { bot: "Would you like a site visit this Saturday at 11 AM?", opts: [{ t: "Yes, confirm ✅", r: "Yes, please confirm!" }] },
    { bot: null, tag: "Sample complete · Site visit confirmed", opts: [{ t: "↻ Restart demo", r: "__restart" }] },
  ];

  function addBubble(side, html) {
    const b = document.createElement("div");
    b.className = "bubble bubble--" + side;
    b.style.opacity = "1"; b.style.transform = "none";
    b.innerHTML = html + '<span class="meta">' + (side === "out" ? "now <i>✓✓</i>" : "now") + "</span>";
    body.appendChild(b); body.scrollTop = body.scrollHeight;
  }
  function addTyping() {
    const t = document.createElement("div");
    t.className = "typing"; t.innerHTML = "<span></span><span></span><span></span>";
    body.appendChild(t); body.scrollTop = body.scrollHeight; return t;
  }
  function setOpts(list) {
    optsBox.innerHTML = "";
    list.forEach((o) => { const b = document.createElement("button"); b.textContent = o.t; b.dataset.reply = o.r; optsBox.appendChild(b); });
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let step = 0;
  let renting = false;
  optsBox.addEventListener("click", (e) => {
    const btn = e.target.closest("button"); if (!btn) return;
    const reply = btn.dataset.reply;
    if (reply === "__restart") { body.innerHTML = intro; setOpts(startOpts); fields.forEach(field => field.textContent = "\u2014"); step = 0; optsBox.querySelector("button").focus({ preventScroll: true }); return; }
    if (!step) renting = reply === "Looking to rent";
    if (fields[step]) fields[step].textContent = [renting ? "Rent" : "Buy", btn.textContent, btn.textContent, "Saturday, 11 AM"][step];
    addBubble("out", reply);
    optsBox.innerHTML = "";
    const cur = renting && !step
      ? { bot: "What monthly rent are you comfortable with?", opts: [{ t: "Under ₹20,000", r: "Under ₹20,000 per month" }, { t: "₹20,000–35,000", r: "₹20,000 to ₹35,000 per month" }, { t: "₹35,000+", r: "Above ₹35,000 per month" }] }
      : steps[step];
    const t = addTyping();
    setTimeout(() => {
      t.remove();
      if (cur.bot) addBubble("in", cur.bot);
      if (cur.tag) { const d = document.createElement("div"); d.className = "bubble bubble--tag"; d.style.opacity = "1"; d.style.transform = "none"; d.textContent = cur.tag; body.appendChild(d); body.scrollTop = body.scrollHeight; }
      if (cur.opts) {
        setOpts(cur.opts);
        optsBox.querySelector("button")?.focus({ preventScroll: true });
      }
      step++;
    }, reduceMotion.matches ? 0 : 650);
  });
})();

/* ---- Vapi voice demo ("Talk to Demo AI" on Services) ---- */
(function vapiDemo() {
  const btn = document.getElementById("vapiDemoBtn");
  if (!btn) return;

  const label = btn.querySelector(".vapi-btn__label");
  const note = document.getElementById("vapiDemoNote");
  const setLabel = (t) => { if (label) label.textContent = t; };
  const setNote = (t) => { if (note) note.textContent = t; };

  // If keys aren't configured yet, leave a graceful, non-broken button.
  if (!CONFIG.vapiPublicKey || !CONFIG.vapiAssistantId) {
    btn.disabled = true;
    setNote("Live demo coming soon — meanwhile, book a free call to see it in action.");
    return;
  }

  let vapi = null;       // the Vapi SDK instance
  let sdkPromise = null; // cached loader so we only fetch the SDK once
  let active = false;    // is a call currently running

  // Lazy-load the Vapi Web SDK from CDN on first click.
  function loadSdk() {
    if (sdkPromise) return sdkPromise;
    sdkPromise = import("https://esm.sh/@vapi-ai/web@2.3.8")
      .then((mod) => (mod && mod.default) || mod)
      .catch((err) => { sdkPromise = null; throw err; });
    return sdkPromise;
  }

  function wireEvents() {
    vapi.on("call-start", () => {
      active = true;
      btn.disabled = false;
      btn.classList.remove("is-connecting");
      btn.classList.add("is-active");
      setLabel("End demo");
      setNote("You're live with the AI — ask it anything. Tap to end.");
    });
    vapi.on("call-end", () => {
      active = false;
      btn.disabled = false;
      btn.classList.remove("is-active", "is-connecting");
      setLabel("Talk to Demo AI");
      setNote("Thanks for trying it! Tap to talk again, or book a free call to get your own.");
    });
    vapi.on("error", (e) => {
      console.error("Vapi error:", e);
      active = false;
      btn.disabled = false;
      btn.classList.remove("is-active", "is-connecting");
      setLabel("Talk to Demo AI");
      setNote("Couldn't start the demo — check your mic permission and try again.");
    });
  }

  btn.addEventListener("click", async () => {
    // Stop an active call.
    if (active && vapi) { vapi.stop(); return; }

    btn.disabled = true;
    btn.classList.add("is-connecting");
    setLabel("Connecting…");
    setNote("Starting the demo — please allow microphone access.");
    try {
      const Vapi = await loadSdk();
      if (!vapi) { vapi = new Vapi(CONFIG.vapiPublicKey); wireEvents(); }
      await vapi.start(CONFIG.vapiAssistantId);
    } catch (err) {
      console.error("Vapi start failed:", err);
      btn.disabled = false;
      btn.classList.remove("is-connecting");
      setLabel("Talk to Demo AI");
      setNote("Couldn't load the demo right now. Please try again, or book a free call.");
    }
  });
})();
     

/* ---- Homepage workflow preview ---- */
(function workflowPreview() {
  const preview = document.getElementById("workflow-preview");
  if (!preview) return;
  const buttons = Array.from(preview.querySelectorAll("button[aria-controls]"));
  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      buttons.forEach((option) => {
        const selected = option === button;
        option.setAttribute("aria-pressed", String(selected));
        document.getElementById(option.getAttribute("aria-controls")).hidden = !selected;
      });
    });
  });
})();

function openLinkedEnquiry() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('details.foot-enquiry')) target.open = true;
}
openLinkedEnquiry();
window.addEventListener('hashchange', openLinkedEnquiry);
