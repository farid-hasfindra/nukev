require("dotenv").config({ path: require("path").resolve(process.cwd(), ".env.local") });

import { db } from "../src/db";
import { posts } from "../src/db/schema";
import { desc } from "drizzle-orm";

async function checkLatestPost() {
  const latestPost = await db.query.posts.findFirst({
    orderBy: [desc(posts.createdAt)],
  });

  if (!latestPost) {
    console.log("No posts found in database.");
    return;
  }

  console.log("🔍 Database Check for Latest Post:");
  console.log(`ID: ${latestPost.id}`);
  console.log(`Title: ${latestPost.movieTitle}`);
  console.log(`isMovie: ${latestPost.isMovie}`);
  console.log(`Synopsis Length: ${latestPost.movieSynopsis?.length || 0} chars`);
  console.log(`Synopsis: ${latestPost.movieSynopsis ? latestPost.movieSynopsis.substring(0, 100) + "..." : "EMPTY"}`);
}

checkLatestPost();
