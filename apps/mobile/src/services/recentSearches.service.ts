import { db } from "@/db";
import { recentSearches } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";

export async function saveSearch(query: string) {
  const trimmed = query.trim();
  if (!trimmed) return;

  try {
    // Upsert: Try to insert, if conflict on 'query', update 'created_at'
    await db
      .insert(recentSearches)
      .values({
        query: trimmed,
        createdAt: new Date(),
      })
      .onConflictDoUpdate({
        target: recentSearches.query,
        set: {
          createdAt: new Date(),
        },
      });
  } catch (error) {
    console.error("Error saving recent search:", error);
  }
}

export async function getRecentSearches(limit = 5) {
  try {
    return await db
      .select()
      .from(recentSearches)
      .orderBy(desc(recentSearches.createdAt))
      .limit(limit);
  } catch (error) {
    console.error("Error fetching recent searches:", error);
    return [];
  }
}

export async function deleteSearch(query: string) {
  try {
    await db.delete(recentSearches).where(eq(recentSearches.query, query));
  } catch (error) {
    console.error("Error deleting search:", error);
  }
}

export async function clearAllSearches() {
  try {
    await db.delete(recentSearches);
  } catch (error) {
    console.error("Error clearing searches:", error);
  }
}
