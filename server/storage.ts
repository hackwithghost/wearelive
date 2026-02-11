import { db } from "./db";
import { locationShares, type InsertLocationShare, type LocationShare, users } from "@shared/schema";
import { eq, and, desc } from "drizzle-orm";

export interface IStorage {
  createShare(share: InsertLocationShare): Promise<LocationShare>;
  getShare(token: string): Promise<LocationShare | undefined>;
  getActiveShare(userId: number): Promise<LocationShare | undefined>;
  stopShare(userId: number): Promise<void>;
  updateShareLocation(shareId: number, lat: number, lng: number): Promise<void>;
  getUserByReplitId(replitId: number): Promise<{id: number} | undefined>;
  createUserFromReplit(username: string, replitId: number): Promise<{id: number}>;
}

export class DatabaseStorage implements IStorage {
  async createShare(share: InsertLocationShare): Promise<LocationShare> {
    const [newShare] = await db.insert(locationShares).values(share).returning();
    return newShare;
  }

  async getShare(token: string): Promise<LocationShare | undefined> {
    const [share] = await db.select().from(locationShares).where(eq(locationShares.shareToken, token));
    return share;
  }

  async getActiveShare(userId: number): Promise<LocationShare | undefined> {
    const [share] = await db
      .select()
      .from(locationShares)
      .where(and(eq(locationShares.userId, userId), eq(locationShares.active, true)))
      .orderBy(desc(locationShares.createdAt))
      .limit(1);
    return share;
  }

  async stopShare(userId: number): Promise<void> {
    await db
      .update(locationShares)
      .set({ active: false })
      .where(and(eq(locationShares.userId, userId), eq(locationShares.active, true)));
  }

  async updateShareLocation(shareId: number, lat: number, lng: number): Promise<void> {
    await db
      .update(locationShares)
      .set({ lastLat: lat, lastLng: lng, lastUpdated: new Date() })
      .where(eq(locationShares.id, shareId));
  }

  async getUserByReplitId(replitId: number): Promise<{id: number} | undefined> {
    const [user] = await db.select({ id: users.id }).from(users).where(eq(users.replitId, replitId));
    return user;
  }

  async createUserFromReplit(username: string, replitId: number): Promise<{id: number}> {
    const [user] = await db.insert(users).values({ username, replitId }).returning({ id: users.id });
    return user;
  }
}

export const storage = new DatabaseStorage();
