'use strict';

const bcrypt = require("bcrypt");
const crypto = require("crypto");
const authServices = require('../services/authServices');
const {generateAccessToken, generateRefreshToken} = require("../utils/token"); 
const jwt = require("jsonwebtoken");
const redisClient = require("../config/redis");
const hashToken = require("../utils/hashToken");

const db = require("../config/db");
const path = require("path");



exports.register = async (req, res) => {
    
    const {username, email,password} = req.body;

    const existingUser = await authServices.findUserByMail(email);

    if (existingUser){
        return res.status(409).json({message: "User already exists"});
    }
    

    try{
        await authServices.createUser(username, email, password);

        return res.json({message: "User Registered"});
    } catch(err){
        console.error("register err: ", err);
        if (err.message === "User already exists"){
            return res.status(409).json({message: err.message});
        }
        return res.status(500).json({message: "Server error"});
            
    }
};

exports.login = async (req, res) => {
    const {userMail, password} = req.body;

    try{
        const user = await authServices.findUserByMail(userMail);
        if (!user){
            return res.status(401).json({message: "Invalid credentials"});
        }

        const userId = user.userid;
        console.log("login userid: ", userId);
    
        const valid = await bcrypt.compare(password, user.password);
        if (!valid){
            return res.status(401).json({message: "Invalid credentials"});
        }
    
        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);
        const refreshHash = hashToken(refreshToken);

        // CREATE TOKEN FAMILY
        const familyId = crypto.randomUUID();

        const createdAt = new Date();
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

        const client = await db.connect();

        try{
            await client.query("BEGIN");

            await authServices.revokeAllUserTokens(client, userId);

            await authServices.storeRefreshToken({
                client,
                userId, 
                token_hash: refreshHash,
                family_id: familyId,
                revoked: false, 
                created_at: createdAt, 
                expires_at: expiresAt
            });

            await client.query("COMMIT");
        } catch(err){
            await client.query("ROLLBACK");
            throw err;
        } finally{
            client.release();
        }

        // Redis Session Cache 

        const ttl = 7*24*60*60 + Math.floor(Math.random()*300); // TTL jitter
        
        await redisClient.set(
            `session:${refreshHash}`,
            JSON.stringify({
                hash:refreshHash,
                family: familyId,
                revoked: false
            }),
            {EX: ttl}
        );

        res.cookie("refreshToken", refreshToken, {
            httpOnly: true,
            secure: false,
            sameSite: "lax",
            path: "/",
            maxAge: 7*24*60*60*1000
        });

    
        res.json({
            accessToken
        });
    } catch(err){
        console.error("Login error:", err);
        res.status(500).json({message: "server error"})
    }

}



exports.refreshToken = async (req, res) => {

    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken){
        return res.status(401).json({message: "No refresh token"});
    }

    const client = await db.connect();

    
    try{
        const decoded = jwt.verify(refreshToken, process.env.REFRESH_SECRET);
        const userId = decoded.id;
        const refreshHash = hashToken(refreshToken);
        const ttl = 7*24*60*60 + Math.floor(Math.random()*300);

        const user = await authServices.findUserById(userId);

        await client.query("BEGIN");

        // Lock row
        const dbToken = await authServices.findTokenWithLock(client, refreshHash);

        if (!dbToken){
            await client.query("ROLLBACK");
            return res.status(403).json({message: "Invalid session"});
        }


        // Reuse Detection
        if (dbToken.revoked){
            await authServices.revokeFamily(client, dbToken.family_id);
            await client.query("COMMIT");

            await redisClient.del(`session:${refreshHash}`);

            return res.status(403).json({
                message: "Refresh token reuse detected. Login again."
            });
        }


        
        // Rotate Token
        await authServices.revokeToken(client, refreshHash);
        
        const newAccessToken = generateAccessToken(user);
        const newRefreshToken = generateRefreshToken(user);

        const newHash = hashToken(newRefreshToken);

        console.log("REFRESH");
        console.log("Incoming:", refreshHash);
        console.log("DB revoked:", dbToken.revoked);
        console.log("New:", newHash);
    
        const createdAt = new Date();
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

        
    
        await authServices.storeRefreshToken({
                client,
                userId, 
                token_hash: newHash,
                family_id: dbToken.family_id,
                revoked: false, 
                created_at: createdAt, 
                expires_at: expiresAt
        });

        await client.query("COMMIT");
    
        // redis cache update after commit
        await redisClient.del(`session:${refreshHash}`);
        await redisClient.set(
            `session:${newHash}`,
            JSON.stringify({
                hash: newHash,
                family: dbToken.family_id,
                revoked: false
            }),
            {EX: ttl}
        );

        res.cookie("refreshToken", newRefreshToken, {
            httpOnly: true,
            secure: false,
            sameSite: "lax",
            path: "/",
            maxAge: 7*24*60*60*1000
        })
    
        res.json({
            accessToken: newAccessToken
        });

    } catch(err){
        await client.query("ROLLBACK");
        res.status(403).json({message: "Invalid Refresh token"});
    }finally{
        client.release();
    }
}


exports.logout = async (req, res) => {
    const authHeader = req.headers.authorization
    
    if (!authHeader || !authHeader.startsWith("Bearer ")){
        return res.status(400).json({message:"Authorization header missing"});
    }

    const accessToken = authHeader.split(" ")[1];
    const refreshtoken = req.cookies.refreshToken;

    // BLACKLIST ACCESS TOKEN

    try{

        if (accessToken){
            const decoded = jwt.verify(accessToken, process.env.ACCESS_SECRET);
            if (decoded && decoded.exp){
                const expiry = decoded.exp - Math.floor(Date.now()/1000);
                const ttl = expiry + Math.floor(Math.random()*30);
                if (expiry > 0){
    
                    const accessHash = hashToken(accessToken);
                    await redisClient.set(`blacklist:${accessHash}`, "1", {EX:ttl});
                }
            }
        }
    
        // REVOKE REFRESH TOKEN
        if (refreshtoken){
            const client = await db.connect();
    
            try{
                await client.query("BEGIN");
                // 🔥 Revoke ALL refresh tokens for this user
                const decoded = jwt.verify(refreshtoken, process.env.REFRESH_SECRET);
                const userId = decoded.id;

                console.log("LOGOUT");
                console.log("User:", userId);

                await authServices.revokeAllUserTokens(client, userId);
                
                await client.query("COMMIT");

    
                // const keys = await redisClient.keys(`session:*`);
                //     for (const key of keys) {
                //         const session = JSON.parse(await redisClient.get(key));
                //         if (session.userId === userId) {
                //             await redisClient.del(key);
                //         }
                //     }     
                
            }catch(err){
                await client.query("ROLLBACK");
            }finally{
                client.release();
            }
        }


        res.clearCookie("refreshToken");
    
        res.json({message: "Logged out"});

    } catch(err){
        return res.status(500).json({message: "Logout failed"});
    }
}


exports.forgotPassword = async (req, res) => {
    const {userid} = req.body;

    const user = await authServices.findUserById(userid);

    //prevent user enumeration
    if (!user){
        return res.json({message: "If account exists, email sent"});
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    const tokenHash = crypto.createHash("sha256").update(resetToken).digest("hex");

    const createdAt = new Date();
    const expiresAt = new Date(Date.now() + 4 * 60 * 1000);
    
    await authServices.storePasswordReset({
        userid,
        token_hash: tokenHash,
        used: false,
        created_at: createdAt,
        expires_at: expiresAt, 
    });

    const resetLink = `http://localhost:5000/resetPassword.html?token=${resetToken}`;

    console.log("Reset link: ", resetLink);

    res.json({message: "If account exists, email sent"});
}

exports.resetPassword = async (req, res) => {
    const {token, newPassword} = req.body;

    console.log("TOKEN RECEIVED:", token);
    console.log("PASSWORD RECEIVED:", newPassword);

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

    const client = await db.connect();

    try{
        await client.query("BEGIN");

        const reset = await authServices.findValidResetToken(client, tokenHash);

        if (!reset){
            await client.query("ROLLBACK");
            return res.status(400).json({message: "Invalid or expired token"});
        }

        // mark token as used
        await authServices.markResetTokenUsed(client, tokenHash);

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await authServices.updatePassword(client, reset.userid, hashedPassword);

        //revoke all sessions
        await authServices.revokeAllUserTokens(client, reset.userid);

        await client.query("COMMIT");

        res.json({message: "Password updated successfully"});
    } catch(err){
        await client.query("ROLLBACK");
        console.error("error", err);
        res.status(500).json({message: "Server error"});
    }finally{
        client.release();
    }
}

exports.updateRoleController = async (req, res) => {
    try{
        const userId = decodeURIComponent(req.params.id)
        const {role} = req.body;

        const allowedRoles = ["student", "teacher", "admin"];

        if (!allowedRoles.includes(role)){
            return res.status(400).json({message: "Invalid role"});
        }

        await authServices.updateUserRole(userId, role);

        res.json({message: "Role updated successfully"});
    } catch(err){
        console.error("update role Error: ", err);
        res.status(500).json({message: "Server error"});
    }
}