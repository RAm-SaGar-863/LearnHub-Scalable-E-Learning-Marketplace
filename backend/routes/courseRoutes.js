'use strict';

const express = require("express");
const router = express.Router();

const courseController = require("../controllers/courseController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

// create course
router.post("/", authMiddleware.authMiddleware, roleMiddleware.allowRoles("instructor"),courseController.courseCreation);


// Get all courses
router.get("/", courseController.fetchAllCourses);

// Get single course
router.get("/:id", courseController.fetchCourse);

// Update Course (partial update)
router.patch(
    "/:id", 
    authMiddleware.authMiddleware, 
    roleMiddleware.allowRoles("instructor"), 
    roleMiddleware.isCourseOwner, 
    courseController.updateCourse
);

// Delete Course
router.delete(
    "/:id",
    authMiddleware.authMiddleware,
    roleMiddleware.allowRoles("admin"),
    courseController.deleteCourseController
);

module.exports = router;

