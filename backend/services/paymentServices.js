'use strict';

const { default: payments } = require("razorpay/dist/types/payments");
const db = require("../config/db");


// ================= GET PAYMENT (LOCK SAFE) =================
exports.getPaymentByOrderId = async (client, orderId) => {
    const result = await client.query(
        `
        SELECT * FROM payments
        WHERE razorpay_order_id = $1
        `,
        [orderId]
    );

    return result.rows[0];
};


exports.getPaymentByIdempotency = async (client, idempotencyKey) => {
    const result = await client.query(
            `SELECT * FROM payments 
             WHERE idempotency_key = $1
             `,
            [idempotencyKey]
    );
    return result.rows[0];
};


exports.existingPaid = async (client, userId, courseId) => {
    const result = await client.query(
            `SELECT 1 FROM payments
             WHERE user_id = $1 AND course_id = $2 AND status = 'success'
            `,
            [userId, courseId]
    );

    return result;
};

/*
exports.acquireProcessingLock = async (client,locked_by, paymentId) => {

    const result = await client.query(
           `UPDATE payments
            SET status = 'processing',
                locked_by = $1,
                locked_at = NOW(),
                lock_expires_at = NOW() + INTERVAL '2 minutes'
            WHERE id = $2
            AND (
                status = 'created'
                OR (status = 'processing' AND locked_by = $1)
                OR lock_expires_at < NOW()
            )`,
            [locked_by, paymentId]
    ); 

    return result;
};
*/

exports.storeResponse = async (client, paymentId, responsePayload) => {
    return client.query(
        `
        UPDATE payments
        SET response = $1,
            updated_at = NOW()
        WHERE id = $2
        RETURNING *
        `,
        [responsePayload, paymentId]
    );
};



exports.attachOrder = async (client, orderId, paymentId) => {
    const result = await client.query(
            `UPDATE payments
             SET razorpay_order_id = $1,
                 status = 'pending',
                 updated_at = NOW()
             WHERE id = $2
             AND status = 'created'
             AND razorpay_order_id IS NULL
             RETURNING *
             `,
            [orderId, paymentId]
    );

    return result.rows[0];
};


// ================= CREATE PAYMENT (RACE SAFE) =================
exports.createPayment = async (client, data) => {
    const { user_id, course_id, amount, idempotency_key } = data;

    const result = await client.query(
        `INSERT INTO payments 
        (user_id, course_id, amount, status, idempotency_key)
        VALUES ($1, $2, $3, 'created', $4)
        ON CONFLICT (idempotency_key) DO NOTHING 
        RETURNING *`,   
        [user_id, course_id, amount, idempotency_key]
    );

    if (result.rows.length) {
        return {payment: result.rows[0], isNew: true};
    }

    const select = await client.query(
        `SELECT * FROM payments WHERE idempotency_key = $1`,
        [idempotency_key]
    );

    return {payment: select.rows[0], isNew: false};

};

/*
exports.updatePaymentStatus = async (client, paymentId, status) => {
    // Optional: validate against allowed states
    const allowedStates = ['created','queued','pending','success','failed'];
    if (!allowedStates.includes(status)) {
        throw new Error(`Invalid payment status: ${status}`);
    }

    return client.query(
        `
        UPDATE payments
        SET status = $1,
            updated_at = NOW()
        WHERE id = $2
        RETURNING *
        `,
        [status, paymentId]
    );
};

*/

// ================= STRICT STATE MACHINE UPDATE =================
exports.transitionToSuccessSafe = async (client, orderId, paymentId) => {
    return client.query(`
        UPDATE payments
        SET status = 'success',
            razorpay_payment_id = $2,
            updated_at = NOW()
        WHERE razorpay_order_id = $1
        AND status = 'pending'
        AND razorpay_payment_id IS NULL
        RETURNING id
    `, [orderId, paymentId]);

};

// ================= MARK FAILED =================
exports.markPaymentFailed = async (client, orderId, reason) => {
    return client.query(
        `UPDATE payments
         SET status = 'failed',
             failure_reason = $1,
             updated_at = NOW()
         WHERE razorpay_order_id = $2
         AND status = 'pending'
         RETURNING id
         `,
        [reason, orderId]
    );
};



// ================= ENROLLMENT =================
exports.createEnrollmentSafe = async (client, userId, courseId) => {
    return client.query(
        `INSERT INTO enrollments (user_id, course_id)
         VALUES ($1, $2)
         ON CONFLICT (user_id, course_id) DO NOTHING`,
        [userId, courseId]
    );
};

// ================= LOGGING =================
exports.logEvent = async (client, paymentId, event, data) => {
    return client.query(
        `INSERT INTO payment_logs (payment_id, event, data)
         VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING
         `,
        [paymentId, event, data]
    );
};

// ================= WEBHOOK DEDUP (FIXED) =================
exports.insertWebhookEvent = async (client, eventId, eventType, payment_id, payload) => {
    const result = await client.query(
        `INSERT INTO webhook_events (event_id, event_type, payment_id, payload)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT DO NOTHING`,
        [eventId, `WEBHOOK_${eventType}`, payment_id, payload]
    );

    return result.rowCount > 0;
};

