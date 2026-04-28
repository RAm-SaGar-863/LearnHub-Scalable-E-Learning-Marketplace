'use strict';

const reconcilePayments = async () => {
    const payments = await db.query(`SELECT * FROM payments WHERE status='order_created'`);
    for (const p of payments.rows) {
        // Call Razorpay API to verify payment
        const razorpayPayment = await razorpay.orders.fetch(p.razorpay_order_id);
        if (razorpayPayment.amount !== p.amount*100) {
            console.error("Mismatch:", p.id);
        }
    }
};