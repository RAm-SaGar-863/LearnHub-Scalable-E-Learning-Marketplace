'use strict';

const express = require("express");
const router = express.Router();

const lessonController = require("../controllers/lessonController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const uploadMW = require("../middleware/uploadMiddleware");


router.get("/module/:moduleId", lessonController.fetchLessons);

router.get("/lesson/:lessonId", lessonController.fetchLesson);

// upload lesson
router.post(
    "/upload", 
    authMiddleware.authMiddleware, 
    roleMiddleware.allowRoles("instructor"),
    uploadMW.single("file"), 
    lessonController.lessonCreation
);

router.patch(
    "/:lessonId/file",
    authMiddleware.authMiddleware,
    roleMiddleware.allowRoles("instructor"),
    uploadMW.single("file"),
    lessonController.updateFile
);

router.patch(
    "/:lessonId/data",
    authMiddleware.authMiddleware,
    roleMiddleware.allowRoles("instructor"),
    lessonController.updateLessonMataData
);

router.patch(
    "/:lessonId/reorder",
    authMiddleware.authMiddleware,
    roleMiddleware.allowRoles("instructor"),
    lessonController.reOrderLesson
);

router.patch(
    "/bulkreorder",
    authMiddleware.authMiddleware,
    roleMiddleware.allowRoles("instructor"),
    lessonController.bulkReorderLessons
);

router.patch(
    "/:lessonId/finished",
    authMiddleware.authMiddleware,
    lessonController.markLessonComplete
);



router.get("/test", (req, res) => {
    res.send("Lesson route working");
});

// Delete Lesson
router.delete(
    "/:id",
    authMiddleware.authMiddleware,
    roleMiddleware.allowRoles("instructor"),
    roleMiddleware.isCourseOwner,
    lessonController.deleteLessonController
);

module.exports = router;