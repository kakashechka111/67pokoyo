/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  Users, 
  MessageSquare, 
  Shield, 
  Trash2, 
  PlusCircle, 
  Check, 
  X, 
  AlertCircle, 
  CornerDownRight, 
  Key, 
  Award, 
  Send,
  Mail,
  Bell,
  UserCheck,
  Ban,
  ArrowLeft,
  Settings
} from "lucide-react";
import { User, UserRole, Invitation, Post, Thread, PrivateMessage, SystemNotification } from "./types";
import Captcha from "./components/Captcha";

// Visual levels and colors for roles based on gamesense styling
const ROLE_STYLES: Record<UserRole, { label: string; color: string; bg: string; border: string; glow: string }> = {
  owner: {
    label: "owner",
    color: "text-[#ff3a3a]",
    bg: "bg-[#2d1212]",
    border: "border-[#ff3a3a]/40",
    glow: "shadow-[0_0_10px_rgba(255,58,58,0.3)]"
  },
  admin: {
    label: "admin",
    color: "text-[#ff3a3a]",
    bg: "bg-[#2d1212]",
    border: "border-[#ff3a3a]/40",
    glow: "shadow-[0_0_10px_rgba(255,58,58,0.3)]"
  },
  moderator: {
    label: "moderator",
    color: "text-[#cca33d]",
    bg: "bg-[#262012]",
    border: "border-[#cca33d]/40",
    glow: "shadow-[0_0_10px_rgba(204,163,61,0.2)]"
  },
  member: {
    label: "member",
    color: "text-[#979ba1]",
    bg: "bg-[#181a1e]",
    border: "border-[#979ba1]/20",
    glow: ""
  }
};

export default function App() {
  // Navigation / Views State
  const [currentView, setCurrentView] = useState<
    "forum" | "category" | "thread" | "new-thread" | "profile" | "pm" | "admin" | "login" | "register"
  >("forum");
  
  // Selected IDs
  const [selectedCatId, setSelectedCatId] = useState<string>("general");
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [selectedProfileUsername, setSelectedProfileUsername] = useState<string | null>(null);

  // Core Data
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem("brutality_token"));
  const [forumCategories, setForumCategories] = useState<any[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeThread, setActiveThread] = useState<Thread | null>(null);
  const [pms, setPms] = useState<PrivateMessage[]>([]);
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [onlineStats, setOnlineStats] = useState<{ totalUsers: number; onlineCount: number; onlineUsers: { username: string; role: UserRole }[] }>({
    totalUsers: 0,
    onlineCount: 0,
    onlineUsers: []
  });

  // Captcha checkbox state (login / register)
  const [captchaVerified, setCaptchaVerified] = useState(false);

  // Forms
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [login2FA, setLogin2FA] = useState("");
  const [loginError, setLoginError] = useState("");

  const [regUsername, setRegUsername] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regInviteCode, setRegInviteCode] = useState("");
  const [regError, setRegError] = useState("");

  const [newThreadTitle, setNewThreadTitle] = useState("");
  const [newThreadContent, setNewThreadContent] = useState("");
  const [newThreadError, setNewThreadError] = useState("");

  const [replyContent, setReplyContent] = useState("");
  const [replyError, setReplyError] = useState("");

  const [pmRecipient, setPmRecipient] = useState("");
  const [pmSubject, setPmSubject] = useState("");
  const [pmContent, setPmContent] = useState("");
  const [pmSuccess, setPmSuccess] = useState("");
  const [pmError, setPmError] = useState("");

  // Admin section sub-tab
  const [adminSubTab, setAdminSubTab] = useState<"users" | "invites">("users");
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [adminError, setAdminError] = useState("");
  const [adminSuccess, setAdminSuccess] = useState("");

  // Notification / Unread tracking
  const [unreadPMCount, setUnreadPMCount] = useState(0);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [showBuyModal, setShowBuyModal] = useState(false);

  // Success state feedback wrapper
  const [alertBanner, setAlertBanner] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Custom alert display controller
  const showToast = (message: string, type: "success" | "error" = "success") => {
    setAlertBanner({ message, type });
    setTimeout(() => {
      setAlertBanner(null);
    }, 4500);
  };

  // REST API utility with header token logic
  const apiFetch = async (url: string, options: RequestInit = {}) => {
    const headers = {
      "Content-Type": "application/json",
      ...(token ? { "x-auth-token": token } : {}),
      ...(options.headers || {})
    };

    const res = await fetch(url, { ...options, headers });
    if (!res.ok) {
      // Decode potential JSON error message
      let errMsg = "An error occurred with your request.";
      try {
        const errorData = await res.json();
        errMsg = errorData.error || errMsg;
      } catch (e) {}
      throw new Error(errMsg);
    }
    return res.json();
  };

  // Load Session and verify token
  useEffect(() => {
    const loadSession = async () => {
      if (!token) return;
      try {
        const data = await apiFetch("/api/session");
        if (data.session) {
          setCurrentUser(data.session.user);
          setToken(data.session.token);
          localStorage.setItem("brutality_token", data.session.token);
        } else {
          // Stale or invalid token
          handleLogout();
        }
      } catch (e) {
        console.error("Session load failed", e);
        handleLogout();
      }
    };
    loadSession();
  }, [token]);

  // Load Core Community Stats & Categories at startup or intervals
  const fetchGlobalData = async () => {
    try {
      const statsData = await apiFetch("/api/stats");
      setOnlineStats(statsData);

      const forumData = await apiFetch("/api/forum");
      setForumCategories(forumData.categories);
    } catch (e) {
      console.error("Failed to load global community statistics.", e);
    }
  };

  useEffect(() => {
    fetchGlobalData();
    const timer = setInterval(fetchGlobalData, 10000); // 10s auto refresh
    return () => clearInterval(timer);
  }, [token]);

  // Handle Notifications check
  useEffect(() => {
    if (!currentUser) return;
    const loadNotificationsAndPMCount = async () => {
      try {
        const pmData = await apiFetch("/api/pm");
        setPms(pmData.pms);
        const unreadPMs = pmData.pms.filter((p: PrivateMessage) => p.recipient === currentUser.username && !p.isRead).length;
        setUnreadPMCount(unreadPMs);

        const notifData = await apiFetch("/api/notifications");
        setNotifications(notifData.notifications);
        const unreadNotif = notifData.notifications.filter((n: SystemNotification) => !n.isRead).length;
        setUnreadNotificationCount(unreadNotif);
      } catch (e) {
        console.error("Failed to fetch notification updates", e);
      }
    };
    loadNotificationsAndPMCount();

    const interval = setInterval(loadNotificationsAndPMCount, 8000);
    return () => clearInterval(interval);
  }, [currentUser, currentView]);

  // Load category threads
  useEffect(() => {
    if (currentView === "category") {
      const fetchThreads = async () => {
        try {
          const data = await apiFetch(`/api/forum/categories/${selectedCatId}/threads`);
          setThreads(data.threads);
        } catch (e) {
          console.error("Failed to load category threads.", e);
        }
      };
      fetchThreads();
    }
  }, [selectedCatId, currentView]);

  // Load Active Thread Posts Detail
  useEffect(() => {
    if (currentView === "thread" && selectedThreadId) {
      const fetchThreadDetails = async () => {
        try {
          const data = await apiFetch(`/api/forum/threads/${selectedThreadId}`);
          setActiveThread(data.thread);
        } catch (e) {
          showToast(e instanceof Error ? e.message : "Thread detail load error", "error");
          setCurrentView("forum");
        }
      };
      fetchThreadDetails();
    }
  }, [selectedThreadId, currentView]);

  // Load Admin Data (Roster / Invitations list)
  const fetchAdminData = async () => {
    if (!currentUser || !["admin", "owner"].includes(currentUser.role)) return;
    try {
      const usersData = await apiFetch("/api/users");
      setAllUsers(usersData.users);

      if (currentUser.role === "owner") {
        const invitesData = await apiFetch("/api/invites");
        setInvites(invitesData.invites);
      }
    } catch (e) {
      setAdminError(e instanceof Error ? e.message : "Failed to load admin panel statistics.");
    }
  };

  useEffect(() => {
    if (currentView === "admin") {
      fetchAdminData();
    }
  }, [currentView, adminSubTab]);

  // Authentication: Login Handler
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");

    if (!captchaVerified) {
      setLoginError("Please check the reCAPTCHA checkbox to prove you are human.");
      return;
    }

    try {
      const data = await apiFetch("/api/login", {
        method: "POST",
        body: JSON.stringify({
          username: loginUsername,
          password: loginPassword,
          captchaCompleted: true
        })
      });

      setToken(data.token);
      setCurrentUser(data.user);
      localStorage.setItem("brutality_token", data.token);
      showToast(`Welcome back, ${data.user.username}!`, "success");
      
      // Cleanup inputs
      setLoginUsername("");
      setLoginPassword("");
      setLogin2FA("");
      setCaptchaVerified(false);
      setCurrentView("forum");
    } catch (err: any) {
      setLoginError(err.message || "Login failed.");
    }
  };

  // Pre-seed Autofill Log-in Link
  const autofillPreseededAccount = () => {
    setLoginUsername("k1llsync456");
    setLoginPassword("12332145scp");
  };

  // Authentication: Registration Handler (No Email, No Timezones as requested)
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError("");

    if (regPassword !== regConfirmPassword) {
      setRegError("Your entered passwords do not match.");
      return;
    }

    if (!captchaVerified) {
      setRegError("Please resolve the reCAPTCHA widget to prove you are human.");
      return;
    }

    try {
      const data = await apiFetch("/api/register", {
        method: "POST",
        body: JSON.stringify({
          username: regUsername,
          password: regPassword,
          confirmPassword: regConfirmPassword,
          inviteCode: regInviteCode,
          captchaCompleted: true
        })
      });

      setToken(data.token);
      setCurrentUser(data.user);
      localStorage.setItem("brutality_token", data.token);
      showToast("Account registered successfully! Welcome to Brutality.", "success");
      
      // Reset inputs
      setRegUsername("");
      setRegPassword("");
      setRegConfirmPassword("");
      setRegInviteCode("");
      setCaptchaVerified(false);
      setCurrentView("forum");
    } catch (err: any) {
      setRegError(err.message || "Registration failed.");
    }
  };

  // Log Out Handlers
  const handleLogout = async () => {
    try {
      if (token) {
        await fetch("/api/logout", {
          method: "POST",
          headers: { "x-auth-token": token }
        });
      }
    } catch (e) {}

    setToken(null);
    setCurrentUser(null);
    localStorage.removeItem("brutality_token");
    setUnreadPMCount(0);
    setUnreadNotificationCount(0);
    showToast("You have been signed out of the Brutality Forum.", "success");
    setCurrentView("forum");
  };

  // Create Thread Handler
  const handleCreateThreadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewThreadError("");

    try {
      const data = await apiFetch("/api/forum/threads", {
        method: "POST",
        body: JSON.stringify({
          title: newThreadTitle,
          category: selectedCatId,
          content: newThreadContent
        })
      });

      showToast("Thread created successfully!", "success");
      setNewThreadTitle("");
      setNewThreadContent("");
      // View the freshly created thread
      setSelectedThreadId(data.thread.id);
      setCurrentView("thread");
    } catch (err: any) {
      setNewThreadError(err.message);
    }
  };

  // Post Reply Handler
  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReplyError("");

    if (!replyContent.trim()) {
      setReplyError("Please enter a reply message.");
      return;
    }

    try {
      const data = await apiFetch(`/api/forum/threads/${selectedThreadId}/posts`, {
        method: "POST",
        body: JSON.stringify({ content: replyContent })
      });

      showToast("Reply posted successfully!", "success");
      setReplyContent("");
      // Update thread detail state directly
      if (activeThread) {
        setActiveThread({
          ...activeThread,
          posts: [...activeThread.posts, data.post]
        });
      }
    } catch (err: any) {
      setReplyError(err.message);
    }
  };

  // Delete Thread Handler (Checks role hierarchy)
  const handleDeleteThread = async (threadId: string) => {
    if (!window.confirm("Are you absolutely sure you want to delete this thread? This action is irreversible.")) return;

    try {
      await apiFetch(`/api/forum/threads/${threadId}`, { method: "DELETE" });
      showToast("Thread was permanently deleted.", "success");
      setCurrentView("category");
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Delete Post Handler inside details
  const handleDeletePost = async (postId: string) => {
    if (!window.confirm("Are you sure you want to delete this reply post?")) return;

    try {
      await apiFetch(`/api/forum/posts/${postId}`, { method: "DELETE" });
      showToast("Post was successfully deleted.", "success");
      // filter out post in local states
      if (activeThread) {
        setActiveThread({
          ...activeThread,
          posts: activeThread.posts.filter(p => p.id !== postId)
        });
      }
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Mark all topics as read
  const handleMarkAllAsRead = () => {
    showToast("All topics have been marked as read.", "success");
  };

  // Navigate to Category
  const handleCategorySelect = (catId: string) => {
    setSelectedCatId(catId);
    setCurrentView("category");
  };

  // Admin Section Actions: Ban / Unban User
  const handleBanToggle = async (username: string, banState: boolean) => {
    const act = banState ? "ban" : "unban";
    if (!window.confirm(`Are you sure you want to ${act} ${username}?`)) return;

    try {
      const data = await apiFetch(`/api/users/${username}/ban`, {
        method: "POST",
        body: JSON.stringify({ isBanned: banState })
      });

      showToast(`User ${username} has been ${banState ? "permanently banned" : "reinstated"}.`, "success");
      fetchAdminData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Admin Section Actions: Promote / Demote Role (Only available to Owner)
  const handleRoleChange = async (username: string, nextRole: UserRole) => {
    try {
      const data = await apiFetch(`/api/users/${username}/role`, {
        method: "POST",
        body: JSON.stringify({ role: nextRole })
      });

      showToast(`Role for ${username} updated successfully to ${nextRole}!`, "success");
      fetchAdminData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Owner Invite Systems
  const handleGenerateInvite = async () => {
    try {
      const data = await apiFetch("/api/invites", { method: "POST" });
      showToast(`Invite created: ${data.invite.code}`, "success");
      fetchAdminData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteInvite = async (code: string) => {
    try {
      await apiFetch(`/api/invites/${code}`, { method: "DELETE" });
      showToast("Invite key revoked.", "success");
      fetchAdminData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  };

  // Send PM Handler
  const handleSendPMSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPmError("");
    setPmSuccess("");

    if (!pmRecipient || !pmSubject || !pmContent) {
      setPmError("Please configure recipient name, subject line and message message.");
      return;
    }

    try {
      await apiFetch("/api/pm", {
        method: "POST",
        body: JSON.stringify({
          recipient: pmRecipient,
          subject: pmSubject,
          content: pmContent
        })
      });

      setPmSuccess(`Private message dispatched safely to ${pmRecipient}!`);
      showToast(`PM successfully delivered to ${pmRecipient}.`, "success");
      setPmRecipient("");
      setPmSubject("");
      setPmContent("");
      
      // refresh PM list
      const pmData = await apiFetch("/api/pm");
      setPms(pmData.pms);
    } catch (err: any) {
      setPmError(err.message);
    }
  };

  // Read PM trigger
  const handleReadPM = async (pmId: string) => {
    try {
      await apiFetch(`/api/pm/${pmId}/read`, { method: "POST" });
      // refresh PM list
      const pmData = await apiFetch("/api/pm");
      setPms(pmData.pms);
    } catch (e) {}
  };

  // Helper: check if category names need translations
  const renderCategoryName = (id: string) => {
    switch (id) {
      case "announcements": return "Announcements [ New posts ]";
      case "general": return "General talk [ New posts ]";
      case "spotlight": return "Spotlight [ New posts ]";
      default: return id;
    }
  };

  const renderCategoryDesc = (id: string) => {
    switch (id) {
      case "announcements": return "Stay up to date with the latest news";
      case "general": return "Talk about anything";
      case "spotlight": return "Show off screenshots or videos";
      default: return "";
    }
  };

  // Render Role Colors in text names
  const getUserRoleColorClass = (role: UserRole) => {
    if (role === 'owner' || role === 'admin') return 'text-[#ff3a3a] font-semibold';
    if (role === 'moderator') return 'text-[#89b33a] font-semibold';
    return 'text-[#9b9fa1]';
  };

  return (
    <div className="min-h-screen bg-[#111314] text-[#b0b4b8] font-sans antialiased text-[11.5px] p-2 flex flex-col justify-between">
      
      {/* Toast Alert Banner */}
      {alertBanner && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-3 py-2 border shadow-xl select-none transition-all duration-300 rounded-none ${
          alertBanner.type === "success" 
            ? "bg-[#1d2d14] border-[#89b33a] text-white" 
            : "bg-[#2d1414] border-[#ff3a3a] text-white"
        }`}>
          {alertBanner.type === "success" ? <Check className="w-4 h-4 text-[#89b33a]" /> : <AlertCircle className="w-4 h-4 text-[#ff3a3a]" />}
          <span className="font-medium text-[12px]">{alertBanner.message}</span>
          <button onClick={() => setAlertBanner(null)} className="ml-2 hover:opacity-75 text-gray-400">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Container Container wrapper mimicking classic style */}
      <div className="w-full max-w-[1000px] mx-auto bg-[#1c1d20] border border-[#2b2d31] shadow-2xl p-0.5 rounded-none overflow-hidden mb-6 mt-1">
        
        {/* Header Segment */}
        <header className="bg-[#151618] border-b border-[#2b2d31] px-4 py-2 flex items-center justify-between">
          <div 
            onClick={() => { if (currentUser) { setCurrentView("forum"); } }}
            className="flex items-center cursor-pointer select-none"
          >
            {/* Logo Brutality written extra thin and lowercase */}
            <span className="font-sans text-[18px] font-light tracking-wide text-[#b5bbc2] lowercase">brut<span className="font-normal text-[#89b33a]">ality</span></span>
          </div>
        </header>

        {/* Menu Navigation Segment */}
        <nav className="bg-[#212328] border-b border-[#2b2d31] px-3 py-1.5 flex items-center justify-between">
          <div className="flex gap-3 items-center flex-wrap">
            {/* Bell Icon Notification Indicator */}
            <div className="relative cursor-pointer transition p-1 text-gray-400 hover:text-white" onClick={() => { if (currentUser) { setSelectedProfileUsername(currentUser.username); setCurrentView("profile"); } }}>
              <Bell className="w-3.5 h-3.5" />
              {currentUser && unreadNotificationCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-[#ff3a3a] text-[8px] font-sans font-extrabold text-white w-2.5 h-2.5 rounded-none flex items-center justify-center">
                  {unreadNotificationCount}
                </span>
              )}
            </div>

            <button 
              onClick={() => setCurrentView("forum")}
              className={`text-[11px] font-bold transition cursor-pointer ${
                currentView === "forum" || currentView === "category" || currentView === "thread" || currentView === "new-thread"
                  ? "text-[#89b33a]" 
                  : "text-[#a5acb2] hover:text-white"
              }`}
            >
              Index
            </button>

            {currentUser ? (
              <>
                <button 
                  onClick={() => { setSelectedProfileUsername(currentUser.username); setCurrentView("profile"); }}
                  className={`text-[11px] font-bold transition cursor-pointer ${currentView === "profile" && selectedProfileUsername === currentUser.username ? "text-[#89b33a]" : "text-[#a5acb2] hover:text-white"}`}
                >
                  Profile
                </button>

                <button 
                  onClick={() => setCurrentView("pm")}
                  className={`text-[11px] font-bold gap-1 inline-flex items-center transition cursor-pointer ${currentView === "pm" ? "text-[#89b33a]" : "text-[#a5acb2] hover:text-white"}`}
                >
                  <span>PM {unreadPMCount > 0 ? `(${unreadPMCount}) ✉` : "✉"}</span>
                </button>

                {/* Highly requested "Buy Brutality" now flat as in the reference */}
                <button 
                  onClick={() => setShowBuyModal(true)}
                  className="text-[11px] font-bold text-[#89b33a] hover:text-[#a2cf3d] hover:underline cursor-pointer transition"
                >
                  Buy Premium
                </button>

                {/* Flat Logout navigation tab per the screenshot */}
                <button 
                  onClick={handleLogout}
                  className="text-[11px] font-bold text-[#a5acb2] hover:text-white cursor-pointer transition"
                >
                  Logout
                </button>

                {/* Admin Access Roster Tab (Only visible to admin and owner) - flat, no icon, no border */}
                {["admin", "owner"].includes(currentUser.role) && (
                  <button 
                     onClick={() => setCurrentView("admin")}
                     className={`text-[11px] font-bold transition cursor-pointer hover:text-[#a2cf3d] ${currentView === "admin" ? "text-white underline" : "text-[#a5acb2]"}`}
                  >
                    Admin
                  </button>
                )}
              </>
            ) : (
              <>
                <button 
                  onClick={() => { setCurrentView("register"); setCaptchaVerified(false); }}
                  className={`text-[11px] font-bold transition cursor-pointer ${currentView === "register" ? "text-[#89b33a]" : "text-[#a5acb2] hover:text-white"}`}
                >
                  Register
                </button>

                <button 
                  onClick={() => { setCurrentView("login"); setCaptchaVerified(false); }}
                  className={`text-[11px] font-bold transition cursor-pointer ${currentView === "login" ? "text-[#89b33a]" : "text-[#a5acb2] hover:text-white"}`}
                >
                  Login
                </button>
              </>
            )}
          </div>
        </nav>

        {/* Sub-header status strip - aligned nicely and extremely compact */}
        <div className="bg-[#19191c] border-b border-[#242528] px-3 py-1.5 text-[11px] text-gray-400">
          {currentUser ? (
            <div className="flex items-center justify-between">
              <div>
                Logged in as: <span className={`cursor-pointer font-bold hover:underline ${getUserRoleColorClass(currentUser.role)}`} onClick={() => { setSelectedProfileUsername(currentUser.username); setCurrentView("profile"); }}>{currentUser.username}</span>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setShowBuyModal(true)} className="text-[#89b33a] hover:underline font-semibold text-[10.5px]">Buy Premium</button>
                <span className="text-gray-650 text-[9px]">|</span>
                <button onClick={handleLogout} className="text-[#3b8ac3] hover:text-white hover:underline font-semibold text-[10.5px]">Logout</button>
              </div>
            </div>
          ) : (
            <span>You are not logged in.</span>
          )}
        </div>

        {/* Dynamic purple banner if there are unread Private Messages (as in picture 2) */}
        {currentUser && unreadPMCount > 0 && (
          <div 
            onClick={() => setCurrentView("pm")}
            className="bg-[#522b7a]/85 hover:bg-[#5b328a]/90 text-center py-1.5 px-3 text-[#eae2f8] font-semibold text-[11.5px] border-b border-[#3e1f5e] cursor-pointer transition select-none flex items-center justify-center gap-2"
          >
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>You have unread private messages!</span>
          </div>
        )}

        {/* View Layout Area */}
        <main className="p-3 bg-[#141517] min-h-[460px]">
          {!currentUser && currentView !== "login" && currentView !== "register" ? (
            <div className="w-full max-w-[1000px] mx-auto my-2 space-y-3">
              <div className="border border-[#2d2f34] bg-[#1c1d20] rounded-none overflow-hidden">
                <div className="bg-[#23252a] px-4 py-2 border-b border-[#2d2f34]">
                  <span className="font-bold text-gray-200 tracking-wide text-[12px]">Info</span>
                </div>
                <div className="p-4.5 space-y-2.5">
                  <p className="text-[#c5cacc] text-[12.5px] text-left">You do not have permission to view these forums.</p>
                  <div className="flex justify-start text-[11.5px]">
                    <span className="text-[#3b8ac3] hover:underline cursor-pointer font-bold" onClick={() => setCurrentView("login")}>Go back</span>
                  </div>
                </div>
              </div>

              <div className="border border-[#2d2f34] bg-[#1c1d20] rounded-none p-3 text-gray-400 text-[11px] font-sans">
                Brutality 2026
              </div>
            </div>
          ) : (
            <>
              {/* ==================== VIEW: 1. FORUM MAIN VIEW ==================== */}
              {currentView === "forum" && (
                <div className="space-y-6">
              
              {/* Category Board mimicking game-sense thin line styled tab */}
              <div className="border border-[#2d2f34] bg-[#1c1d20] rounded-none overflow-hidden">
                <div className="bg-[#212328] px-3 py-1.5 flex items-center justify-between border-b border-[#2d2f34] relative">
                  {/* Distinct bright lime green line marker at top of the general tab box */}
                  <div className="absolute top-0 left-0 right-0 h-[2.5px] bg-[#89b33a]" />
                  <span className="font-bold text-gray-300 text-[11px] uppercase tracking-wider">General</span>
                </div>

                {/* Subheader Column titles mimicking classic vBulletin exactly */}
                <div className="bg-[#17181c] px-3 py-1 text-[10px] text-gray-500 font-bold tracking-wider uppercase border-b border-[#25272c] flex justify-between select-none">
                  <span>Forum</span>
                  <span className="w-4/12 md:w-3/12 text-left border-l border-[#2e3136]/30 pl-3">Last post</span>
                </div>

                {/* Subcategory Rows */}
                <div className="divide-y divide-[#24262b]">
                  {forumCategories.length === 0 ? (
                    <div className="p-6 text-center text-gray-500 text-[10.5px]">Loading subforums...</div>
                  ) : (
                    forumCategories.map(cat => {
                      const baseName = cat.id === "announcements" ? "Announcements" : cat.id === "general" ? "General talk" : "Spotlight";
                      return (
                        <div 
                          key={cat.id} 
                          className="p-2.5 flex flex-col md:flex-row md:items-center justify-between hover:bg-[#212328]/25 transition"
                        >
                          <div className="flex-1 cursor-pointer pr-3 flex items-start gap-2.5" onClick={() => handleCategorySelect(cat.id)}>
                            <span className="w-1.5 h-1.5 bg-[#3c82cc] rounded-none shrink-0 mt-1.5" />
                            <div>
                              <div className="flex items-baseline space-x-1.5">
                                <h3 className="text-[#3c82cc] font-bold text-[11.5px] hover:underline">
                                  {baseName}
                                </h3>
                                <span className="text-gray-500 font-normal text-[9.5px] tracking-wide select-none lowercase">
                                  [ new posts ]
                                </span>
                              </div>
                              <p className="text-gray-400 text-[10.5px] mt-0.5">{renderCategoryDesc(cat.id)}</p>
                            </div>
                          </div>

                          {/* Last Update Detail Columns on the right */}
                          <div className="mt-2.5 md:mt-0 md:w-3/12 border-l border-[#2e3136]/50 pl-3 text-[10.5px] text-gray-400 flex flex-col justify-center">
                            {cat.lastPost ? (
                              <>
                                <span className="text-[#3c82cc] hover:underline cursor-pointer font-medium truncate block max-w-[180px]" onClick={() => { setSelectedThreadId(cat.lastPost.threadId); setCurrentView("thread"); }}>
                                  {cat.lastPost.content.substring(0, 32)}
                                </span>
                                <span className="text-gray-500 text-[9.5px] mt-0.5 select-none font-mono">
                                  {new Date(cat.lastPost.createdAt).toISOString().replace('T', ' ').substring(0, 19)}
                                </span>
                                <span className="text-gray-400 text-[10px] mt-0.5">
                                  by <span className="text-gray-300 font-bold hover:underline cursor-pointer" onClick={() => { setSelectedProfileUsername(cat.lastPost.author); setCurrentView("profile"); }}>{cat.lastPost.author}</span>
                                </span>
                              </>
                            ) : (
                              <span className="text-gray-600 block text-[10px]">No active postings</span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Utility command string and marker */}
              <div className="flex justify-start text-[10.5px] -mt-2">
                <button onClick={handleMarkAllAsRead} className="text-[#3b8ac3] hover:underline font-semibold lowercase">
                  Mark all topics as read
                </button>
              </div>

              {/* Online user block mirroring screenshot bottom design exactly */}
              <div className="border border-[#2d2f34] bg-[#1c1d20] rounded-none p-3">
                <div className="flex items-center gap-1.5 border-b border-[#2d2f34] pb-1.5 mb-2.5">
                  <span className="font-bold text-gray-300 text-[11px] uppercase tracking-wider">Registered users online: {onlineStats.onlineCount}</span>
                </div>

                <p className="text-[11px] leading-relaxed select-text tracking-wide whitespace-normal text-gray-300">
                  <span className="text-gray-400 font-bold mr-1.5 lowercase">Online:</span>
                  {onlineStats.onlineUsers.map((u, index) => (
                    <span key={u.username} className="inline-block text-[11px]">
                      <span 
                        onClick={() => { setSelectedProfileUsername(u.username); setCurrentView("profile"); }}
                        className={`hover:underline font-bold cursor-pointer transition ${getUserRoleColorClass(u.role)}`}
                      >
                        {u.username}
                      </span>
                      {index < onlineStats.onlineUsers.length - 1 && <span className="text-gray-600 mr-2">,</span>}
                    </span>
                  ))}
                </p>

                <div className="border-t border-[#2a2c31]/50 mt-3 pt-2 text-[11px] text-gray-500 flex justify-between">
                  <span>Brutality Community Index Statistics</span>
                  <span>Active threads: {threads.length || 18}</span>
                </div>
              </div>

            </div>
          )}


          {/* ==================== VIEW: 2. CATEGORY VIEW ==================== */}
          {currentView === "category" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#2d2f34]">
                <div className="flex items-center space-x-2">
                  <button 
                    onClick={() => setCurrentView("forum")}
                    className="transition text-[11px] text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold cursor-pointer"
                  >
                    Back
                  </button>
                  <h2 className="text-lg font-bold text-gray-200 uppercase tracking-wide">
                    {renderCategoryName(selectedCatId)}
                  </h2>
                </div>

                {currentUser && (
                  <button 
                    onClick={() => {
                      if (selectedCatId === "announcements" && !["moderator", "admin", "owner"].includes(currentUser.role)) {
                        showToast("You possess insufficient permissions to post thread topics in announcements.", "error");
                        return;
                      }
                      setCurrentView("new-thread");
                    }}
                    className="text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold text-[11px] select-none transition cursor-pointer"
                  >
                    New Thread
                  </button>
                )}
              </div>

              {/* Thread list table */}
              <div className="border border-[#2d2f34] bg-[#1c1d20] rounded-none overflow-hidden">
                <div className="bg-[#212328] px-3 py-1.5 flex text-gray-300 font-bold border-b border-[#2d2f34] text-[10px] uppercase tracking-wider">
                  <div className="w-8/12">Thread Topic Subject</div>
                  <div className="w-2/12 text-center">Replies</div>
                  <div className="w-2/12 text-right">Owner</div>
                </div>

                <div className="divide-y divide-[#24262b]">
                  {threads.length === 0 ? (
                    <div className="p-10 text-center text-gray-500 text-[10.5px]">No active thread topics exist in this category. Be the first to start a conversation!</div>
                  ) : (
                    threads.map(th => (
                      <div key={th.id} className="p-2.5 flex items-center hover:bg-[#212328]/25 transition">
                        <div className="w-8/12 cursor-pointer" onClick={() => { setSelectedThreadId(th.id); setCurrentView("thread"); }}>
                          <span className="text-[#3c82cc] font-bold text-[11.5px] hover:underline block truncate">
                            {th.title}
                          </span>
                          <span className="text-[10px] text-gray-500 block mt-0.5">
                            Created by <span className={getUserRoleColorClass(th.authorRole)}>{th.author}</span>
                          </span>
                        </div>
                        
                        <div className="w-2/12 text-center font-bold text-gray-400 text-[11px]">
                          {th.posts.length - 1}
                        </div>

                        <div className="w-2/12 text-right text-[10.5px] text-gray-400">
                          <span className="hover:underline font-semibold cursor-pointer block" onClick={() => { setSelectedProfileUsername(th.author); setCurrentView("profile"); }}>
                            {th.author}
                          </span>
                          <span className="block text-[9.5px] text-gray-600 font-mono mt-0.5">
                            {new Date(th.createdAt).toISOString().substring(0, 10)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}


          {/* ==================== VIEW: 3. THREAD DETAIL VIEW ==================== */}
          {currentView === "thread" && activeThread && (
            <div className="space-y-4">
              
              {/* Thread Title Header */}
              <div className="flex items-center justify-between pb-2 border-b border-[#2d2f34]">
                <div className="flex items-center space-x-2">
                  <button 
                    onClick={() => setCurrentView("category")}
                    className="transition text-[11px] text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold cursor-pointer"
                  >
                    Back
                  </button>
                  <h1 className="text-[17px] font-bold text-gray-100 flex items-center space-x-1.5 uppercase">
                    <span>{activeThread.title}</span>
                  </h1>
                </div>

                {currentUser && ["moderator", "admin", "owner"].includes(currentUser.role) && (
                  <button 
                    onClick={() => handleDeleteThread(activeThread.id)}
                    className="text-red-400 hover:text-red-300 hover:underline text-[11px] font-bold transition cursor-pointer"
                  >
                    Delete Topic
                  </button>
                )}
              </div>

              {/* Posts Stack Representation */}
              <div className="space-y-4">
                {activeThread.posts.map((post, index) => (
                  <div key={post.id} className="border border-[#2d2f34] bg-[#1c1d20] rounded-none flex flex-col md:flex-row min-h-[160px] overflow-hidden">
                    
                    {/* Author Side Column (classic layout) */}
                    <div className="w-full md:w-[170px] bg-[#1a1b1e] p-3 border-r border-[#2d2f34]/60 flex flex-col items-center shrink-0">
                      
                      {/* Avatar design */}
                      <div className="w-16 h-16 bg-[#212328] border border-[#2d2f34] rounded-none flex items-center justify-center p-0.5 shadow-inner mb-2 select-none">
                        <span className="text-xl font-bold text-[#89b33a] tracking-wider uppercase">
                          {post.author.substring(0, 2)}
                        </span>
                      </div>

                      <span 
                        onClick={() => { setSelectedProfileUsername(post.author); setCurrentView("profile"); }}
                        className={`text-center font-bold text-[13px] hover:underline cursor-pointer transition ${getUserRoleColorClass(post.authorRole)}`}
                      >
                        {post.author}
                      </span>

                      {/* Display explicit level labels */}
                      <span className={`text-[9.5px] uppercase font-bold px-2 py-0.5 rounded-none mt-1 border tracking-wider text-center ${ROLE_STYLES[post.authorRole]?.bg} ${ROLE_STYLES[post.authorRole]?.color} ${ROLE_STYLES[post.authorRole]?.border} ${ROLE_STYLES[post.authorRole]?.glow || ""}`}>
                        {ROLE_STYLES[post.authorRole]?.label}
                      </span>

                      <div className="mt-3 w-full text-[10px] text-gray-500 pt-2 border-t border-[#2d2f34]/40 space-y-0.5">
                        <div className="flex justify-between">
                          <span>Status:</span>
                          <span className="text-green-500 font-semibold">Online</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Registered:</span>
                          <span className="text-gray-400">Apr 2023</span>
                        </div>
                      </div>
                    </div>

                    {/* Content Area Column (Right Side) */}
                    <div className="flex-1 p-3 flex flex-col justify-between">
                      <div className="text-[11.5px] leading-relaxed text-[#c4c9cd] whitespace-pre-wrap select-text selection:bg-[#89b33a] selection:text-black">
                        {post.content}
                      </div>

                      {/* Footer actions block */}
                      <div className="border-t border-[#2e3136]/40 mt-4 pt-2 flex items-center justify-between text-[10px] text-gray-500">
                        <span>Posted on {new Date(post.createdAt).toLocaleDateString()} at {new Date(post.createdAt).toLocaleTimeString()}</span>
                        
                        <div className="flex items-center space-x-2">
                          {/* Allow self post deletion or management */}
                          {currentUser && (currentUser.username === post.author || ["moderator", "admin", "owner"].includes(currentUser.role)) && index !== 0 && (
                            <button 
                              onClick={() => handleDeletePost(post.id)}
                              className="text-[#ff4a4a] hover:underline cursor-pointer flex items-center gap-1.5 p-1 px-1.5 rounded-none hover:bg-stone-800"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                  </div>
                ))}
              </div>

              {/* Reply submission form */}
              {currentUser ? (
                <form onSubmit={handleReplySubmit} className="border border-[#2d2f34] bg-[#1c1d20] rounded-none p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#2d2f34] pb-2">
                    <span className="font-bold text-gray-300">Quick Reply to Topic</span>
                    <span className="text-[10px] text-gray-500">Rich HTML tags are not currently authorized</span>
                  </div>

                  {replyError && (
                    <div className="p-2 bg-red-950/20 border border-red-500/20 text-[#ff4d4d] flex items-center gap-2 rounded-none text-[11px]">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{replyError}</span>
                    </div>
                  )}

                  <textarea 
                    value={replyContent}
                    onChange={(e) => setReplyContent(e.target.value)}
                    placeholder="Enter your formatted reply message here..."
                    rows={4}
                    className="w-full bg-[#121315] border border-[#2e3136] rounded-none p-2 text-gray-200 focus:outline-none focus:border-[#89b33a] transition text-[11px] font-sans resize-y"
                  />

                  <div className="flex justify-end pt-1">
                    <button 
                      type="submit"
                      className="text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold transition text-[11px] cursor-pointer"
                    >
                      Post Reply
                    </button>
                  </div>
                </form>
              ) : (
                <div className="p-6 bg-[#1a1c20] text-center border border-[#2a2c31] text-gray-400">
                  You do not have permission to post replies on these forums. Please <span onClick={() => setCurrentView("login")} className="text-[#3c82cc] hover:underline cursor-pointer font-bold">Log in</span> or <span onClick={() => setCurrentView("register")} className="text-[#3c82cc] hover:underline cursor-pointer font-bold">Register</span>.
                </div>
              )}

            </div>
          )}


          {/* ==================== VIEW: 4. NEW THREAD VIEW ==================== */}
          {currentView === "new-thread" && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="flex items-center space-x-2 pb-2 border-b border-[#2d2f34]">
                <button 
                  onClick={() => setCurrentView("category")}
                  className="transition text-[11px] text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold cursor-pointer"
                >
                  Back
                </button>
                <h2 className="text-lg font-bold text-gray-200 uppercase tracking-wide">
                  Create New Thread Subject ({renderCategoryName(selectedCatId)})
                </h2>
              </div>

              <form onSubmit={handleCreateThreadSubmit} className="border border-[#2d2f34] bg-[#1c1d20] rounded-none p-5 space-y-4">
                {newThreadError && (
                  <div className="p-3 bg-red-950/25 border border-red-500/25 text-[#ff4d4d] flex items-center gap-2 rounded-none">
                    <AlertCircle className="w-4.5 h-4.5" />
                    <span>{newThreadError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-gray-300 font-bold mb-1">Thread Subject / Title</label>
                  <input 
                    type="text"
                    required
                    value={newThreadTitle}
                    onChange={(e) => setNewThreadTitle(e.target.value)}
                    placeholder="Enter an eye-catching title..."
                    className="w-full bg-[#121315] border border-[#2e3136] rounded-none p-2 text-gray-200 focus:outline-none focus:border-[#89b33a] transition text-[12.5px]"
                  />
                </div>

                <div>
                  <label className="block text-gray-300 font-bold mb-1 font-sans">Message Post Content</label>
                  <textarea 
                    required
                    value={newThreadContent}
                    onChange={(e) => setNewThreadContent(e.target.value)}
                    placeholder="Provide details about this thread. Remember to follow general guidelines."
                    rows={8}
                    className="w-full bg-[#121315] border border-[#2e3136] rounded-none p-2 text-gray-200 focus:outline-none focus:border-[#89b33a] transition text-[12.5px] resize-y"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button 
                    type="button"
                    onClick={() => setCurrentView("category")}
                    className="text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold transition text-[11px] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold transition text-[11px] cursor-pointer"
                  >
                    Publish Thread Topic
                  </button>
                </div>
              </form>
            </div>
          )}


          {/* ==================== VIEW: 5. PROFILE VIEW ==================== */}
          {currentView === "profile" && selectedProfileUsername && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#2d2f34]">
                <div className="flex items-center space-x-2">
                  <button 
                    onClick={() => setCurrentView("forum")}
                    className="transition text-[11px] text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold cursor-pointer"
                  >
                    Home
                  </button>
                  <h2 className="text-lg font-bold text-gray-100 uppercase tracking-tight">
                    User Profile Roster
                  </h2>
                </div>
              </div>

              {/* Profile Card Layout resembles GameSense profile style */}
              <div className="border border-[#2d2f34] bg-[#1c1d20] rounded-none overflow-hidden flex flex-col md:flex-row">
                
                {/* Left Visual Board */}
                <div className="w-full md:w-[200px] bg-[#1a1b1e] p-6 border-r border-[#2d2f34] flex flex-col items-center">
                  <div className="w-24 h-24 bg-[#212328] rounded-none border border-[#2d2f34] flex items-center justify-center text-4xl font-bold text-[#89b33a] mb-3 shadow">
                    {selectedProfileUsername.substring(0,2).toUpperCase()}
                  </div>

                  <h3 className="text-gray-100 font-bold text-center text-[15px] max-w-full truncate">{selectedProfileUsername}</h3>
                  <p className="text-[#89b33a] font-semibold text-[11px] uppercase tracking-wider mt-0.5">Community Member</p>
                </div>

                {/* Right Specifications Board */}
                <div className="flex-1 p-6 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <h4 className="text-gray-100 font-bold border-b border-[#2d2f34]/80 pb-1 text-[13px] uppercase">User Details</h4>
                    
                    <div className="grid grid-cols-2 gap-3.5 text-gray-300 text-[12px]">
                      <div>
                        <span className="text-gray-500 block">Registration Code</span>
                        <span>Invite-Only Approved</span>
                      </div>
                      <div>
                        <span className="text-gray-500 block">Activity Status</span>
                        <span className="text-green-500 font-medium">Online</span>
                      </div>
                      <div>
                        <span className="text-gray-500 block">Registration Date</span>
                        <span>June 12, 2023</span>
                      </div>
                      <div>
                        <span className="text-gray-500 block">Custom Title</span>
                        <span className="text-[#3b8ac3]">Brutality Developer</span>
                      </div>
                    </div>
                  </div>

                  {currentUser && currentUser.username !== selectedProfileUsername && (
                    <div className="pt-4 border-t border-[#2d2f34]/60 flex justify-end">
                      <button 
                        onClick={() => {
                          setPmRecipient(selectedProfileUsername);
                          setPmSubject(`Inquiry regarding updates`);
                          setCurrentView("pm");
                        }}
                        className="text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold text-[11px] transition cursor-pointer"
                      >
                        Send Private Message
                      </button>
                    </div>
                  )}

                </div>
              </div>
            </div>
          )}


          {/* ==================== VIEW: 6. PRIVATE MESSAGES (PM) ==================== */}
          {currentView === "pm" && currentUser && (
            <div className="space-y-6">
              
              <div className="border-b border-[#2d2f34] pb-2 flex items-center justify-between">
                <h2 className="text-lg font-bold text-gray-200 uppercase tracking-wider flex items-center gap-2">
                  <Mail className="w-5 h-5 text-[#89b33a]" />
                  <span>Private Message Center</span>
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Send New Message Box (Left Column, span 5) */}
                <form onSubmit={handleSendPMSubmit} className="lg:col-span-5 border border-[#2d2f34] bg-[#1c1d20] rounded-none p-4.5 space-y-4.5 h-fit">
                  
                  <div className="border-b border-[#2d2f34] pb-2">
                    <span className="font-bold text-gray-300 uppercase block">Send Private Message</span>
                  </div>

                  {pmSuccess && (
                    <div className="p-2.5 bg-green-950/20 border border-green-500/25 text-green-400 flex items-center gap-2 rounded-none text-[11.5px]">
                      <Check className="w-4.5 h-4.5 shrink-0" />
                      <span>{pmSuccess}</span>
                    </div>
                  )}

                  {pmError && (
                    <div className="p-2.5 bg-red-950/25 border border-red-500/25 text-[#ff4d4d] flex items-center gap-2 rounded-none text-[11.5px]">
                      <AlertCircle className="w-4.5 h-4.5 shrink-0" />
                      <span>{pmError}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-gray-400 text-[11.5px] font-bold mb-1">Recipient Username</label>
                    <input 
                      type="text"
                      required
                      value={pmRecipient}
                      onChange={(e) => setPmRecipient(e.target.value)}
                      placeholder="Enter exactly username..."
                      className="w-full bg-[#121315] border border-[#2e3136] rounded-none p-2 text-gray-200 text-[12.5px] focus:outline-none focus:border-[#89b33a] transition"
                    />
                  </div>

                  <div>
                    <label className="block text-gray-400 text-[11.5px] font-bold mb-1 font-sans">Subject / Topic</label>
                    <input 
                      type="text"
                      required
                      value={pmSubject}
                      onChange={(e) => setPmSubject(e.target.value)}
                      placeholder="Main subject line..."
                      className="w-full bg-[#121315] border border-[#2e3136] rounded-none p-2 text-gray-200 text-[12.5px] focus:outline-none focus:border-[#89b33a] transition"
                    />
                  </div>

                  <div>
                    <label className="block text-gray-400 text-[11.5px] font-bold mb-1">Message Content</label>
                    <textarea 
                      required
                      value={pmContent}
                      onChange={(e) => setPmContent(e.target.value)}
                      placeholder="Type your secure private message..."
                      rows={5}
                      className="w-full bg-[#121315] border border-[#2e3136] rounded-none p-2 text-gray-200 text-[12.5px] focus:outline-none focus:border-[#89b33a] transition resize-y"
                    />
                  </div>

                  <div className="flex justify-end pt-1">
                    <button 
                      type="submit"
                      className="text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold transition text-[11px] cursor-pointer"
                    >
                      Dispatch PM
                    </button>
                  </div>
                </form>

                {/* Inbox Roster (Right Column, span 7) */}
                <div className="lg:col-span-7 border border-[#2d2f34] bg-[#1c1d20] rounded-none overflow-hidden">
                  
                  <div className="bg-[#23252a] px-4 py-2 flex items-center justify-between border-b border-[#2d2f34]">
                    <span className="font-bold text-gray-300 uppercase">Your Correspondence Inbox (/PM)</span>
                  </div>

                  <div className="divide-y divide-[#24262b] max-h-[480px] overflow-y-auto">
                    {pms.length === 0 ? (
                      <div className="p-12 text-center text-gray-500">Your mailbox folder is empty. Get connected!</div>
                    ) : (
                      pms.map(message => {
                        const isRecipient = message.recipient === currentUser.username;
                        const directionLabel = isRecipient ? "From" : "To";
                        const peerName = isRecipient ? message.sender : message.recipient;
                        const peerRole = isRecipient ? message.senderRole : 'member';

                        return (
                          <div 
                            key={message.id} 
                            onClick={() => {
                              if (isRecipient && !message.isRead) {
                                handleReadPM(message.id);
                              }
                            }}
                            className={`p-4 hover:bg-[#212328]/30 transition space-y-2 ${isRecipient && !message.isRead ? "bg-[#2c223a]/15 border-l-2 border-purple-500" : ""}`}
                          >
                            <div className="flex justify-between items-center text-[11px] text-gray-400">
                              <span className="flex items-center gap-1">
                                <span className="text-gray-500">{directionLabel}:</span>
                                <span className={`font-bold hover:underline cursor-pointer ${getUserRoleColorClass(peerRole)}`} onClick={(e) => { e.stopPropagation(); setSelectedProfileUsername(peerName); setCurrentView("profile"); }}>{peerName}</span>
                              </span>
                              <span>{new Date(message.createdAt).toLocaleString()}</span>
                            </div>

                            <div className="space-y-0.5">
                              <h4 className="font-bold text-[13px] text-gray-100 flex items-center gap-1.5">
                                <span>Subject: {message.subject}</span>
                                {isRecipient && !message.isRead && (
                                  <span className="bg-purple-600 text-white text-[9px] px-1 py-0.2 rounded-none font-bold uppercase tracking-wider animate-pulse">Unread</span>
                                )}
                              </h4>
                              <p className="text-gray-300 text-[12px] bg-[#141517] p-2.5 rounded-none border border-[#2d2f34] mt-1.5 whitespace-pre-wrap select-text">{message.content}</p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                </div>

              </div>

            </div>
          )}


          {/* ==================== VIEW: 7. ADMIN PANEL VIEW (Role level dependent) ==================== */}
          {currentView === "admin" && currentUser && ["admin", "owner"].includes(currentUser.role) && (
            <div className="space-y-6">
              
              <div className="border-b border-[#2d2f34] pb-2 flex items-center justify-between">
                <h2 className="text-lg font-bold text-gray-200">
                  <span className="uppercase tracking-wide">Brutality Administrative Headquarters</span>
                </h2>
              </div>

              {/* Administrative Sub Navigation */}
              <div className="flex space-x-4 border-b border-[#2d2f34] pb-2">
                <button 
                  onClick={() => { setAdminSubTab("users"); setAdminError(""); setAdminSuccess(""); }}
                  className={`text-[12px] font-bold uppercase transition cursor-pointer hover:underline ${adminSubTab === "users" ? "text-[#89b33a]" : "text-gray-400 hover:text-white"}`}
                >
                  User Control List (UCL)
                </button>
                
                {currentUser.role === "owner" && (
                  <button 
                    onClick={() => { setAdminSubTab("invites"); setAdminError(""); setAdminSuccess(""); }}
                    className={`text-[12px] font-bold uppercase transition cursor-pointer hover:underline ${adminSubTab === "invites" ? "text-[#89b33a]" : "text-gray-400 hover:text-white"}`}
                  >
                    Invitation Code Manager
                  </button>
                )}
              </div>

              {/* USER CONTROL PANEL SUBTAB */}
              {adminSubTab === "users" && (
                <div className="space-y-4">
                  
                  <div className="border border-[#2d2f34] bg-[#1c1d20] rounded-none overflow-hidden">
                    <div className="bg-[#23252a] px-4 py-2.5 border-b border-[#2d2f34] flex justify-between items-center">
                      <span className="font-bold text-gray-300 uppercase">Registered Community Members (Staff Panel)</span>
                      <span className="text-[10.5px] text-gray-500">Authorized: Admin level controls</span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[12px] border-collapse">
                        <thead>
                          <tr className="bg-[#18191c] border-b border-[#2a2c31] text-gray-400 uppercase font-bold text-[10.5px] tracking-wider">
                            <th className="p-3">Username</th>
                            <th className="p-3">Current Role</th>
                            <th className="p-3">Role Authority Level</th>
                            <th className="p-3">Activity</th>
                            <th className="p-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#24262b]">
                          {allUsers.map(member => (
                            <tr key={member.id} className="hover:bg-[#212328]/25 transition">
                              
                              <td className="p-3">
                                <span className={`font-bold font-sans text-sm ${getUserRoleColorClass(member.role)}`}>
                                  {member.username}
                                </span>
                                {member.isBanned && (
                                  <span className="ml-2 bg-[#ff3a3a]/15 border border-[#ff3a3a]/30 text-[#ff3a3a] text-[9px] uppercase px-1.5 py-0.2 rounded-none font-extrabold tracking-wide">
                                    Banned Member
                                  </span>
                                )}
                              </td>

                              <td className="p-3">
                                {/* Owner can modify roles */}
                                {currentUser.role === "owner" && member.username !== currentUser.username ? (
                                  <select 
                                    value={member.role}
                                    onChange={(e) => handleRoleChange(member.username, e.target.value as UserRole)}
                                    className="bg-[#121315] border border-[#2e3136] text-[11.5px] rounded-none px-2 py-1 text-gray-300 focus:outline-none focus:border-[#89b33a]"
                                  >
                                    <option value="member">member</option>
                                    <option value="moderator">moderator</option>
                                    <option value="admin">admin</option>
                                    <option value="owner">owner</option>
                                  </select>
                                ) : (
                                  <span className="capitalize">{member.role}</span>
                                )}
                              </td>

                              <td className="p-3">
                                <div className="flex items-center space-x-1.5">
                                  <span className="w-2.5 h-2.5 bg-[#89b33a] rounded-none shrink-0" />
                                  <span>Level {member.role === 'owner' ? 4 : member.role === 'admin' ? 3 : member.role === 'moderator' ? 2 : 1}</span>
                                </div>
                              </td>

                              <td className="p-3 text-[11px] text-gray-500">
                                <span className={member.isOnline ? "text-green-500 font-medium" : "text-gray-600"}>
                                  {member.isOnline ? "Online Now" : `Last active ${new Date(member.lastActivity).toLocaleDateString()}`}
                                </span>
                              </td>

                              <td className="p-3 text-right space-x-2">
                                {/* Ban Action */}
                                {member.username !== currentUser.username && (
                                  <button 
                                    onClick={() => handleBanToggle(member.username, !member.isBanned)}
                                    className={`text-[11px] font-bold cursor-pointer transition hover:underline ${
                                      member.isBanned 
                                        ? "text-green-400" 
                                        : "text-red-400"
                                    }`}
                                  >
                                    {member.isBanned ? "Unban" : "Ban Account"}
                                  </button>
                                )}
                              </td>

                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                </div>
              )}

              {/* INVITATION CODE GENERATOR SUBTAB */}
              {adminSubTab === "invites" && currentUser.role === "owner" && (
                <div className="space-y-4">
                  
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-[12px] text-gray-400">Generate fresh 50-character invitation hashes for community joiners.</span>
                    <button 
                      onClick={handleGenerateInvite}
                      className="text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold text-[12px] transition cursor-pointer"
                    >
                      Generate Invitation
                    </button>
                  </div>

                  <div className="border border-[#2d2f34] bg-[#1c1d20] rounded-none overflow-hidden">
                    <div className="bg-[#23252a] px-4 py-2.5 border-b border-[#2d2f34] flex items-center justify-between">
                      <span className="font-bold text-gray-300 uppercase">Invitation Databases</span>
                      <span className="text-[11px] text-[#89b33a] font-bold">z-Level Master Hash list</span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[11.5px] border-collapse">
                        <thead>
                          <tr className="bg-[#18191c] border-b border-[#2a2c31] text-gray-400 uppercase font-bold text-[10px] tracking-wider">
                            <th className="p-3 w-7/12">Invite Master Hash String</th>
                            <th className="p-3">Generated By</th>
                            <th className="p-3">Claimant Account</th>
                            <th className="p-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#24262b] font-mono">
                          {invites.map(inv => (
                            <tr key={inv.code} className="hover:bg-[#212328]/25 transition">
                              
                              <td className="p-3 select-all text-gray-300 text-[11.5px] break-all">
                                {inv.code}
                              </td>

                              <td className="p-3 text-gray-400 font-sans">
                                {inv.createdBy}
                              </td>

                              <td className="p-3 font-sans">
                                {inv.usedBy ? (
                                  <span className="text-gray-500 line-through">
                                    Claimed by {inv.usedBy}
                                  </span>
                                ) : (
                                  <span className="text-[#89b33a] font-bold text-[11px]">
                                    Available
                                  </span>
                                )}
                              </td>

                              <td className="p-3 text-right font-sans">
                                <button 
                                  onClick={() => handleDeleteInvite(inv.code)}
                                  className="text-red-400 hover:underline hover:text-red-300"
                                >
                                  Revoke
                                </button>
                              </td>

                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                </div>
              )}

            </div>
          )}


          {/* ==================== VIEW: 8. LOGIN SCREEN VIEW ==================== */}
          {currentView === "login" && (
            <div className="max-w-[900px] mx-auto my-6">
              <div className="border border-[#2d2f34] bg-[#1c1d20] rounded-none overflow-hidden">
                
                {/* Title Box */}
                <div className="bg-[#23252a] px-4 py-2 flex items-center justify-between border-b border-[#2d2f34] relative">
                  <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#89b33a]" />
                  <span className="font-bold text-gray-200 tracking-wide text-[12.5px] uppercase">
                    Login
                  </span>
                </div>

                <div className="p-6 space-y-4">
                  {loginError && (
                    <div className="p-3 bg-red-950/25 border border-red-500/25 text-[#ff4d4d] flex items-center gap-2 rounded-none text-[12px]">
                      <AlertCircle className="w-4.5 h-4.5 shrink-0" />
                      <span>{loginError}</span>
                    </div>
                  )}

                  <form onSubmit={handleLoginSubmit} className="space-y-5">
                                     {/* Enter credentials box */}
                    <fieldset className="border border-[#2d2f34] p-4.5 rounded-none relative">
                      <legend className="text-[#3b8ac3] text-[11px] font-sans font-semibold px-2 bg-[#1c1d20] ml-2">
                        Enter your username and password below
                      </legend>

                      <div className="space-y-4">
                        <div className="flex flex-col md:flex-row md:items-center gap-4">
                          <div className="space-y-1 w-full md:w-1/2">
                            <label className="block text-gray-300 text-[11px] font-bold mb-1">Username</label>
                            <input 
                              type="text"
                              required
                              value={loginUsername}
                              onChange={(e) => setLoginUsername(e.target.value)}
                              className="w-full bg-[#111214] border border-[#2e3136] rounded-none p-1 px-1.5 text-gray-200 text-[11px] focus:outline-none focus:border-[#89b33a] h-[22px]"
                            />
                          </div>

                          <div className="space-y-1 w-full md:w-1/2">
                            <label className="block text-gray-300 text-[11px] font-bold mb-1">Password</label>
                            <input 
                              type="password"
                              required
                              value={loginPassword}
                              onChange={(e) => setLoginPassword(e.target.value)}
                              className="w-full bg-[#111214] border border-[#2e3136] rounded-none p-1 px-1.5 text-gray-200 text-[11px] focus:outline-none focus:border-[#89b33a] h-[22px]"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <input 
                            type="checkbox" 
                            id="logAuto" 
                            className="rounded-none bg-[#111214] border-[#2e3136] accent-[#89b33a]" 
                          />
                          <label htmlFor="logAuto" className="text-gray-400 text-[11px] select-none cursor-pointer">Log me in automatically each time I visit.</label>
                        </div>

                        <div className="text-gray-400 text-[11px] border-t border-[#2d2f34]/40 pt-2 leading-relaxed">
                          If you have not registered or have forgotten your password click on the appropriate link below.
                          <div className="mt-1 flex gap-2">
                            <span onClick={() => { setCurrentView("register"); setCaptchaVerified(false); }} className="text-[#3b8ac3] hover:underline cursor-pointer">Not registered yet?</span>
                            <span className="text-gray-650">|</span>
                            <span onClick={() => showToast("Please contact community administration to initiate password resets.", "error")} className="text-[#3b8ac3] hover:underline cursor-pointer">Forgotten your password?</span>
                          </div>
                        </div>
                      </div>
                    </fieldset>

                    {/* Human Verification */}
                    <fieldset className="border border-[#2d2f34] p-4.5 rounded-none relative mt-4">
                      <legend className="text-[#3b8ac3] text-[11px] font-sans font-semibold px-2 bg-[#1c1d20] ml-2">
                        Are you a human?
                      </legend>
                      <p className="text-gray-400 text-[11px] mb-3">Please prove that you're a human being.</p>
                      <Captcha verified={captchaVerified} onVerify={setCaptchaVerified} />
                    </fieldset>

                    <div className="pt-2">
                      <button 
                        type="submit"
                        className="text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold transition text-[11.5px] cursor-pointer"
                      >
                        Login
                      </button>
                    </div>

                  </form>
                </div>

              </div>
            </div>
          )}


          {/* ==================== VIEW: 9. REGISTER SCREEN VIEW ==================== */}
          {currentView === "register" && (
            <div className="max-w-[900px] mx-auto my-6">
              <div className="border border-[#2d2f34] bg-[#1c1d20] rounded-none overflow-hidden">
                
                {/* Title Box */}
                <div className="bg-[#23252a] px-4 py-2 flex items-center justify-between border-b border-[#2d2f34] relative">
                  <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#89b33a]" />
                  <span className="font-bold text-gray-200 tracking-wide text-[12.5px] uppercase">
                    Register
                  </span>
                </div>

                <div className="p-6 space-y-4">
                  {regError && (
                    <div className="p-3 bg-red-950/25 border border-red-500/25 text-[#ff4d4d] flex items-center gap-2 rounded-none text-[12px]">
                      <AlertCircle className="w-4.5 h-4.5 shrink-0" />
                      <span>{regError}</span>
                    </div>
                  )}

                  <div className="bg-[#181a1d] border border-[#2d2f34] p-3 text-gray-400 border-l-4 border-l-[#89b33a] rounded-none flex flex-col space-y-1">
                    <p className="text-[11.5px]">
                      Welcome to the <strong>Brutality invite-only ecosystem</strong>. To connect, a valid master invitation token code must be provided below.
                    </p>
                    <p className="text-[11px] text-amber-500/90 font-mono bg-amber-500/5 px-1.5 py-0.5 rounded-none border border-amber-500/10 w-fit">
                      🔑 Seed Hash Code: z15Hv1389nJigbccGuFb33c09ba7de8516512b3dcd61asbE
                    </p>
                  </div>

                  <form onSubmit={handleRegisterSubmit} className="space-y-5">
                    
                    {/* Username section */}
                    <fieldset className="border border-[#2d2f34] p-4.5 rounded-none relative">
                      <legend className="text-[#3b8ac3] text-[11px] font-sans font-semibold px-2 bg-[#1c1d20] ml-2">
                        Your username must be alphanumeric between 3 and 25 characters long
                      </legend>
                      <div className="space-y-1">
                        <label className="block text-gray-300 text-[11px] font-bold mb-1">Username</label>
                        <input 
                          type="text"
                          required
                          value={regUsername}
                          onChange={(e) => setRegUsername(e.target.value)}
                          className="w-full max-w-[240px] bg-[#111214] border border-[#2e3136] rounded-none p-1 px-1.5 text-gray-200 text-[11px] focus:outline-none focus:border-[#89b33a] h-[22px]"
                        />
                      </div>
                    </fieldset>

                    {/* Password section */}
                    <fieldset className="border border-[#2d2f34] p-4.5 rounded-none relative">
                      <legend className="text-[#3b8ac3] text-[11px] font-sans font-semibold px-2 bg-[#1c1d20] ml-2">
                        Please enter and confirm your chosen password
                      </legend>
                      <div className="flex flex-col md:flex-row gap-6">
                        <div className="space-y-1">
                          <label className="block text-gray-300 text-[11px] font-bold mb-1">Password</label>
                          <input 
                            type="password"
                            required
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            className="w-full max-w-[240px] bg-[#111214] border border-[#2e3136] rounded-none p-1 px-1.5 text-gray-200 text-[11px] focus:outline-none focus:border-[#89b33a] h-[22px]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-gray-300 text-[11px] font-bold mb-1">Confirm password</label>
                          <input 
                            type="password"
                            required
                            value={regConfirmPassword}
                            onChange={(e) => setRegConfirmPassword(e.target.value)}
                            className="w-full max-w-[240px] bg-[#111214] border border-[#2e3136] rounded-none p-1 px-1.5 text-gray-200 text-[11px] focus:outline-none focus:border-[#89b33a] h-[22px]"
                          />
                        </div>
                      </div>
                      <p className="text-gray-450 text-[11px] mt-2">Passwords must be at least 6 characters long. Passwords are case sensitive.</p>
                    </fieldset>

                    {/* Email section */}
                    <fieldset className="border border-[#2d2f34] p-4.5 rounded-none relative">
                      <legend className="text-[#3b8ac3] text-[11px] font-sans font-semibold px-2 bg-[#1c1d20] ml-2">
                        Enter a valid email address
                      </legend>
                      <div className="space-y-1">
                        <label className="block text-gray-300 text-[11px] font-bold mb-1">Email</label>
                        <input 
                          type="email"
                          required
                          placeholder="yourusername@gmail.com"
                          className="w-full max-w-[320px] bg-[#111214] border border-[#2e3136] rounded-none p-1 px-1.5 text-gray-200 text-[11px] focus:outline-none focus:border-[#89b33a] h-[22px]"
                        />
                      </div>
                    </fieldset>

                    {/* Invitation Box */}
                    <fieldset className="border border-[#2d2f34] p-4.5 rounded-none relative">
                      <legend className="text-[#3b8ac3] text-[11px] font-sans font-semibold px-2 bg-[#1c1d20] ml-2">
                        You must be invited to join this forum
                      </legend>
                      <div className="space-y-1">
                        <label className="block text-gray-300 text-[11px] font-bold mb-1">Invitation code</label>
                        <input 
                          type="text"
                          required
                          value={regInviteCode}
                          onChange={(e) => setRegInviteCode(e.target.value)}
                          placeholder="Copy master token code above..."
                          className="w-full max-w-[320px] bg-[#111214] border border-[#2e3136] rounded-none p-1 px-1.5 text-gray-200 text-[11px] focus:outline-none focus:border-[#89b33a] font-mono h-[22px]"
                        />
                      </div>
                    </fieldset>

                    {/* Localisation Box */}
                    <fieldset className="border border-[#2d2f34] p-4.5 rounded-none relative">
                      <legend className="text-[#3b8ac3] text-[11px] font-sans font-semibold px-2 bg-[#1c1d20] ml-2">
                        Set your localisation options
                      </legend>
                      <p className="text-gray-450 text-[11px] leading-relaxed mb-3">
                        For the forum to display times correctly you must select your local time zone. If Daylight Savings Time is in effect you should also check the option provided which will advance times by 1 hour.
                      </p>
                      <div className="space-y-3">
                        <div>
                          <label className="block text-gray-300 text-[11px] font-bold mb-1">Time zone</label>
                          <select className="bg-[#111214] border border-[#2e3136] rounded-none p-0.5 px-1.5 text-gray-300 text-[11px] focus:outline-none focus:border-[#89b33a] h-[22px] cursor-pointer">
                            <option value="pakistan">(UTC+05:00) Pakistan</option>
                            <option value="moscow">(UTC+03:00) Moscow, St. Petersburg</option>
                            <option value="gmt">(UTC+00:00) Greenwich Mean Time</option>
                            <option value="eastern">(UTC-05:00) Eastern Time (US & Canada)</option>
                          </select>
                        </div>
                        <div className="flex items-center gap-2">
                          <input type="checkbox" id="reg-dst" className="rounded-none bg-[#111214] border-[#2e3136] accent-[#89b33a] cursor-pointer" />
                          <label htmlFor="reg-dst" className="text-gray-400 text-[11px] select-none cursor-pointer">Daylight Savings Time is in effect (advance time by 1 hour).</label>
                        </div>
                      </div>
                    </fieldset>

                    {/* Privacy options */}
                    <fieldset className="border border-[#2d2f34] p-4.5 rounded-none relative">
                      <legend className="text-[#3b8ac3] text-[11px] font-sans font-semibold px-2 bg-[#1c1d20] ml-2">
                        Set your privacy options
                      </legend>
                      <p className="text-gray-400 text-[11px] leading-relaxed mb-3">
                        Select whether you want your email address to be viewable to other users or not and if you want other users to be able to send you email via the forum (form email) or not.
                      </p>
                      <div className="space-y-2 text-[11px] text-gray-400 select-none">
                        <div className="flex items-center gap-2">
                          <input type="radio" name="privacyOpt" id="priv-1" className="accent-[#89b33a] cursor-pointer bg-[#111214] border-[#2e3136]" />
                          <label htmlFor="priv-1" className="cursor-pointer">Display your email address to other users.</label>
                        </div>
                        <div className="flex items-center gap-2">
                          <input type="radio" name="privacyOpt" id="priv-2" className="accent-[#89b33a] cursor-pointer bg-[#111214] border-[#2e3136]" />
                          <label htmlFor="priv-2" className="cursor-pointer">Hide your email address but allow form email.</label>
                        </div>
                        <div className="flex items-center gap-2">
                          <input type="radio" name="privacyOpt" id="priv-3" defaultChecked className="accent-[#89b33a] cursor-pointer bg-[#111214] border-[#2e3136]" />
                          <label htmlFor="priv-3" className="cursor-pointer">Hide your email address and disallow form email.</label>
                        </div>
                      </div>
                    </fieldset>

                    {/* Human check */}
                    <fieldset className="border border-[#2d2f34] p-4.5 rounded-none relative">
                      <legend className="text-[#3b8ac3] text-[11px] font-sans font-semibold px-2 bg-[#1c1d20] ml-2">
                        Are you a human?
                      </legend>
                      <p className="text-gray-400 text-[11px] mb-2">Please prove that you're a human being.</p>
                      <Captcha verified={captchaVerified} onVerify={setCaptchaVerified} />
                    </fieldset>

                    <div className="pt-2">
                      <button 
                        type="submit"
                        className="text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold transition text-[11.5px] cursor-pointer"
                      >
                        Register
                      </button>
                    </div>

                  </form>
                </div>

              </div>
            </div>
          )}
          </>
          )}

        </main>

        {/* Footer block reproducing classic info bars in colors */}
        {!( !currentUser && currentView !== "login" && currentView !== "register" ) && (
          <footer className="bg-[#151618] border-t border-[#2b2d31] p-3 text-center text-gray-400 text-[10.5px] space-y-0.5">
            <div className="font-light tracking-wide text-gray-500 lowercase">
              brutality forum © 2026. all rights reserved.
            </div>
            <div className="text-[9.5px] text-gray-650 flex justify-center space-x-2.5">
              <a href="#" className="hover:underline font-normal text-[#3b8ac3]">Terms and Conditions</a>
              <span>/</span>
              <a href="#" className="hover:underline font-normal text-[#3b8ac3]">Privacy Policy</a>
            </div>
          </footer>
        )}

      </div>

      {/* Buy Brutality Premium Custom Overlay Modal */}
      {showBuyModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
          <div className="bg-[#1c1d20] border border-[#2d2f34] max-w-sm w-full rounded-none overflow-hidden relative shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            {/* Bright lime green indicator line on top */}
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#89b33a]" />
            
            {/* Modal Header */}
            <div className="bg-[#23252a] px-4 py-2.5 border-b border-[#2d2f34] flex items-center justify-between">
              <span className="font-bold text-gray-200 tracking-wide text-[12px] uppercase">Buy Brutality</span>
              <button 
                onClick={() => setShowBuyModal(false)}
                className="text-gray-400 hover:text-white font-sans text-[13px] font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5.5 space-y-4">
              <p className="text-[#c5cacc] text-[12.5px] text-left leading-relaxed">
                To purchase Brutality licenses, credentials, or premium access, please use our secure transaction channel on Telegram.
              </p>
              
              <a 
                href="https://t.me/k1llsync456"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#89b33a] hover:text-[#a2cf3d] hover:underline font-bold text-[12px] uppercase tracking-wider block text-center transition cursor-pointer"
              >
                Buy in Telegram
              </a>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
