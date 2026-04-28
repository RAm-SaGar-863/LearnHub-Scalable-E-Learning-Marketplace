'use strict';

const express = require("express");
const router = express.Router();

const authController = require("../controllers/authcontroller");
const authMiddleware = require("../middleware/authMiddleware");


const {registerLimiter, loginLimiter, refreshLimiter, forgotLimiter} = require("../middleware/rateLimiter");

// AUTH ROUTES
router.post("/register",registerLimiter, authMiddleware.blockRoleField,authController.register);
router.post("/login",loginLimiter,authController.login);

router.post("/logout", authMiddleware.authMiddleware, authController.logout);

router.post("/refresh",refreshLimiter,authController.refreshToken);

router.post("/forgot-password", forgotLimiter, authController.forgotPassword);
router.post("/reset-password", authController.resetPassword);


// Admin Route
// router.patch("/users/:id/role", authMiddleware.authMiddleware, authMiddleware.authorizeRoles("admin"), authController.updateRoleController);

// TEST ROUTE (optional)
router.get("/protected", authMiddleware.authMiddleware, (req, res) => {
    res.json({
        message: "Access granted",
        user: req.user.id
    });
});

// DASHBOARD
router.get("/dashboard", authMiddleware.authMiddleware, (req, res) => {
    res.json({
        message: "Welcome to dashboard",
        user: req.user.id
    });
});

module.exports = router;