'use strict';

const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const {adminOnly} = require("../middleware/adminMiddleware");

const adminController = require("../controllers/adminController");
const roleMiddleware = require("../middleware/roleMiddleware");

// Protect All admin routes
router.use(authMiddleware.authMiddleware, adminOnly);

// Users
router.get("/users",adminController.fetchUsers);
router.patch("/users/:id/block",adminController.restrictUser);
router.patch("/users/:id/role", adminController.changeUserPrivilage);

// courses
router.get("/courses", adminController.fetchCourses);
router.patch("/courses/:id/publish", adminController.controlCoursePublish);
router.delete("/course/:id", adminController.removeCourse);

//Reviews
router.get("/reviews", adminController.fetchReviews);
router.delete("/reviews/:id", adminController.removeReview);


module.exports = router;