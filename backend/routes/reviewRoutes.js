'use strict';

const express = require("express");
const router = express.Router();

const reviewController = require("../controllers/reviewController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

// Create / Update Review
router.post("/", authMiddleware.authMiddleware, reviewController.createOrUpdateReview);
// Get user's review for a course
router.get("/:courseId", authMiddleware.authMiddleware, reviewController.getMyReview);
// Get all course reviews
router.get(
    "/course/:courseId",
    roleMiddleware.allowRoles("admin", "instructor", "admin"),
    reviewController.getCourseReviews
);
// Delete review
router.delete("/:courseId", authMiddleware.authMiddleware, roleMiddleware.allowRoles("admin"),reviewController.removeReview);


module.exports = router;