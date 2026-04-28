'use strict';

const express = require("express");
const router = express.Router();

const searchController = require("../controllers/searchController");
const { authMiddleware } = require("../middleware/authMiddleware");

router.get("/",searchController.search);

module.exports = router;