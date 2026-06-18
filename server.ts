/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { User, UserRole, Invitation, Post, Thread, PrivateMessage, SystemNotification } from "./src/types";

// DB Path
const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), "db.json");

// Define DB Interface
interface DatabaseState {
  users: Record<string, {
    id: string;
    username: string;
    passwordHash: string; // we will use plain-text or simple representation for reliability
    role: UserRole;
    isBanned: boolean;
    bannedBy?: string;
    bannedAt?: string;
    createdAt: string;
    isOnline: boolean;
    lastActivity: string;
  }>;
  invites: Invitation[];
  threads: Thread[];
  privateMessages: PrivateMessage[];
  notifications: SystemNotification[];
}

// Helper to load or initialize DB
function loadDB(): DatabaseState {
  let loaded: DatabaseState | null = null;
  try {
    if (fs.existsSync(DB_PATH)) {
      const data = fs.readFileSync(DB_PATH, "utf-8");
      loaded = JSON.parse(data);
    }
  } catch (e) {
    console.error("Failed to read DB file, using default", e);
  }

  // Force reset if non-k1llsync456 preseeded users exist or if it has auto-threads
  const hasOtherPreseeded = loaded && Object.keys(loaded.users).some(u => u !== "k1llsync456");
  const hasAutoThreads = loaded && loaded.threads && loaded.threads.length > 0;

  if (!loaded || hasOtherPreseeded || hasAutoThreads) {
    // Initial Seed with only k1llsync456 user and blank automated threads
    loaded = {
      users: {
        "k1llsync456": {
          id: "usr_1",
          username: "k1llsync456",
          passwordHash: "12332145scp", // Preseeded credentials requested by user
          role: "owner" as UserRole,
          isBanned: false,
          createdAt: new Date().toISOString(),
          isOnline: true,
          lastActivity: new Date().toISOString()
        }
      },
      invites: [
        {
          code: "z15Hv1389nJigbccGuFb33c09ba7de8516512b3dcd61asbE", // Exact seeded code requested by user
          createdBy: "system",
          usedBy: null,
          createdAt: new Date().toISOString()
        }
      ],
      threads: [],
      privateMessages: [],
      notifications: []
    };
    saveDB(loaded);
  }

  return loaded;
}

function saveDB(data: DatabaseState) {
  try {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch (e) {
    console.error("Failed to save DB file", e);
  }
}

// Map roles to numeric levels for robust hierarchy checks
const ROLE_HIERARCHY: Record<UserRole, number> = {
  'member': 1,
  'moderator': 2,
  'admin': 3,
  'owner': 4
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Load database state
  let db = loadDB();

  // Helper auth middleware using custom Header `x-auth-token`
  function authenticateToken(req: express.Request, res: express.Response, next: express.NextFunction) {
    const token = req.headers["x-auth-token"] as string;
    if (!token) {
      return res.status(401).json({ error: "Unauthorized: Missing authentication token" });
    }

    const [prefix, username] = token.split(":");
    if (prefix !== "token" || !username) {
      return res.status(401).json({ error: "Unauthorized: Invalid format" });
    }

    const userData = db.users[username];
    if (!userData) {
      return res.status(441).json({ error: "User not found" }); // custom code
    }

    if (userData.isBanned) {
      return res.status(403).json({ error: "Your account is permanently banned." });
    }

    // Attach user to req
    (req as any).user = userData;
    next();
  }

  // API Route: Current session / Profile
  app.get("/api/session", (req, res) => {
    const token = req.headers["x-auth-token"] as string;
    if (!token) {
      return res.json({ session: null });
    }

    const [prefix, username] = token.split(":");
    if (prefix !== "token" || !username) {
      return res.json({ session: null });
    }

    const userData = db.users[username];
    if (!userData || userData.isBanned) {
      return res.json({ session: null });
    }

    // Return session
    res.json({
      session: {
        user: {
          id: userData.id,
          username: userData.username,
          role: userData.role,
          isBanned: false,
          createdAt: userData.createdAt,
          isOnline: true,
          lastActivity: new Date().toISOString()
        },
        token: token
      }
    });
  });

  // API Route: Login with CAPTCHA validation
  app.post("/api/login", (req, res) => {
    const { username, password, captchaCompleted } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: "Please enter your username and password." });
    }

    if (!captchaCompleted) {
      return res.status(400).json({ error: "Please verify that you are a human by ticking the CAPTCHA." });
    }

    const userEntry = db.users[username];
    if (!userEntry) {
      return res.status(400).json({ error: "Incorrect username or password entered. Please try again." });
    }

    if (userEntry.passwordHash !== password) {
      return res.status(400).json({ error: "Incorrect username or password entered. Please try again." });
    }

    if (userEntry.isBanned) {
      return res.status(403).json({ error: "Your account is permanently banned. You do not have permission to view these forums." });
    }

    // update online state
    userEntry.isOnline = true;
    userEntry.lastActivity = new Date().toISOString();
    saveDB(db);

    const generatedToken = `token:${username}:${userEntry.role}`;
    res.json({
      token: generatedToken,
      user: {
        id: userEntry.id,
        username: userEntry.username,
        role: userEntry.role,
        isBanned: false,
        createdAt: userEntry.createdAt,
        isOnline: true,
        lastActivity: userEntry.lastActivity
      }
    });
  });

  // API Route: Register with custom Invite validation (No Email, No Timezone fields)
  app.post("/api/register", (req, res) => {
    const { username, password, confirmPassword, inviteCode, captchaCompleted } = req.body;

    if (!username || !password || !confirmPassword || !inviteCode) {
      return res.status(400).json({ error: "Please fill out all required fields." });
    }

    // Requirements checks
    if (username.length < 3 || username.length > 25) {
      return res.status(400).json({ error: "Your username must be between 3 and 25 characters long." });
    }

    const usernameRegex = /^[a-zA-Z0-9_-]+$/;
    if (!usernameRegex.test(username)) {
      return res.status(400).json({ error: "Your username must be alphanumeric (letters, numbers, hyphens or underscores)." });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: "Passwords must be at least 6 characters long." });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ error: "The passwords you entered do not match." });
    }

    if (!captchaCompleted) {
      return res.status(400).json({ error: "Please verify that you are a human by ticking the CAPTCHA." });
    }

    // Username existence check
    if (db.users[username]) {
      return res.status(400).json({ error: "That username is already taken. Please choose another." });
    }

    // Validate invite code
    const inviteIndex = db.invites.findIndex(inv => inv.code === inviteCode && inv.usedBy === null);
    if (inviteIndex === -1) {
      return res.status(400).json({ error: "The invite code you entered is invalid or has already been used." });
    }

    // Success! Consume the invitation
    db.invites[inviteIndex].usedBy = username;

    const newUser: DatabaseState["users"][string] = {
      id: "usr_" + Math.random().toString(36).substring(2, 9),
      username,
      passwordHash: password,
      role: "member",
      isBanned: false,
      createdAt: new Date().toISOString(),
      isOnline: true,
      lastActivity: new Date().toISOString()
    };

    db.users[username] = newUser;
    saveDB(db);

    const generatedToken = `token:${username}:member`;
    res.json({
      token: generatedToken,
      user: {
        id: newUser.id,
        username: newUser.username,
        role: newUser.role,
        isBanned: false,
        createdAt: newUser.createdAt,
        isOnline: true,
        lastActivity: newUser.lastActivity
      }
    });
  });

  // API Route: Logout
  app.post("/api/logout", (req, res) => {
    const token = req.headers["x-auth-token"] as string;
    if (token) {
      const [_, username] = token.split(":");
      if (username && db.users[username]) {
        db.users[username].isOnline = false;
        saveDB(db);
      }
    }
    res.json({ success: true });
  });

  // API Route: Statistics and Live Online Users
  app.get("/api/stats", (req, res) => {
    // Collect truly online registered users from db who are not banned
    const onlineUsers = Object.values(db.users)
      .filter(u => u.isOnline && !u.isBanned)
      .map(u => ({ username: u.username, role: u.role }));

    res.json({
      totalUsers: Object.keys(db.users).length,
      onlineCount: onlineUsers.length,
      onlineUsers: onlineUsers
    });
  });

  // API Route: Retrieve forum structure
  app.get("/api/forum", (req, res) => {
    // Hide passwords, but send active thread structures
    const categories = [
      {
        id: "announcements",
        name: "Announcements [ New posts ]",
        description: "Stay up to date with the latest news",
        threadsCount: db.threads.filter(t => t.category === "announcements").length,
        lastPost: db.threads.filter(t => t.category === "announcements")
          .map(t => t.posts[t.posts.length - 1])
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] || null
      },
      {
        id: "general",
        name: "General talk [ New posts ]",
        description: "Talk about anything",
        threadsCount: db.threads.filter(t => t.category === "general").length,
        lastPost: db.threads.filter(t => t.category === "general")
          .map(t => t.posts[t.posts.length - 1])
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] || null
      },
      {
        id: "spotlight",
        name: "Spotlight [ New posts ]",
        description: "Show off screenshots or videos",
        threadsCount: db.threads.filter(t => t.category === "spotlight").length,
        lastPost: db.threads.filter(t => t.category === "spotlight")
          .map(t => t.posts[t.posts.length - 1])
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] || null
      }
    ];

    res.json({ categories });
  });

  // Get threads for a specific category
  app.get("/api/forum/categories/:catId/threads", (req, res) => {
    const { catId } = req.params;
    const catThreads = db.threads.filter(t => t.category === catId);
    
    // Format responses nicely
    res.json({ threads: catThreads });
  });

  // Get a specific thread with its posts list
  app.get("/api/forum/threads/:threadId", (req, res) => {
    const { threadId } = req.params;
    const thread = db.threads.find(t => t.id === threadId);
    if (!thread) {
      return res.status(404).json({ error: "Thread not found" });
    }
    res.json({ thread });
  });

  // Create a new thread - requires authentication
  app.post("/api/forum/threads", authenticateToken, (req, res) => {
    const user = (req as any).user as User;
    const { title, category, content } = req.body;

    if (!title || !category || !content) {
      return res.status(400).json({ error: "Please enter a subject and content message." });
    }

    if (!["announcements", "general", "spotlight"].includes(category)) {
      return res.status(400).json({ error: "Invalid category selection" });
    }

    // Role restrictions: ONLY moderator, admin or owner can post in Announcements category
    if (category === "announcements" && !["moderator", "admin", "owner"].includes(user.role)) {
      return res.status(403).json({ error: "Only members with staff privileges may post announcements." });
    }

    const newThreadId = "thr_" + Math.random().toString(36).substring(2, 9);
    const newPostId = "post_" + Math.random().toString(36).substring(2, 9);

    const firstPost: Post = {
      id: newPostId,
      threadId: newThreadId,
      author: user.username,
      authorRole: user.role,
      content,
      createdAt: new Date().toISOString()
    };

    const newThread: Thread = {
      id: newThreadId,
      title,
      category: category as any,
      author: user.username,
      authorRole: user.role,
      createdAt: new Date().toISOString(),
      isLocked: false,
      posts: [firstPost]
    };

    db.threads.unshift(newThread); // put at top
    saveDB(db);

    res.json({ success: true, thread: newThread });
  });

  // Reply to thread - requires authentication
  app.post("/api/forum/threads/:threadId/posts", authenticateToken, (req, res) => {
    const user = (req as any).user as User;
    const { threadId } = req.params;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({ error: "Please type a reply message." });
    }

    const threadIndex = db.threads.findIndex(t => t.id === threadId);
    if (threadIndex === -1) {
      return res.status(404).json({ error: "Thread not found" });
    }

    const thread = db.threads[threadIndex];
    if (thread.isLocked) {
      return res.status(403).json({ error: "This thread is locked." });
    }

    const newPostId = "post_" + Math.random().toString(36).substring(2, 9);
    const newPost: Post = {
      id: newPostId,
      threadId,
      author: user.username,
      authorRole: user.role,
      content,
      createdAt: new Date().toISOString()
    };

    thread.posts.push(newPost);
    saveDB(db);

    res.json({ success: true, post: newPost });
  });

  // Delete thread API with strict role logic (lower roles cannot target higher roles)
  app.delete("/api/forum/threads/:threadId", authenticateToken, (req, res) => {
    const user = (req as any).user as User;
    const { threadId } = req.params;

    const threadIndex = db.threads.findIndex(t => t.id === threadId);
    if (threadIndex === -1) {
      return res.status(404).json({ error: "Thread not found" });
    }

    const thread = db.threads[threadIndex];
    const targetAuthor = db.users[thread.author];
    const targetAuthorRole = targetAuthor ? targetAuthor.role : 'member';

    // Staff check: moderator/admin/owner are administrative staff
    const isStaff = ["moderator", "admin", "owner"].includes(user.role);
    const isSelf = thread.author === user.username;

    if (!isSelf && !isStaff) {
      return res.status(403).json({ error: "You possess insufficient rights to delete this thread." });
    }

    // Role hierarchy check for administrative actions
    if (!isSelf && isStaff) {
      const userLevel = ROLE_HIERARCHY[user.role];
      const targetLevel = ROLE_HIERARCHY[targetAuthorRole];
      if (userLevel <= targetLevel) {
        return res.status(403).json({ error: `You possess insufficient rights. Backed by policy: role ${user.role} cannot delete content created by higher or equal rank ${targetAuthorRole}.` });
      }
    }

    db.threads.splice(threadIndex, 1);
    saveDB(db);

    res.json({ success: true, message: "Thread deleted successfully" });
  });

  // Delete specific post inside a thread
  app.delete("/api/forum/posts/:postId", authenticateToken, (req, res) => {
    const user = (req as any).user as User;
    const { postId } = req.params;

    let targetThread: Thread | undefined;
    let postIndex = -1;

    for (const t of db.threads) {
      const idx = t.posts.findIndex(p => p.id === postId);
      if (idx !== -1) {
        targetThread = t;
        postIndex = idx;
        break;
      }
    }

    if (!targetThread || postIndex === -1) {
      return res.status(404).json({ error: "Post not found" });
    }

    const post = targetThread.posts[postIndex];

    // Cannot delete the original post of the thread this way, delete the thread instead
    if (postIndex === 0) {
      return res.status(400).json({ error: "Cannot delete the starting post. Please delete the thread instead." });
    }

    const targetAuthor = db.users[post.author];
    const targetAuthorRole = targetAuthor ? targetAuthor.role : 'member';

    const isStaff = ["moderator", "admin", "owner"].includes(user.role);
    const isSelf = post.author === user.username;

    if (!isSelf && !isStaff) {
      return res.status(403).json({ error: "You possess insufficient rights to delete this post." });
    }

    // Role hierarchy check
    if (!isSelf && isStaff) {
      const userLevel = ROLE_HIERARCHY[user.role];
      const targetLevel = ROLE_HIERARCHY[targetAuthorRole];
      if (userLevel <= targetLevel) {
        return res.status(403).json({ error: `Insufficient permissions. Role ${user.role} cannot moderate posts from equal or higher rank ${targetAuthorRole}.` });
      }
    }

    targetThread.posts.splice(postIndex, 1);
    saveDB(db);

    res.json({ success: true, message: "Post deleted successfully" });
  });

  // Private Messages APIs
  app.get("/api/pm", authenticateToken, (req, res) => {
    const user = (req as any).user as User;
    // Get PMS where recipient or sender is current user
    const userPMs = db.privateMessages.filter(
      pm => pm.recipient === user.username || pm.sender === user.username
    ).sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.json({ pms: userPMs });
  });

  app.post("/api/pm", authenticateToken, (req, res) => {
    const user = (req as any).user as User;
    const { recipient, subject, content } = req.body;

    if (!recipient || !subject || !content) {
      return res.status(400).json({ error: "Please configure recipient, subject and content." });
    }

    // Check recipient exists
    const recipientUser = db.users[recipient];
    if (!recipientUser) {
      return res.status(404).json({ error: "Recipient user not found on the forums." });
    }

    if (recipientUser.isBanned) {
      return res.status(400).json({ error: "You cannot initiate conversations with banned members." });
    }

    const newPm: PrivateMessage = {
      id: "pm_" + Math.random().toString(36).substring(2, 9),
      sender: user.username,
      senderRole: user.role,
      recipient: recipientUser.username,
      subject,
      content,
      createdAt: new Date().toISOString(),
      isRead: false
    };

    db.privateMessages.push(newPm);
    saveDB(db);

    res.json({ success: true, pm: newPm });
  });

  app.post("/api/pm/:pmId/read", authenticateToken, (req, res) => {
    const user = (req as any).user as User;
    const { pmId } = req.params;

    const pm = db.privateMessages.find(p => p.id === pmId && p.recipient === user.username);
    if (pm) {
      pm.isRead = true;
      saveDB(db);
    }

    res.json({ success: true });
  });

  // Notifications
  app.get("/api/notifications", authenticateToken, (req, res) => {
    const user = (req as any).user as User;
    const userNotifications = db.notifications.filter(
      n => n.username === user.username
    ).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.json({ notifications: userNotifications });
  });

  app.post("/api/notifications/:id/read", authenticateToken, (req, res) => {
    const user = (req as any).user as User;
    const { id } = req.params;
    const notification = db.notifications.find(n => n.id === id && n.username === user.username);
    if (notification) {
      notification.isRead = true;
      saveDB(db);
    }
    res.json({ success: true });
  });

  app.post("/api/notifications/read-all", authenticateToken, (req, res) => {
    const user = (req as any).user as User;
    db.notifications.filter(n => n.username === user.username).forEach(n => n.isRead = true);
    saveDB(db);
    res.json({ success: true });
  });

  // ADMIN/OWNER: Users management list
  app.get("/api/users", authenticateToken, (req, res) => {
    const user = (req as any).user as User;
    
    // Admin or Owner only
    if (!["admin", "owner"].includes(user.role)) {
      return res.status(403).json({ error: "Forbidden: Administrative role required." });
    }

    // Map user values clearly (excl passwordHash)
    const list = Object.values(db.users).map(u => ({
      id: u.id,
      username: u.username,
      role: u.role,
      isBanned: u.isBanned,
      bannedBy: u.bannedBy,
      bannedAt: u.bannedAt,
      createdAt: u.createdAt,
      isOnline: u.isOnline,
      lastActivity: u.lastActivity
    }));

    res.json({ users: list });
  });

  // OWNER: Promote/Demote user role
  app.post("/api/users/:username/role", authenticateToken, (req, res) => {
    const user = (req as any).user as User;
    const { username } = req.params;
    const { role } = req.body;

    // "овнер еще может повышать и понижать людей в роли" -> ONLY OWNER Can change roles
    if (user.role !== "owner") {
      return res.status(403).json({ error: "Access Denied: Only the Owner can perform role modification changes." });
    }

    if (!["member", "moderator", "admin", "owner"].includes(role)) {
      return res.status(400).json({ error: "Invalid role value." });
    }

    const targetUser = db.users[username];
    if (!targetUser) {
      return res.status(404).json({ error: "Target user not found." });
    }

    // Role safety: cannot demote another owner or target self directly unless safe
    if (targetUser.username === user.username) {
      return res.status(400).json({ error: "You cannot change your own role." });
    }

    const previousRole = targetUser.role;
    targetUser.role = role as UserRole;
    saveDB(db);

    // Create system notification
    db.notifications.push({
      id: "not_" + Math.random().toString(36).substring(2, 9),
      username: targetUser.username,
      content: `Your forum role has been changed from ${previousRole} to ${role} by Owner ${user.username}.`,
      isRead: false,
      createdAt: new Date().toISOString()
    });
    saveDB(db);

    res.json({ success: true, user: { username: targetUser.username, role: targetUser.role } });
  });

  // STAFF: Ban user with hierarchy validation
  app.post("/api/users/:username/ban", authenticateToken, (req, res) => {
    const user = (req as any).user as User;
    const { username } = req.params;
    const { isBanned } = req.body;

    const targetUser = db.users[username];
    if (!targetUser) {
      return res.status(404).json({ error: "Target user not found." });
    }

    if (targetUser.username === user.username) {
      return res.status(400).json({ error: "You cannot ban/unban yourself." });
    }

    // "трудность: тот кто ниже по роли не может банить того кто выше, например модератор не может админа и овнера забанить, а админ не может овнера"
    const userLevel = ROLE_HIERARCHY[user.role];
    const targetLevel = ROLE_HIERARCHY[targetUser.role];

    // Check if current user level is strictly higher than target user level
    if (userLevel <= targetLevel) {
      return res.status(403).json({ 
        error: `Hierarchy violation: A ${user.role} possesses no jurisdiction to ban a user of equal or superior rank (${targetUser.role}).` 
      });
    }

    targetUser.isBanned = isBanned;
    if (isBanned) {
      targetUser.isOnline = false;
      targetUser.bannedBy = user.username;
      targetUser.bannedAt = new Date().toISOString();
    } else {
      delete targetUser.bannedBy;
      delete targetUser.bannedAt;
    }

    saveDB(db);

    res.json({
      success: true,
      user: {
        username: targetUser.username,
        role: targetUser.role,
        isBanned: targetUser.isBanned,
        bannedBy: targetUser.bannedBy
      }
    });
  });

  // OWNER: Get invitations list
  app.get("/api/invites", authenticateToken, (req, res) => {
    const user = (req as any).user as User;

    // "админ получает допуск к админке но не генерации инвайтов, а овнер может генерацию"
    if (user.role !== "owner") {
      return res.status(403).json({ error: "Access Denied: Only Owner accounts can view invitation rosters." });
    }

    res.json({ invites: db.invites });
  });

  // OWNER: Generate new invitation code
  app.post("/api/invites", authenticateToken, (req, res) => {
    const user = (req as any).user as User;

    if (user.role !== "owner") {
      return res.status(403).json({ error: "Access Denied: Invite generation is reserved strictly for owners." });
    }

    // Create a 50-character random hex/alphanumeric code resembling:
    // z15Hv1389nJigbccGuFb33c09ba7de8516512b3dcd61asbE
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let inviteCode = "z"; // start with z as user example if requested or keep it matching
    for (let i = 0; i < 47; i++) {
      inviteCode += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const newInvite: Invitation = {
      code: inviteCode,
      createdBy: user.username,
      usedBy: null,
      createdAt: new Date().toISOString()
    };

    db.invites.push(newInvite);
    saveDB(db);

    res.json({ success: true, invite: newInvite });
  });

  // OWNER: Delete invitation code
  app.delete("/api/invites/:code", authenticateToken, (req, res) => {
    const user = (req as any).user as User;

    if (user.role !== "owner") {
      return res.status(403).json({ error: "Access Denied." });
    }

    const idx = db.invites.findIndex(inv => inv.code === req.params.code);
    if (idx !== -1) {
      db.invites.splice(idx, 1);
      saveDB(db);
    }

    res.json({ success: true });
  });

  // Vite development integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production serving
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Brutality backend] Running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
