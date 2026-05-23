const STORAGE_KEYS = {
  enquiries: "brahmanShaadiStandaloneEnquiries",
  payments: "brahmanShaadiStandalonePayments"
};

const PLANS = {
  essential: {
    id: "essential",
    name: "Essential",
    priceLabel: "Free",
    amount: 0
  },
  premium: {
    id: "premium",
    name: "Premium",
    priceLabel: "Rs. 4,999",
    amount: 499900
  },
  concierge: {
    id: "concierge",
    name: "Concierge",
    priceLabel: "Rs. 14,999",
    amount: 1499900
  }
};

const PROFILES = [
  {
    id: "bs-101",
    name: "Ananya T.",
    gender: "Bride",
    age: 27,
    community: "Kanyakubja Brahmin",
    location: "Lucknow",
    education: "MBA",
    profession: "Brand Strategist",
    image: "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=900&q=84",
    bio: "Cultured, career-focused, vegetarian family background with a preference for North Indian Brahman families."
  },
  {
    id: "bs-102",
    name: "Raghav M.",
    gender: "Groom",
    age: 30,
    community: "Saryuparin Brahmin",
    location: "Delhi NCR",
    education: "B.Tech",
    profession: "Product Manager",
    image: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=900&q=84",
    bio: "Well-settled technology professional from a respected family, seeking a value-aligned and educated partner."
  },
  {
    id: "bs-103",
    name: "Meera J.",
    gender: "Bride",
    age: 26,
    community: "Maithil Brahmin",
    location: "Mumbai",
    education: "CA",
    profession: "Finance Consultant",
    image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=900&q=84",
    bio: "Family-oriented finance professional with interest in literature, travel, and balanced modern-traditional living."
  },
  {
    id: "bs-104",
    name: "Siddharth A.",
    gender: "Groom",
    age: 32,
    community: "Gaur Brahmin",
    location: "Pune",
    education: "MBA",
    profession: "Strategy Lead",
    image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&q=84",
    bio: "Premium member with strong family values, stable career, and preference for sincere family introductions."
  },
  {
    id: "bs-105",
    name: "Vaidehi S.",
    gender: "Bride",
    age: 29,
    community: "Iyer Brahmin",
    location: "Bengaluru",
    education: "Masters",
    profession: "UX Researcher",
    image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=84",
    bio: "Warm, independent, and close to family, seeking a thoughtful partner with a respectful family culture."
  },
  {
    id: "bs-106",
    name: "Keshav R.",
    gender: "Groom",
    age: 28,
    community: "Iyengar Brahmin",
    location: "Prayagraj",
    education: "Doctor",
    profession: "Physician",
    image: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=900&q=84",
    bio: "Doctor from an educated family, interested in a simple, graceful wedding and strong family compatibility."
  }
];

let selectedPlanId = "premium";
let activeProfiles = [...PROFILES];
const shortlistedProfiles = new Set();
let paymentConfig = {
  livePaymentsEnabled: false,
  demoPaymentsEnabled: false
};

document.addEventListener("DOMContentLoaded", () => {
  bindNav();
  initReveal();
  bindSearch();
  bindProfiles();
  bindChat();
  bindPlans();
  bindPayment();
  bindRegisterForm();
  selectPlan(selectedPlanId, { scroll: false });
  renderProfiles(activeProfiles);
  void loadPaymentAvailability();
});

function bindNav() {
  const navToggle = document.getElementById("navToggle");
  const navMenu = document.getElementById("navMenu");

  if (!navToggle || !navMenu) {
    return;
  }

  navToggle.addEventListener("click", () => {
    const isOpen = navMenu.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });

  navMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navMenu.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });
}

function initReveal() {
  const revealNodes = document.querySelectorAll("[data-reveal]");

  if (!("IntersectionObserver" in window)) {
    revealNodes.forEach((node) => node.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.16 }
  );

  revealNodes.forEach((node) => observer.observe(node));
}

function bindSearch() {
  const searchForm = document.getElementById("matchSearchForm");
  const resetButton = document.getElementById("resetSearchBtn");

  if (searchForm) {
    searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const filters = Object.fromEntries(new FormData(searchForm).entries());
      activeProfiles = filterProfiles(filters);
      renderProfiles(activeProfiles);
      setStatus(
        "searchNote",
        activeProfiles.length
          ? `${activeProfiles.length} refined matches found from the premium sample set.`
          : "No exact match found. Adjust filters or speak with the relationship desk.",
        activeProfiles.length ? "success" : "error"
      );
      document.getElementById("matches")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  if (resetButton && searchForm) {
    resetButton.addEventListener("click", () => {
      searchForm.reset();
      activeProfiles = [...PROFILES];
      renderProfiles(activeProfiles);
      setStatus("searchNote", "Curated sample profiles are shown below.");
    });
  }
}

function bindProfiles() {
  const grid = document.getElementById("profileGrid");

  if (!grid) {
    return;
  }

  grid.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");

    if (!button) {
      return;
    }

    handleProfileAction(button);
  });
}

function bindPlans() {
  document.querySelectorAll("[data-select-plan]").forEach((button) => {
    button.addEventListener("click", () => {
      selectPlan(button.dataset.selectPlan, { scroll: true });
    });
  });
}

function bindPayment() {
  const payButton = document.getElementById("payNowBtn");

  if (payButton) {
    payButton.addEventListener("click", startPayment);
  }
}

function bindChat() {
  const chatForm = document.getElementById("chatForm");

  if (!chatForm) {
    return;
  }

  chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    setStatus(
      "chatStatus",
      "Chat remains locked until mutual match approval and member verification are complete.",
      "error"
    );
  });
}

async function loadPaymentAvailability() {
  const statusText = document.getElementById("checkoutStatusText");

  try {
    const response = await fetch("/api/payment/config");
    const payload = await response.json();

    if (!response.ok || !payload.success) {
      throw new Error("Payment status unavailable.");
    }

    paymentConfig = payload;

    if (statusText) {
      statusText.textContent = payload.livePaymentsEnabled
        ? "Razorpay secure checkout is active"
        : "Activates after verified payment setup";
    }
  } catch (error) {
    if (statusText) {
      statusText.textContent = "Activates after verified payment setup";
    }
  }
}

function bindRegisterForm() {
  const registerForm = document.getElementById("registerForm");

  if (!registerForm) {
    return;
  }

  registerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(registerForm).entries());
    saveLocal(STORAGE_KEYS.enquiries, {
      ...payload,
      createdAt: new Date().toISOString()
    });
    setStatus("registerStatus", "Preview request saved. Live enquiry delivery will be connected before launch.", "success");
    registerForm.reset();
  });
}

function filterProfiles(filters) {
  const minAge = Number(filters.minAge || 21);
  const maxAge = Number(filters.maxAge || 45);

  return PROFILES.filter((profile) => {
    const genderMatch = filters.lookingFor === "Any" || profile.gender === filters.lookingFor;
    const communityMatch = filters.community === "Any" || profile.community === filters.community;
    const locationMatch = filters.location === "Any" || profile.location === filters.location;
    const educationMatch = filters.education === "Any" || profile.education === filters.education;
    const ageMatch = profile.age >= minAge && profile.age <= maxAge;

    return genderMatch && communityMatch && locationMatch && educationMatch && ageMatch;
  });
}

function renderProfiles(profiles) {
  const grid = document.getElementById("profileGrid");
  const count = document.getElementById("matchCount");

  if (!grid) {
    return;
  }

  if (count) {
    count.textContent = `${profiles.length} premium ${profiles.length === 1 ? "match" : "matches"}`;
  }

  if (!profiles.length) {
    grid.innerHTML = `
      <article class="profile-card">
        <div class="profile-card__body">
          <h3>No exact profile found</h3>
          <p>Our concierge desk can still prepare a custom shortlist from private profiles.</p>
          <a class="button" href="#register">Request Custom Search</a>
        </div>
      </article>
    `;
    return;
  }

  grid.innerHTML = profiles
    .map(
      (profile) => `
        <article class="profile-card" data-profile-id="${profile.id}">
          <div class="profile-card__image">
            <img src="${profile.image}" alt="${profile.gender} profile preview for ${profile.name}">
            <span class="profile-badge">Curated sample</span>
          </div>
          <div class="profile-card__body">
            <h3>${profile.name}</h3>
            <div class="profile-meta">
              <span>${profile.age} yrs</span>
              <span>${profile.location}</span>
              <span>${profile.education}</span>
            </div>
            <p><strong>${profile.community}</strong> - ${profile.profession}</p>
            <p>${profile.bio}</p>
            <div class="profile-actions">
              <button class="button button--ghost button--small" type="button" data-action="shortlist" data-profile-id="${profile.id}">
                ${shortlistedProfiles.has(profile.id) ? "Shortlisted" : "Shortlist"}
              </button>
              <button class="button button--small" type="button" data-action="view" data-profile-id="${profile.id}">Request Details</button>
              <button class="button button--ghost button--small button--chat" type="button" data-action="chat" data-profile-id="${profile.id}">Chat After Match</button>
            </div>
          </div>
        </article>
      `
    )
    .join("");
}

function handleProfileAction(button) {
  const profileId = button.dataset.profileId;
  const profile = PROFILES.find((item) => item.id === profileId);

  if (!profile) {
    return;
  }

  if (button.dataset.action === "shortlist") {
    if (shortlistedProfiles.has(profileId)) {
      shortlistedProfiles.delete(profileId);
      button.textContent = "Shortlist";
      setStatus("matchStatus", `${profile.name} removed from your shortlist.`);
    } else {
      shortlistedProfiles.add(profileId);
      button.textContent = "Shortlisted";
      setStatus("matchStatus", `${profile.name} added to your private shortlist.`, "success");
    }
    return;
  }

  if (button.dataset.action === "chat") {
    openLockedChat(profile);
    return;
  }

  const profileInterest = document.getElementById("profileInterest");

  if (profileInterest) {
    profileInterest.value = `${profile.name} - ${profile.community}, ${profile.location}`;
  }

  setStatus(
    "matchStatus",
    `${profile.name} selected. Submit the private enquiry form for further details.`,
    "success"
  );
  document.getElementById("register")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function openLockedChat(profile) {
  const nameNode = document.getElementById("chatProfileName");
  const badgeNode = document.getElementById("chatLockBadge");
  const messagesNode = document.getElementById("chatMessages");
  const profileInterest = document.getElementById("profileInterest");

  if (nameNode) {
    nameNode.textContent = profile.name;
  }

  if (badgeNode) {
    badgeNode.textContent = "Mutual match required";
  }

  if (messagesNode) {
    messagesNode.innerHTML = `
      <p><strong>${profile.name}</strong> selected.</p>
      <p>For safety and privacy, chat unlocks only after both profiles approve the introduction.</p>
    `;
  }

  if (profileInterest) {
    profileInterest.value = `${profile.name} - ${profile.community}, ${profile.location}`;
  }

  setStatus("chatStatus", "Chat request selected. Submit your interest to begin the approval process.");
  document.getElementById("chat")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function selectPlan(planId, options = {}) {
  const plan = PLANS[planId] || PLANS.premium;
  selectedPlanId = plan.id;

  document.querySelectorAll("[data-plan-card]").forEach((card) => {
    card.classList.toggle("is-selected", card.dataset.planCard === plan.id);
  });

  const nameNode = document.getElementById("selectedPlanName");
  const priceNode = document.getElementById("selectedPlanPrice");
  const payButton = document.getElementById("payNowBtn");

  if (nameNode) {
    nameNode.textContent = plan.name;
  }

  if (priceNode) {
    priceNode.textContent = plan.priceLabel;
  }

  if (payButton) {
    payButton.textContent = plan.amount === 0 ? "Activate Free Membership" : "Pay & Activate Membership";
  }

  setStatus("paymentStatus", `${plan.name} plan selected.`);

  if (options.scroll) {
    document.getElementById("payment")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

async function startPayment() {
  const plan = PLANS[selectedPlanId] || PLANS.premium;
  const paymentSafetyConsent = document.getElementById("paymentSafetyConsent");

  if (plan.amount > 0 && paymentSafetyConsent && !paymentSafetyConsent.checked) {
    setStatus("paymentStatus", "Please read and accept the fraud safety notice before payment.", "error");
    return;
  }

  setStatus("paymentStatus", "Preparing payment...");

  if (plan.amount === 0) {
    recordPayment({
      planId: plan.id,
      mode: "free",
      status: "activated"
    });
    setStatus("paymentStatus", "Free membership activated. Please complete registration details below.", "success");
    document.getElementById("register")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  try {
    const payload = await createPaymentOrder(plan.id);

    if (payload.mode === "live" && window.Razorpay) {
      openRazorpayCheckout(payload);
      return;
    }

    if (payload.mode === "live") {
      setStatus("paymentStatus", "Secure checkout could not load. Please refresh and retry.", "error");
      return;
    }

    if (payload.mode === "unavailable") {
      setStatus(
        "paymentStatus",
        "Online payment is not active yet. No charge has been made.",
        "error"
      );
      return;
    }

    setStatus(
      "paymentStatus",
      `${plan.name} test selection recorded. No real charge has been made.`,
      "success"
    );
  } catch (error) {
    setStatus(
      "paymentStatus",
      "Online payment is not available right now. No charge has been made.",
      "error"
    );
  }
}

async function createPaymentOrder(planId) {
  const response = await fetch("/api/payment/create-order", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ planId })
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    throw new Error(data.message || "Payment order failed");
  }

  return data;
}

function openRazorpayCheckout(payload) {
  const plan = payload.plan;
  const order = payload.order;

  const checkout = new window.Razorpay({
    key: payload.keyId,
    amount: order.amount,
    currency: order.currency,
    name: "Brahman Shaadi",
    description: `${plan.name} Membership`,
    image: "logo.svg",
    order_id: order.id,
    handler: async (response) => {
      try {
        await verifyPayment({
          ...response,
          planId: plan.id,
          orderToken: payload.orderToken
        });
        recordPayment({
          planId: plan.id,
          mode: "live",
          status: "verified",
          paymentId: response.razorpay_payment_id,
          orderId: response.razorpay_order_id
        });
        setStatus("paymentStatus", "Payment verified. Membership activation request captured.", "success");
        document.getElementById("register")?.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (error) {
        setStatus("paymentStatus", "Payment verification is pending. Please do not retry payment.", "error");
      }
    },
    prefill: {
      name: "",
      email: "",
      contact: ""
    },
    theme: {
      color: "#7a1f35"
    },
    modal: {
      ondismiss: () => {
        setStatus("paymentStatus", "Payment window closed. You can retry anytime.");
      }
    }
  });

  checkout.open();
}

async function verifyPayment(response) {
  const verification = await fetch("/api/payment/verify", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(response)
  });
  const payload = await verification.json().catch(() => ({}));

  if (!verification.ok || !payload.success) {
    throw new Error(payload.message || "Payment verification failed.");
  }

  return payload;
}

function recordPayment(payload) {
  saveLocal(STORAGE_KEYS.payments, {
    ...payload,
    createdAt: new Date().toISOString()
  });
}

function saveLocal(key, payload) {
  const existing = JSON.parse(localStorage.getItem(key) || "[]");
  existing.unshift(payload);
  localStorage.setItem(key, JSON.stringify(existing.slice(0, 30)));
}

function setStatus(id, message, type = "") {
  const node = document.getElementById(id);

  if (!node) {
    return;
  }

  node.textContent = message;
  node.classList.remove("is-success", "is-error");

  if (type) {
    node.classList.add(type === "success" ? "is-success" : "is-error");
  }
}
