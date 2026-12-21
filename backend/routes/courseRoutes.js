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

// Get all categories
router.get("/categories", courseController.fetchCategories)

router.get("/myCourses", authMiddleware.authMiddleware, roleMiddleware.allowRoles("instructor"),courseController.fetchAllInstructorCourses);

// Get single course
router.get("/:id", courseController.fetchCourse);

// get course along with modules and lessons
router.get("/:id/full", courseController.getFullCourse);

// submit course for apporval
router.patch("/:id/submit", authMiddleware.authMiddleware, roleMiddleware.allowRoles("instructor"), )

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

// get course categories
router.get(
    "/categories",
    courseController.fetchCategories
);

module.exports = router;

