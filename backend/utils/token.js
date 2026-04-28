'use strict';


const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const generateAccessToken = (user) => {

    return jwt.sign(
        {id: user.userid, username: user.username, role: user.role, jti: crypto.randomUUID()},
        process.env.ACCESS_SECRET,
        {expiresIn: "15m"}
    );
};

const generateRefreshToken = (user) => {
    return jwt.sign(
        {id: user.userid},
        process.env.REFRESH_SECRET,
        {expiresIn: "7d"}
    );
};

module.exports = {
    generateAccessToken,
    generateRefreshToken
}



