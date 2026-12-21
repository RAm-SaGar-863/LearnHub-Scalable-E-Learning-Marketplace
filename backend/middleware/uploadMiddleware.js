'use strict';

const multer = require("multer");
const path = require("path");
const crypto = require("crypto");
const fs = require("fs");




// Ensure temp folder exists
const tempDir = path.resolve(__dirname, "../../private_storage/temp");
if (!fs.existsSync(tempDir)){
    fs.mkdirSync(tempDir, {recursive: true});
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, tempDir);
    },
    filename: (req, file, cb) => {
        const safeName = Date.now() + "-" +crypto.randomBytes(16).toString("hex") + ".pdf";
        cb(null, safeName);
    }
});

const fileFilter = (req, file, cb) => {
    if (file.originalname.startsWith(".")){
        return cb(new Error("Invalid file name"), false);
    }

    if (file.originalname.length > 100) {
        return cb(new Error("File name too long"), false);
    }

    // strict validation
    if (file.mimetype !== "application/pdf"){
        return cb(new Error("Only PDF files allowed"), false);
    }

    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== ".pdf" || file.originalname.split(".").length > 2){
        return cb(new Error("Invalid file type"), false);
    }

    cb(null, true);
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024,  // 10MB
        files: 1
    }  

});


module.exports = upload;