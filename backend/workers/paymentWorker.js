'use strict';

const { Worker } = require('bullmq');
const { connection } = require('../queues/paymentQueue');
const paymentServices = require('../services/paymentServices');
const ledgerService = require('../services/ledgerService');
const razorpay = require('../config/razorpay');
const db = require('../config/db');

const worker = new Worker('createOrder', async job => {
    const client = await db.connect();
    const { paymentId, userId, amount } = job.data;

    try {
        await client.query('BEGIN');

        //1. Fetch payment
        const payment = await paymentServices.getPaymentById(client, paymentId);
        if (!payment) throw new Error(`Payment ${paymentId} not found`);

        //2. Idempotent check: if order already created, skip
        if (payment.razorpay_order_id) {
            await client.query('COMMIT');
            console.log(`Payment ${paymentId} already has Razorpay order, skipping`);
            return;
        }

        //3. Create Razorpay order
        const order = await razorpay.orders.create({
            amount: Math.round(Number(payment.amount) * 100),
            currency: 'INR',
            receipt: `receipt_${payment.id}`,
        });

        //4. Update payment with order ID and status
        await paymentServices.attachOrder(client, order.id, payment.id);
        await paymentServices.storeResponse(client, payment.id, { orderId: order.id, amount: payment.amount });
        await paymentServices.logEvent(client, payment.id, 'ORDER_CREATED', { orderId: order.id });

        //5. Ledger entries (double-entry)
        await ledgerService.createLedgerEntry({
            paymentId: payment.id,
            userId: payment.user_id,
            type: 'DEBIT',
            amount: payment.amount,
            referenceId: order.id,
            metadata: { courseId: payment.course_id },
        });

        await ledgerService.createLedgerEntry({
            paymentId: payment.id,
            userId: null, // platform account
            type: 'CREDIT',
            amount: payment.amount,
            referenceId: order.id,
            metadata: { courseId: payment.course_id, sourceUser: payment.user_id },
        });

        await client.query('COMMIT');

        console.log(`Payment ${paymentId} processed successfully`);

    } catch (err) {
        await client.query('ROLLBACK');
        console.error(`Error processing payment ${paymentId}:`, err);
        throw err; // BullMQ will retry automatically
    } finally {
        client.release();
    }

}, { connection, concurrency: 5 });

worker.on('completed', job => {
    console.log(`Job ${job.id} completed`);
});

worker.on('failed', (job, err) => {
    console.error(`Job ${job.id} failed:`, err);
});

module.exports = worker;