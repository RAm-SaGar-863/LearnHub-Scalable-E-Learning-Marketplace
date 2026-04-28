'use strict';

const paymentServices = require("../services/paymentServices");
const courseServices = require("../services/courseServices");
const ledgerServices = require("../services/ledgerService");
const db = require("../config/db");

const crypto = require("crypto");
const {v4: uuidv4} = require("uuid");

const orderQueue = require("../queues/orderQueue"); // BullMQ queue

// ================= CREATE ORDER =================


exports.createOrder = async (req, res) => {
    const client = await db.connect();
    
    try {
        const { courseId } = req.body;
        const userId = req.user.id;
        const idempotencyKey = req.headers["idempotency-key"] || uuidv4();
        
        if (!courseId) throw new Error("courseId required");
        
        const requestPayload = {
            userId,
            courseId
        };
        const requestHash = crypto.createHash("sha256").update(JSON.stringify(requestPayload)).digest("hex");

        //1. Check if course exists
        const course = await courseServices.getCourseById(courseId);
        if (!course) {
            return res.status(404).json({message: "course not found"});
        }

        //2. Prevent double purchase
        const alreadyPaid = await paymentServices.existingPaid(client, userId, courseId);
        if (alreadyPaid.rows.length){
            return res.status(400).json({message: "Course already purchased"});
        }
        
        await client.query("BEGIN");

        //3. Stripe-level idempotency check
        const existing = await paymentServices.getPaymentByIdempotency(client, idempotencyKey);

        if (existing){
            // Same key but different request → reject
            if (existing.request_hash !== requestHash){
                await client.query("ROLLBACK");
                return res.status(400).json({message: "Idempotency key reused with different request"});
            }

            //Replay response if already stored
            if (existing.response){
                await client.query("COMMIT");
                return res.json(existing.response);
            }

            // Fallback: response not stored yet
            await client.query("COMMIT");
            return res.json({
                orderId: existing.razorpay_order_id,
                amount: existing.amount,
                status: existing.status
            });
        }

        //4. Create new payment record
        const {payment} = await paymentServices.createPayment(client, {
            user_id: userId,
            course_id: courseId,
            amount: course.price,
            idempotency_key: idempotencyKey,
            request_hash: requestHash
        });

        
        //5. If order already exists (rare case)
        if (payment.razorpay_order_id) {
            const responsePayload = {
                orderId: payment.razorpay_order_id,
                amount: payment.amount
            };

            await paymentServices.storeResponse(client, payment.id, responsePayload);
            await client.query("COMMIT");
            return res.json(responsePayload);
        }
        
        // Log event for enqueue
        await paymentServices.logEvent(client, payment.id, "ORDER_QUEUED", { paymentId: payment.id });
        
        await client.query("COMMIT");


        //6. Enqueue Razorpay order creation in BullMQ
        await orderQueue.add("createOrder", {
            paymentId: payment.id,
            userId,
            amount: payment.amount
        }, {
            attempts: 5,
            backoff: 5000,   // retry 5s, exponential backoff
        });

        //7. Immediate response for user
        return res.json({
            message: "Payment request queued. Order will be created shortly.",
            paymentId: payment.id,
        });

    } catch (err) {
        try{
            await client.query("ROLLBACK");
        } catch (rollbackErr){
            console.error("ROllback failed:", rollbackErr);
        }
        res.status(500).json({ message: err.message });
    } finally {
        client.release();
    }
};


// ================= VERIFY PAYMENT =================

exports.verifyPayment = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

        const body = `${razorpay_order_id}|${razorpay_payment_id}`;

        const expectedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(body)
            .digest("hex");

        if (expectedSignature !== razorpay_signature) {
            return res.status(400).json({ message: "Invalid signature" });
        }

        // Just confirmation (NO DB UPDATE)
        return res.json({ message: "Payment signature verified" });

    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
};



// ================= WEBHOOK =================
exports.verifyWebhook = async (req, res) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    try {
        const shasum = crypto.createHmac("sha256", secret);
        shasum.update(req.rawBody);

        const digest = shasum.digest("hex");

        if (digest !== req.headers["x-razorpay-signature"]) {
            return res.status(400).send("Invalid webhook");
        }

        const eventId = req.headers["x-razorpay-event-id"];
        const event = req.body;

        const client = await db.connect();

        try {
            await client.query("BEGIN");

            const entity = event.payload?.payment?.entity || event.payload?.payment?.object;
            if (!entity) {
                await client.query("COMMIT");
                return res.json({ status: "ignored" });
            }

            const orderId = entity?.order_id;
            const razorpayPaymentId = entity?.id;

            const isNew = await paymentServices.insertWebhookEvent(
                client,
                eventId,
                event.event,
                razorpayPaymentId,
                event
            );
            
            if (!isNew) {
                await client.query("ROLLBACK");
                return res.json({ status: "duplicate ignored" });
            }
            

            const payment = await paymentServices.getPaymentByOrderId(client, orderId);

            if (!orderId || !payment) {
                await client.query("COMMIT");
                return res.json({ status: "ignored" });
            }


            // 💰 SUCCESS
            if (event.event === "payment.captured") {
                const paidAmount = entity.amount;
                const expected = Math.round(Number(payment.amount) * 100);

                if (paidAmount !== expected) {
                    throw new Error("Amount mismatch");
                }

                const updated = await paymentServices.transitionToSuccessSafe(client, orderId, razorpayPaymentId);

                await ledgerServices.updateLedgerStatusByOrderId(client, orderId, "COMPLETED");

                if (updated.rowCount){
                    await paymentServices.createEnrollmentSafe(
                        client,
                        payment.user_id,
                        payment.course_id
                    );
                }


            }

            // ❌ FAILURE
            if (event.event === "payment.failed") {
                const reason = entity?.error_description || "Payment failed";

                await paymentServices.markPaymentFailed(
                    client,
                    orderId,
                    reason
                );

                await ledgerServices.updateLedgerStatusByOrderId(client, orderId, "FAILED");

            }
            
            await paymentServices.logEvent(client, payment.id, "WEBHOOK_" + event.event, event);

            await client.query("COMMIT");


        } catch (err) {
            await client.query("ROLLBACK");
            console.error("Webhook error:", err);
        } finally {
            client.release();
        }

        res.json({ status: "ok" });

    } catch (err) {
        res.status(500).send("Webhook error");
    }
};

