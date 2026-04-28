'use strict';

const express = require("express");
const router = express.Router();

const authMiddleware  = require("../middleware/authMiddleware");
const enrollmentController = require("../controllers/enrollmentController");

router.get("/", authMiddleware.authMiddleware, enrollmentController.fetchUserCourses);

module.exports = router;
