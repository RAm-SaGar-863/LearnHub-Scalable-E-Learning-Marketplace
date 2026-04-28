'use strict';

const fs = require("fs");
const path = require("path");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const enrollmentService = require("../services/enrollmentServices");
const lessonServices = require("../services/lessonServices");
const redisClient = require("../config/redis");

// fileController.js
exports.getFile = async (req, res) => {
    
    const lessonId = req.params.id;

    const lesson = await lessonServices.getLessonById(lessonId);
    if (!lesson){
        return res.status(404).json({message: "Lesson not found"});
    }
    const course = await lessonServices.getCourseByModuleId(lesson.module_id);
    if (!course){
        return res.status(404).json({message: "module not found"});
    }



    // 1. Check if user is enrolled
    const isEnrolled = await enrollmentService.isUserEnrolled(
        req.user.id,
        course.id
    );

    console.log("userId:", req.user.id);
    console.log("moduleId:", lesson.module_id);
    console.log("courseId:", course.id);
    console.log("isEnrolled:", isEnrolled);
    console.log("is_preview:", lesson.is_preview);

    if (!isEnrolled && !lesson.is_preview) {
        return res.status(403).json({ message: "Access denied" });
    }

    // 2. Generate short-lived token
    const token = jwt.sign(
        { lessonId, userId: req.user.id, ip : req.ip},
        process.env.FILE_SECRET,
        { expiresIn: "5m" }
    );

    //Store main token (one-time use)
    await redisClient.set(
        `file_token:${token}`,
        "valid",
        { EX: 300 } // 5 minutes
    );

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    // Restrict to one active token per user per lesson
    await redisClient.set(
        `user_active_token:${req.user.id}:${lessonId}`,
        hashedToken,
        { EX: 300 }
    );

    const fileUrl = `/file/stream?token=${token}`;

    res.json({ url: fileUrl });
};


// fileController.js

exports.streamFile = async (req, res) => {
    const token = req.query.token;

    if (!token) {
        return res.status(400).json({ message: "Token required" });
    }

    if (token.length > 500) {
        return res.status(403).json({ message: "Invalid token" });
    }

    try {
        // Verify JWT
        const decoded = jwt.verify(token, process.env.FILE_SECRET);

        console.log("jwt ip: ", decoded.ip);
        console.log("req ip: ", req.ip);


        if (decoded.ip !== req.ip){
            return res.status(403).json({message: "IP mismatch"});
        }
        console.log("jwt userid: ", decoded.userId);
        console.log("req userid: ", req.user?.id);


        if (decoded.userId !== req.user?.id){
            return res.status(403).json({message: "User mismatch"});
        }
        
        // Check active token matches
        const activeToken = await redisClient.get(
            `user_active_token:${decoded.userId}:${decoded.lessonId}`
        );

        const hashedIncoming = crypto.createHash("sha256").update(token).digest("hex");

        if (activeToken !== hashedIncoming) {
            return res.status(403).json({ message: "Token replaced or invalid" });
        }

        //Check Redis and delete  (IMPORTANT)
        // const tokenStatus = await redisClient.sendCommand(["GETDEL", `file_token:${token}`]);
        const tokenStatus = await redisClient.eval(
                `
                local val = redis.call("GET", KEYS[1])
                if val then
                    redis.call("DEL", KEYS[1])
                end
                return val
                `,
                {
                    keys: [`file_token:${token}`]
                }
        );

        if (!tokenStatus) {
            return res.status(403).json({ message: "Token already used or expired" });
        }

        
        const lesson = await lessonServices.getLessonById(decoded.lessonId);
        if (!lesson){
            return res.status(404).json({message: "Lesson not Found"});
        }

        const course = await lessonServices.getCourseByModuleId(lesson.module_id);
        if (!course){
            return res.status(404).json({message: "module not found"});
        }

        const isEnrolled = await enrollmentService.isUserEnrolled(req.user?.id, course.id);
        if (!isEnrolled && !lesson.is_preview){
            return res.status(403).json({message: "Access Revoked"});
        }


        const filePath = lesson.content_url;

        const baseDir = path.resolve(__dirname, "../../private_storage");
        const resolvedPath = path.resolve(baseDir, filePath);

        if (!resolvedPath.startsWith(baseDir)){
            return res.status(403).json({message: "Access Denied"});
        }

        if (!fs.existsSync(resolvedPath)){
            return res.status(404).json({message: "File not found"});
        }

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", "inline");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "no-store");

        // stream file
        const stream = fs.createReadStream(resolvedPath);
        
        stream.on("error", (err) => {
            console.error("Stream error: ", err);
            res.status(500).end("File stream error");
        });

        stream.pipe(res);

    } catch (err) {
        console.log("file stream err:", err);
        return res.status(403).json({ message: "Invalid or expired token" });
    }
};

