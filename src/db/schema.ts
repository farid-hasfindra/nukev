import { 
  pgTable, 
  serial, 
  text, 
  timestamp, 
  boolean, 
  doublePrecision, 
  integer,
  unique,
  AnyPgColumn 
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const profiles = pgTable("profiles", {
  id: text("id").primaryKey(), // Clerk User ID
  username: text("username").unique(),
  fullName: text("full_name"),
  avatarUrl: text("avatar_url"),
  bio: text("bio"),
  onboarded: boolean("onboarded").default(false),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const posts = pgTable("posts", {
  id: serial("id").primaryKey(),
  userId: text("user_id").references(() => profiles.id, { onDelete: "cascade" }),
  mediaUrl: text("media_url").notNull(),
  mediaType: text("media_type"), // 'video' | 'image'
  duration: doublePrecision("duration"),
  caption: text("caption"),
  context: text("context"),
  isMovie: boolean("is_movie").default(false).notNull(),
  movieTitle: text("movie_title"),
  movieSynopsis: text("movie_synopsis"),
  likesCount: integer("likes_count").default(0).notNull(), // ← kolom like counter
  createdAt: timestamp("created_at").defaultNow(),
});

export const comments = pgTable("comments", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").references(() => posts.id, { onDelete: "cascade" }),
  userId: text("user_id").references(() => profiles.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  isSpoiler: boolean("is_spoiler").default(false),
  reason: text("reason"),
  likesCount: integer("likes_count").default(0).notNull(), // ← kolom like counter komentar
  parentId: integer("parent_id").references((): AnyPgColumn => comments.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow(),
});

// Tabel likes — satu baris per (userId, postId) agar tidak bisa like dua kali
export const likes = pgTable("likes", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  postId: integer("post_id").references(() => posts.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  uniqueUserPost: unique().on(table.userId, table.postId),
}));

export const commentLikes = pgTable("comment_likes", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  commentId: integer("comment_id").references(() => comments.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  uniqueUserComment: unique().on(table.userId, table.commentId),
}));

export const folders = pgTable("folders", {
  id: serial("id").primaryKey(),
  userId: text("user_id").references(() => profiles.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  parentId: integer("parent_id").references((): AnyPgColumn => folders.id, { onDelete: "cascade" }), 
  createdAt: timestamp("created_at").defaultNow(),
});

export const bookmarks = pgTable("bookmarks", {
  id: serial("id").primaryKey(),
  userId: text("user_id").references(() => profiles.id, { onDelete: "cascade" }).notNull(),
  postId: integer("post_id").references(() => posts.id, { onDelete: "cascade" }).notNull(),
  folderId: integer("folder_id").references(() => folders.id, { onDelete: "cascade" }), // null = "Tonton Nanti"
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  // Agar pos yang sama tidak masuk dua kali ke folder yang sama persis oleh user yang sama
  uniqueUserPostFolder: unique().on(table.userId, table.postId, table.folderId)
}));

export const follows = pgTable("follows", {
  id: serial("id").primaryKey(),
  followerId: text("follower_id").references(() => profiles.id, { onDelete: "cascade" }).notNull(),
  followingId: text("following_id").references(() => profiles.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  uniqueFollow: unique().on(table.followerId, table.followingId),
}));

// ── Relasi ──────────────────────────────────────────────────────────────
export const profilesRelations = relations(profiles, ({ many }) => ({
  posts: many(posts),
  comments: many(comments),
  likes: many(likes),
  commentLikes: many(commentLikes),
  folders: many(folders),
  bookmarks: many(bookmarks),
  followers: many(follows, { relationName: "following" }),
  following: many(follows, { relationName: "follower" }),
}));

export const postsRelations = relations(posts, ({ one, many }) => ({
  profile: one(profiles, {
    fields: [posts.userId],
    references: [profiles.id],
  }),
  comments: many(comments),
  likes: many(likes),
  bookmarks: many(bookmarks),
}));

export const commentsRelations = relations(comments, ({ one, many }) => ({
  post: one(posts, {
    fields: [comments.postId],
    references: [posts.id],
  }),
  profile: one(profiles, {
    fields: [comments.userId],
    references: [profiles.id],
  }),
  parent: one(comments, {
    fields: [comments.parentId],
    references: [comments.id],
    relationName: "commentReplies"
  }),
  replies: many(comments, { relationName: "commentReplies" }),
  likes: many(commentLikes),
}));

export const likesRelations = relations(likes, ({ one }) => ({
  post: one(posts, {
    fields: [likes.postId],
    references: [posts.id],
  }),
}));

export const commentLikesRelations = relations(commentLikes, ({ one }) => ({
  comment: one(comments, {
    fields: [commentLikes.commentId],
    references: [comments.id],
  }),
}));

export const foldersRelations = relations(folders, ({ one, many }) => ({
  user: one(profiles, {
    fields: [folders.userId],
    references: [profiles.id],
  }),
  parent: one(folders, { // self-referencing relationship
    fields: [folders.parentId],
    references: [folders.id],
    relationName: "parentChild"
  }),
  children: many(folders, { relationName: "parentChild" }),
  bookmarks: many(bookmarks),
}));

export const bookmarksRelations = relations(bookmarks, ({ one }) => ({
  post: one(posts, {
    fields: [bookmarks.postId],
    references: [posts.id],
  }),
  user: one(profiles, {
    fields: [bookmarks.userId],
    references: [profiles.id],
  }),
  folder: one(folders, {
    fields: [bookmarks.folderId],
    references: [folders.id],
  }),
}));

export const followsRelations = relations(follows, ({ one }) => ({
  follower: one(profiles, {
    fields: [follows.followerId],
    references: [profiles.id],
    relationName: "follower"
  }),
  following: one(profiles, {
    fields: [follows.followingId],
    references: [profiles.id],
    relationName: "following"
  }),
}));
