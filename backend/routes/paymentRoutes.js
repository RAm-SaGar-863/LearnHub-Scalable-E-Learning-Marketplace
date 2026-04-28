'use strict';

const express = require("express");
const router = express.Router();

const paymentController = require("../controllers/paymentController");
const authMiddleware = require("../middleware/authMiddleware");

// ================= CREATE ORDER =================
// Only logged-in users can create order
router.post(
    "/create-order",
    authMiddleware.authMiddleware,
    paymentController.createOrder
);

// ================= VERIFY PAYMENT =================
// Only logged-in users can verify payment
router.post(
    "/verify",
    authMiddleware.authMiddleware,
    paymentController.verifyPayment
);

// ================= WEBHOOK =================
// IMPORTANT: NO authMiddleware here ❌
// Razorpay server will call this
router.post(
    "/webhook",
    express.json({ verify: (req, res, buf) => { req.rawBody = buf; } }),
    paymentController.verifyWebhook
);

module.exports = router;