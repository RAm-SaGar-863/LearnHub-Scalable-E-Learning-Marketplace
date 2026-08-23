'use strict';

const userServices = require("../services/userServices");
const enrollmentServices = require("../services/enrollmentServices");


exports.fetchUserProfile = async (req, res) => {
    try {
        const userId = req.user.id;
        console.log("inside fetch user profile !!!!!");
        // const { profile_pic, country, college, work } = req.body;

        const userProfile = await userServices.getUserProfile(userId);
        // console.log(userProfile);

        res.json({
            success: true,
            data: userProfile
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};


exports.updateProfile = async (req, res) => {
    try {
        const userId = req.user.id;
        let userData = {};
        
        const allowedFields = ["profile_pic", "country", "college", "work"];
        
        for (let key of allowedFields) {
            if (req.body[key] !== undefined) {
                userData[key] = req.body[key];
            }
        }
        
        
        if (userData.country && userData.country.length > 100) {
            throw new Error("Invalid country");
        }

        // optional: prevent empty update
        if (Object.keys(userData).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No fields provided to update"
            });
        }


        // if (profile_pic !== undefined) userData.profile_pic = profile_pic;
        // if (country !== undefined) userData.country = country;
        // if (college !== undefined) userData.college = college;
        // if (work !== undefined) userData.work = work;


        const updated = await userServices.updateUserProfile(userId, userData);

        res.json({
            success: true,
            data: updated
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};



exports.fetchUserDashboard = async (req, res) => {
    try {
        const userId = req.user.id;

        const [profile, courses] = await Promise.all([
            userServices.getUserProfile(userId),
            enrollmentServices.getUserEnrolledCourses(userId)
        ]);

        res.json({
            success: true,
            data: {
                profile,
                courses
            }
        });

    } catch (err) {
        console.error("dashboard error:", err);
        res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};