'use strict';


const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const fileController = require("../controllers/fileController");
const rateLimit = require("../middleware/rateLimiter");


router.get("/lesson/:id/file", authMiddleware.authMiddleware, fileController.getFile);

router.get("/file/stream", rateLimit.fileLimiter, authMiddleware.authMiddleware, fileController.streamFile);

module.exports = router;