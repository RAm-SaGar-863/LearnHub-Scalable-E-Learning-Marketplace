"use strict";

require("dotenv").config();

const cron = require("node-cron");
const authServices = require("./services/authServices");

// Start storage workers
require("./workers/storageWorker");

// Refresh token cleanup - every hour
cron.schedule("0 * * * *", async () => {
    console.log("Running token cleanup job");

    try {
        await authServices.deleteExpiredTokens();
    } catch (err) {
        console.error("Cleanup error:", err);
    }
});

// Password reset token cleanup - every 5 minutes
cron.schedule("*/5 * * * *", async () => {
    console.log("Running reset password token cleanup job");

    try {
        await authServices.delRestPasswordTokens();
    } catch (err) {
        console.error("Cleanup error:", err);
    }
});

console.log("Background worker process started");
