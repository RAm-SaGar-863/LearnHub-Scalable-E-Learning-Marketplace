'use strict';


const jwt = require("jsonwebtoken");
const redisClient = require("../config/redis");
const hashToken = require("../utils/hashToken");
const db = require("../config/db");


// Access token autharization
exports.authMiddleware = async (req, res, next) => {

    console.log("Auth Header:", req.headers.authorization);
    const authHeader = req.headers.authorization;

    if (!authHeader){
        return res.status(401).send("Token missing");
    }

    const parts = authHeader.split(" ");

    if (parts.length !== 2 || parts[0] !== "Bearer") {
        return res.status(401).json({message: "Invalid authorization format"});
    }

    const accessToken = parts[1];



    if (!accessToken) {
        return res.status(401).send("Token missing");
    }

    const accessTokenHash = hashToken(accessToken);

    try{
         // 1. Verify JWT (PRIMARY)
        const decoded = jwt.verify(accessToken, process.env.ACCESS_SECRET);
        
        // 2. Check Redis blacklist (FAST)
        let isBlackListed = null;
        try {
            isBlackListed = await redisClient.get(`blacklist:${accessTokenHash}`);
        } catch (err) {
            console.error("Redis error:", err);
        }
        
        if(isBlackListed){
            return res.status(401).json({message: "Token revoked"});
        }

        
        // 3. Fetch fresh user data
        const userResult = await db.query(
            `SELECT userid, role, is_blocked FROM auth.users WHERE userid = $1`,
            [decoded.id]
        );

        if (userResult.rows.length === 0) {
            return res.status(401).json({ message: "User not found" });
        }

        const user = userResult.rows[0];

        if (user.is_blocked) {
            return res.status(403).json({ message: "User is blocked" });
        }


        // ✅ Redis restart case:
        // If Redis lost data → blacklist is empty
        // But JWT is still valid → we allow request
        // (Because access token is short-lived)
        
        req.user = {
            id: user.userid,
            role: user.role
        }

        next()

    } catch(err){
        console.log("JWT ERROR:", err.message);
        res.status(401).json({message:"Invalid or expired token"});
    }

}



// middleware/sanitizeUserInput.js
exports.removeRoleField = (req, res, next) => {
    if (req.body && req.body.role) {
        delete req.body.role;
    }
    next();
};


exports.blockRoleField = (req, res, next) => {
    if (req.body && Object.prototype.hasOwnProperty.call(req.body, "role")) {
        return res.status(400).json({
            message: "Role cannot be set manually"
        });
    }
    next();
};