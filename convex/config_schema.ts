import { defineTable } from "convex/server";
import { v } from "convex/values";

export const configTables = {
    system_config: defineTable({
        key: v.string(), // "global_prompt", "feedback_data"
        value: v.any(),
    }).index("by_key", ["key"]),
};
