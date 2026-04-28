'use strict';

const rateLimit = require("express-rate-limit");
const {RedisStore} = require("rate-limit-redis");
const redisClient = require("../config/redis");
const { ipKeyGenerator } = require("express-rate-limit");

// helper to connect Redis store
const createStore = (prefix) => {
    return new RedisStore({
        sendCommand: (...args) => redisClient.sendCommand(args),
        prefix: prefix, // VERY IMPORTANT
    });
};



// GLOBAL LIMITER

const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 min
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many requests. Please try again later."
    },
    store: createStore("global")
});


// Register limiter

const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5, // max 5 registrations per hour per IP
    keyGenerator: (req) => {
        const ip = ipKeyGenerator(req);
        const userid = req.body?.userid || "anonymous";
        return `${ip}-${userid}`;
    },
    message: {
        message: "Too many accounts created. Try again later."
    },
    skipSuccessfulRequests: false,
    skipFailedRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    store: createStore("register"),
});


// Login Limiter
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 6,
    keyGenerator: (req) => {
        const ip = ipKeyGenerator(req);
        const userid = req.body?.userid || "anonymous";
        return `${ip}-${userid}`;
    },
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many login attempts. Try again later."
    },
    store: createStore("login")
});

// Refresh Limiter
const refreshLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 min
    max: 20,
    message: {
        message: "Too many refresh requests."
    },
    store: createStore("refresh")
});

// Forgot Password Limiter

const forgotLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1hr
    max: 10,
    message: {
        message: "Too many password reset requests."
    },
    standardHeaders: true,
    legacyHeaders: false,
    store: createStore("forgot")
});


const fileLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30 // 30 requests per minute
});



module.exports = {
    globalLimiter,
    registerLimiter,
    loginLimiter,
    refreshLimiter,
    forgotLimiter,
    fileLimiter
};


