/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'member' | 'moderator' | 'admin' | 'owner';

export interface User {
  id: string;
  username: string;
  role: UserRole;
  isBanned: boolean;
  bannedBy?: string;
  bannedAt?: string;
  createdAt: string;
  isOnline: boolean;
  lastActivity: string;
}

export interface Invitation {
  code: string;
  createdBy: string;
  usedBy: string | null;
  createdAt: string;
}

export interface Post {
  id: string;
  threadId: string;
  author: string;
  authorRole: UserRole;
  content: string;
  createdAt: string;
}

export interface Thread {
  id: string;
  title: string;
  category: 'announcements' | 'general' | 'spotlight';
  author: string;
  authorRole: UserRole;
  createdAt: string;
  posts: Post[];
  isLocked: boolean;
}

export interface PrivateMessage {
  id: string;
  sender: string;
  senderRole: UserRole;
  recipient: string;
  subject: string;
  content: string;
  createdAt: string;
  isRead: boolean;
}

export interface SystemNotification {
  id: string;
  username: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

export interface SessionData {
  user: User;
  token: string;
}
