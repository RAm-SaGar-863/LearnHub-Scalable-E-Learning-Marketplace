'use strict';

exports.createLedgerEntry = async (client, paymentId, accountId, amount, type) => {
    // Check if entry already exists for paymentId + type
    const exists = await client.query(
        "SELECT 1 FROM ledger WHERE payment_id=$1 AND type=$2",
        [paymentId, type]
    );

    if (exists.rows.length) return false;

    await client.query(
        "INSERT INTO ledger(payment_id, account_id, amount, type) VALUES($1,$2,$3,$4)",
        [paymentId, accountId, amount, type]
    );

    return true;
};


exports.updateLedgerStatusByOrderId = async (client, razorpayOrderId, status) => {
    return client.query(
        `UPDATE payment_ledger
         SET status = $1, updated_at = NOW()
         WHERE reference_id = $2`,
        [status, razorpayOrderId]
    );
};