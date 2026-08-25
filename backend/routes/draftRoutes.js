`use strict`;

const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { allowRoles } = require("../middleware/roleMiddleware");

const draftCourseController = require("../controllers/courseDraftController");
const draftModuleLessonController = require("../controllers/draftModuleLessonController");
const { all } = require("./courseRoutes");

// create  draft course, modules, lessons
router.post("/create/:id", authMiddleware.authMiddleware, allowRoles("Instructor"), draftCourseController.draftCourseCreation);

// update course
router.post("/update/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftCourseController.updateCourseDraft);

// delete course
router.delete("/remove/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftCourseController.deleteCourseController);




// update draft module
router.post("/module/update/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftModuleLessonController.editDraftModule);

// reorder draft modules
router.post("/module/reorder/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftModuleLessonController.OrderModules);

// delete draft module
router.delete("/module/remove/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftModuleLessonController.deleteModuleController);




// update draft Lesson metadata
router.post("/lesson/update/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftModuleLessonController.editDraftLesson);

// update draft lesson file
router.post("/lesson/update/file/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftModuleLessonController.modifyDraftLessonFile);

// reorder draft Lessons
router.post("/lesson/reorder/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftModuleLessonController.OrderLessons);

// delete draft lesson
router.delete("/lesson/remove/:id", authMiddleware.authMiddleware, allowRoles("instructor"), draftModuleLessonController.removeDraftLesson);