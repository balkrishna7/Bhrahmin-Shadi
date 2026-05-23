const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const https = require("https");
const path = require("path");

loadEnvFile();

const ROOT_DIR = __dirname;
const PORT = Number(process.env.PORT || 5500);
const CURRENCY = process.env.PAYMENT_CURRENCY || "INR";
const ENABLE_LIVE_PAYMENTS = process.env.ENABLE_LIVE_PAYMENTS === "true";
const ENABLE_DEMO_PAYMENTS = process.env.ENABLE_DEMO_PAYMENTS === "true";
const REQUIRE_CAPTURED_PAYMENT = process.env.REQUIRE_CAPTURED_PAYMENT !== "false";
const processedWebhookEvents = new Set();

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8"
};

const PLANS = {
  essential: {
    id: "essential",
    name: "Essential",
    amount: 0
  },
  premium: {
    id: "premium",
    name: "Premium",
    amount: 499900
  },
  concierge: {
    id: "concierge",
    name: "Concierge",
    amount: 1499900
  }
};

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/api/health") {
      return sendJson(res, 200, {
        success: true,
        message: "Brahman Shaadi standalone server is healthy."
      });
    }

    if (req.method === "GET" && req.url === "/api/payment/config") {
      return sendJson(res, 200, {
        success: true,
        livePaymentsEnabled: hasLivePaymentConfiguration(),
        demoPaymentsEnabled: !ENABLE_LIVE_PAYMENTS && ENABLE_DEMO_PAYMENTS,
        currency: CURRENCY
      });
    }

    if (req.method === "POST" && req.url === "/api/payment/create-order") {
      const body = await readJson(req);
      return handleCreateOrder(body, res);
    }

    if (req.method === "POST" && req.url === "/api/payment/verify") {
      const body = await readJson(req);
      return handleVerifyPayment(body, res);
    }

    if (req.method === "POST" && req.url === "/api/payment/webhook") {
      const rawBody = await readBody(req);
      return handlePaymentWebhook(rawBody, req.headers, res);
    }

    if (req.method === "GET") {
      return serveStatic(req, res);
    }

    return sendJson(res, 405, {
      success: false,
      message: "Method not allowed."
    });
  } catch (error) {
    return sendJson(res, 500, {
      success: false,
      message: error.message || "Server error."
    });
  }
});

server.listen(PORT, () => {
  console.log(`Brahman Shaadi running at http://localhost:${PORT}`);
});

async function handleCreateOrder(body, res) {
  const planId = String(body.planId || "").trim();
  const plan = PLANS[planId];

  if (!plan) {
    return sendJson(res, 400, {
      success: false,
      message: "Invalid membership plan."
    });
  }

  if (plan.amount === 0) {
    return sendJson(res, 200, {
      success: true,
      mode: "free",
      plan
    });
  }

  if (!ENABLE_LIVE_PAYMENTS) {
    if (ENABLE_DEMO_PAYMENTS) {
      return sendJson(res, 200, {
        success: true,
        mode: "demo",
        plan,
        currency: CURRENCY,
        message: "Payment test mode is active. No money will be charged."
      });
    }

    return sendJson(res, 200, {
      success: true,
      mode: "unavailable",
      plan,
      currency: CURRENCY,
      message: "Online payment is not enabled."
    });
  }

  if (!hasLivePaymentConfiguration()) {
    return sendJson(res, 503, {
      success: false,
      message: "Payment configuration is incomplete."
    });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const receipt = `bs_${plan.id}_${Date.now()}`;
  const order = await sendRazorpayRequest({
    method: "POST",
    apiPath: "/v1/orders",
    body: {
      amount: plan.amount,
      currency: CURRENCY,
      receipt,
      notes: {
        planId: plan.id,
        planName: plan.name
      }
    },
    keyId,
    keySecret
  });

  return sendJson(res, 200, {
    success: true,
    mode: "live",
    keyId,
    plan,
    order,
    orderToken: createOrderToken(order, plan, keySecret)
  });
}

async function handleVerifyPayment(body, res) {
  if (!hasLivePaymentConfiguration()) {
    return sendJson(res, 503, {
      success: false,
      message: "Live payment verification is not configured."
    });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const planId = String(body.planId || "");
  const orderId = String(body.razorpay_order_id || "");
  const paymentId = String(body.razorpay_payment_id || "");
  const signature = String(body.razorpay_signature || "");
  const orderToken = String(body.orderToken || "");
  const plan = PLANS[planId];

  if (!plan || !orderId || !paymentId || !signature || !orderToken) {
    return sendJson(res, 400, {
      success: false,
      message: "Payment verification details are incomplete."
    });
  }

  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  if (!signaturesMatch(expectedSignature, signature)) {
    return sendJson(res, 400, {
      success: false,
      message: "Payment signature verification failed."
    });
  }

  const order = await sendRazorpayRequest({
    method: "GET",
    apiPath: `/v1/orders/${encodeURIComponent(orderId)}`,
    keyId,
    keySecret
  });
  const expectedOrderToken = createOrderToken(order, plan, keySecret);

  if (
    order.amount !== plan.amount ||
    order.currency !== CURRENCY ||
    String(order.notes?.planId || "") !== plan.id ||
    !signaturesMatch(expectedOrderToken, orderToken)
  ) {
    return sendJson(res, 400, {
      success: false,
      message: "Payment order validation failed."
    });
  }

  const payment = await sendRazorpayRequest({
    method: "GET",
    apiPath: `/v1/payments/${encodeURIComponent(paymentId)}`,
    keyId,
    keySecret
  });

  if (
    payment.order_id !== orderId ||
    payment.amount !== plan.amount ||
    payment.currency !== CURRENCY
  ) {
    return sendJson(res, 400, {
      success: false,
      message: "Payment details do not match the membership order."
    });
  }

  if (REQUIRE_CAPTURED_PAYMENT && payment.status !== "captured") {
    return sendJson(res, 409, {
      success: false,
      message: "Payment is received but not captured yet. Membership activation is pending.",
      paymentStatus: payment.status
    });
  }

  return sendJson(res, 200, {
    success: true,
    paymentStatus: payment.status,
    planId: plan.id,
    orderId,
    paymentId
  });
}

function handlePaymentWebhook(rawBody, headers, res) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const receivedSignature = String(headers["x-razorpay-signature"] || "");
  const eventId = String(headers["x-razorpay-event-id"] || "");

  if (!webhookSecret) {
    return sendJson(res, 503, {
      success: false,
      message: "Webhook secret is not configured."
    });
  }

  const expectedSignature = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");

  if (!signaturesMatch(expectedSignature, receivedSignature)) {
    return sendJson(res, 400, {
      success: false,
      message: "Invalid webhook signature."
    });
  }

  if (eventId && processedWebhookEvents.has(eventId)) {
    return sendJson(res, 200, {
      success: true,
      duplicate: true
    });
  }

  const event = JSON.parse(rawBody || "{}");

  if (eventId) {
    processedWebhookEvents.add(eventId);
  }

  console.log(`Verified Razorpay webhook: ${event.event || "unknown"} (${eventId || "no-event-id"})`);

  return sendJson(res, 200, {
    success: true,
    event: event.event || "unknown"
  });
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  const requestedPath = urlPath === "/" ? "/index.html" : urlPath;
  const safePath = path.normalize(requestedPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(ROOT_DIR, safePath);
  const relativePath = path.relative(ROOT_DIR, filePath);

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    return sendJson(res, 403, {
      success: false,
      message: "Forbidden."
    });
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      fs.readFile(path.join(ROOT_DIR, "index.html"), (indexError, indexContent) => {
        if (indexError) {
          return sendJson(res, 404, {
            success: false,
            message: "File not found."
          });
        }

        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8"
        });
        return res.end(indexContent);
      });
      return;
    }

    res.writeHead(200, {
      "Content-Type": MIME_TYPES[path.extname(filePath)] || "application/octet-stream"
    });
    return res.end(content);
  });
}

async function readJson(req) {
  const data = await readBody(req);

  if (!data) {
    return {};
  }

  try {
    return JSON.parse(data);
  } catch (error) {
    throw new Error("Invalid JSON body.");
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";

    req.on("data", (chunk) => {
      data += chunk;

      if (data.length > 1024 * 1024) {
        reject(new Error("Request body is too large."));
      }
    });

    req.on("end", () => {
      resolve(data);
    });

    req.on("error", reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8"
  });
  return res.end(JSON.stringify(payload));
}

function sendRazorpayRequest({ method, apiPath, body: requestBody, keyId, keySecret }) {
  const body = requestBody ? JSON.stringify(requestBody) : "";
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  return new Promise((resolve, reject) => {
    const request = https.request(
      {
        hostname: "api.razorpay.com",
        path: apiPath,
        method,
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body)
        }
      },
      (response) => {
        let data = "";

        response.on("data", (chunk) => {
          data += chunk;
        });

        response.on("end", () => {
          const parsed = JSON.parse(data || "{}");

          if (response.statusCode >= 200 && response.statusCode < 300) {
            resolve(parsed);
            return;
          }

          reject(new Error(parsed.error?.description || "Razorpay order request failed."));
        });
      }
    );

    request.on("error", reject);
    if (body) {
      request.write(body);
    }
    request.end();
  });
}

function hasLivePaymentConfiguration() {
  return Boolean(
    ENABLE_LIVE_PAYMENTS &&
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET
  );
}

function createOrderToken(order, plan, keySecret) {
  return crypto
    .createHmac("sha256", keySecret)
    .update(`${order.id}|${plan.id}|${plan.amount}|${order.currency}`)
    .digest("hex");
}

function signaturesMatch(expected, received) {
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);

  return (
    expectedBuffer.length === receivedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}

function loadEnvFile() {
  const envPath = path.join(__dirname, ".env");

  if (!fs.existsSync(envPath)) {
    return;
  }

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);

  lines.forEach((line) => {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) {
      return;
    }

    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim();

    if (!process.env[key]) {
      process.env[key] = value;
    }
  });
}
