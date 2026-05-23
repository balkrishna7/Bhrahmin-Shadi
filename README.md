# Brahman Shaadi

Standalone premium Brahman matrimony website with a custom SVG logo, profile discovery, safety disclaimer, gated match-chat interface, registration interface, and a Razorpay-ready payment backend.

## Safety And Chat

The public interface includes a fraud-safety disclaimer, safe-payment consent, and a required acknowledgement before a profile request is saved.

Chat is intentionally shown as locked until a mutual match is approved. Before enabling real member-to-member messages in production, add authenticated member accounts, persistent profile and mutual-match records, message storage, block/report controls, moderation tools, and a way for the support team to respond to fraud complaints.

## Local Preview

```bash
npm start
```

Open `http://localhost:5500`.

## Payment Modes

Payment is disabled by default so a public deployment cannot show a false success confirmation.

For local payment UI testing without charges:

```text
ENABLE_DEMO_PAYMENTS=true
ENABLE_LIVE_PAYMENTS=false
```

For Razorpay checkout integration testing:

```text
ENABLE_LIVE_PAYMENTS=true
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_key_secret
RAZORPAY_WEBHOOK_SECRET=replace_with_webhook_secret
PAYMENT_CURRENCY=INR
REQUIRE_CAPTURED_PAYMENT=true
```

The backend creates orders on the server, verifies the Checkout signature, validates the Razorpay order and payment details, and exposes a signed webhook endpoint:

```text
POST /api/payment/webhook
```

In Razorpay Dashboard, create a webhook for the deployed HTTPS URL ending in `/api/payment/webhook`, use the same value for `RAZORPAY_WEBHOOK_SECRET`, and enable events such as `payment.captured`, `payment.failed`, and `order.paid`.

Before using live Razorpay keys with customers, add durable storage for orders/payments and membership activation records. Razorpay will process verified payments and retain them in its dashboard, but the website currently does not yet provide a permanent customer/admin ledger.

## Deploy On Render

The repository root includes `render.yaml`. Push the repository to GitHub, then in Render choose **New Blueprint Instance** and connect that repository. Render will use `brahman-shaadi` as the Node web-service root, deploy on the free Singapore web-service configuration, and use `/api/health` as its health check.

Initial public launch settings:

```text
ENABLE_LIVE_PAYMENTS=false
ENABLE_DEMO_PAYMENTS=false
PAYMENT_CURRENCY=INR
```

The website can be publicly viewed with payment disabled while the final enquiry destination, authenticated match/chat database, moderation workflow, domain, and payment merchant configuration are completed.

When merchant setup and permanent payment records are ready, update the Render environment variables:

```text
ENABLE_LIVE_PAYMENTS=true
RAZORPAY_KEY_ID=rzp_live_your_key_id
RAZORPAY_KEY_SECRET=your_live_key_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
REQUIRE_CAPTURED_PAYMENT=true
```

Do not commit live Razorpay secrets into this repository.
