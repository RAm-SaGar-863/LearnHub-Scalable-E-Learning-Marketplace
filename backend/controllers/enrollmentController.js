'use strict';

const enrollmentServices = require("../services/enrollmentServices");

exports.fetchUserCourses = async (req, res) => {
    try {
        const userCourses = await enrollmentServices.getUserEnrolledCourses(req.user.id);
        if (userCourses.length === 0){
            return res.status(200).json({
                message: "No courses found",
                data: []
            });
        }

        res.status(200).json({success: true, message: "successfully fetched",data: userCourses});

    } catch (err){
        console.log("user enrolled courses fetch error: ", err);
        return res.status(500).json({success: false, message: "Internal Server Error"});
    }
};