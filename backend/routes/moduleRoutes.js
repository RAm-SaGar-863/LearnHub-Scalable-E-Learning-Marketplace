'use strict';

const express = require('express');
const router = express.Router();

const moduleController = require("../controllers/moduleController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

// create Module
router.post("/", authMiddleware.authMiddleware, roleMiddleware.allowRoles("instructor"),moduleController.moduleCreation);


// Get module of a course
router.get("/course/:courseId", moduleController.fetchModules);

// Update Module
router.patch(
    "/:id", 
    authMiddleware.authMiddleware, 
    roleMiddleware.allowRoles("instructor"), 
    moduleController.updateModule
);


router.patch(
    "/:moduleId/reorder",
    authMiddleware.authMiddleware,
    roleMiddleware.allowRoles("instructor"),
    moduleController.reOrderModule
);

router.patch(
    "/bulkreorder",
    authMiddleware.authMiddleware,
    roleMiddleware.allowRoles("instructor"),
    moduleController.bulkReorderModules
);



// Delete Module
router.delete(
    "/:id",
    authMiddleware.authMiddleware,
    roleMiddleware.allowRoles("instructor"),
    moduleController.deleteModuleController
);

module.exports = router;

