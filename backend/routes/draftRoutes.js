`use strict`;

const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { allowRoles } = require("../middleware/roleMiddleware");

const draftCourseController = require("../controllers/draftCourseController");
const draftModuleController = require("../controllers/draftModuleController");
const draftLessonController = require("../controllers/draftLessonController");

const { all } = require("./courseRoutes");


/////////////////////////////////////////////// Draft Course routes

// create  draft course, modules, lessons
router.post("/create/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftCourseController.draftCourseCreation);

// create new course in draft
router.post("/create", authMiddleware.authMiddleware, allowRoles("instructor"), draftCourseController.draftCourseCreation);

// get full draft course with modules and lessons
router.get("/full/:id", authMiddleware.authMiddleware, allowRoles('instructor'), draftCourseController.getFullDraftCourse);

// Fetch All Instructor Courses
router.get("/fetch/myCourses", authMiddleware.authMiddleware, allowRoles("instructor"), draftCourseController.fetchAllInstructorCourses);

// update course
router.post("/update/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftCourseController.updateCourseDraft);

// delete course
router.delete("/remove/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftCourseController.deleteCourseController);


/////////////////////////////////////////////// Draft Module routes

// create new module in draft
router.post("/module/create", authMiddleware.authMiddleware, allowRoles("instructor"), draftModuleController.draftModuleCreation);

// update draft module
router.patch("/module/update/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftModuleController.editDraftModule);

// reorder draft modules
router.post("/module/reorder/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftModuleController.OrderModules);

// delete draft module
router.delete("/module/remove/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftModuleController.deleteModuleController);


/////////////////////////////////////////////// Draft Lesson routes

// create new lesson in draft
router.post("/Lesson/create", authMiddleware.authMiddleware, allowRoles("instructor"), draftLessonController.draftLessonCreation);

// update draft Lesson metadata
router.post("/lesson/update/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftLessonController.editDraftLesson);

// update draft lesson file
router.post("/lesson/update/file/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftLessonController.modifyDraftLessonFile);

// reorder draft Lessons
router.post("/lesson/reorder/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftLessonController.OrderLessons);

// delete draft lesson
router.delete("/lesson/remove/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftLessonController.removeDraftLesson);

module.exports = router;