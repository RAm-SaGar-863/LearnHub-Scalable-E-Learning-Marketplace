'use strict';

require("dotenv").config();
const express = require('express');
const cors = require('cors');
const cron = require("node-cron");

const authRoutes = require("./routes/authRoutes");
const courseRoutes = require("./routes/courseRoutes");
const moduleRoutes = require("./routes/moduleRoutes");
const lessonRoutes = require("./routes/lessonRoutes");
const filesRoutes = require("./routes/fileRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const searchRoutes = require("./routes/searchRoutes");
const adminRoutes = require("./routes/adminRoutes");
const userRoutes = require("./routes/userRoutes");
const enrollmentRoutes = require("./routes/enrollmentRoutes");


const authServices = require("./services/authServices");
const cookieParser = require("cookie-parser");
const { globalLimiter } = require("./middleware/rateLimiter");

const path = require("path");


const app = express();

// app.use(express.static(path.join(__dirname, "../frontend")));

const corsOptions = {
    origin: [
        "http://127.0.0.1:3000",
        "http://localhost:3000",
        "http://localhost:5500",
        "http://127.0.0.1:5500",
        "http://127.0.0.1:5000",
        "http://localhost:5000"

    ],
    credentials: true
};

// ✅ Serve frontend FIRST
app.use(express.static(path.join(__dirname, "../frontend")));

// ✅ Then middleware

app.use(express.json({
  verify: (req, res, buf) => {
    req.rawBody = buf.toString();
  }
}));
// app.use(express.json());
app.use(cookieParser());

// ✅ Apply limiter ONLY to APIs
app.use("/api/v1/auth", globalLimiter);

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/courses", courseRoutes);
app.use("/api/v1/modules", moduleRoutes);
app.use("/api/v1/lessons", lessonRoutes);
app.use("/api/v1/files", filesRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/search", searchRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/enrollments", enrollmentRoutes);
app.use("/api/v1/profile", userRoutes);

app.use("/api/v1/draftCourse", userRoutes);


app.use("/files", express.static(path.join(__dirname,"private_storage")));

app.use('/images', express.static(path.join(__dirname, 'public/images')));


// ----------------------------------- Background Job Management --------------------------------------

// Refrsh token cleanup
cron.schedule("0 * * * *", async () => {
    console.log("Running token cleanup job");

    try{
        await authServices.deleteExpiredTokens();
    }catch(err){
        console.error("Cleanup error:", err);
    }
});

// Rest password token cleanup
cron.schedule("*/5 * * * *", async () => {
    console.log("Running reset password token cleanup job");

    try{
        await authServices.delRestPasswordTokens();
    }catch(err){
        console.error("Cleanup error:", err);
    }
});


// starting server
app.listen(5000, () => {
    console.log("Server running on port 5000");
});
