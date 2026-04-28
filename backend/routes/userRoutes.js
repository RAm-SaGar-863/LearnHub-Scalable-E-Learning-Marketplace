'use strict';

const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const userController = require("../controllers/userController"); 

// fetch user profile
router.get("/me/profile", authMiddleware.authMiddleware, userController.fetchUserProfile);
// update user profile
router.put("/me/profile", authMiddleware.authMiddleware, userController.updateProfile);

// fetch user dashboard
router.get(
    "/me/dashboard",
    authMiddleware.authMiddleware,
    userController.fetchUserDashboard
);

module.exports = router;