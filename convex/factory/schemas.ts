import { v } from "convex/values";
import { mutation, query } from "../_generated/server";

// ============================================
// TAXONOMY SCHEMA MANAGEMENT
// ============================================

export const createSchema = mutation({
    args: {
        name: v.string(),
        description: v.optional(v.string()),
        dimensions: v.array(v.object({
            key: v.string(),
            label: v.string(),
            options: v.array(v.string()),
            required: v.boolean(),
            allowMultiple: v.boolean(),
        })),
    },
    handler: async (ctx, args) => {
        // Check for existing schema with same name
        const existing = await ctx.db
            .query("taxonomy_schemas")
            .withIndex("by_name", (q) => q.eq("name", args.name))
            .first();

        const version = existing ? existing.version + 1 : 1;

        const schemaId = await ctx.db.insert("taxonomy_schemas", {
            name: args.name,
            version,
            description: args.description,
            dimensions: args.dimensions,
            isActive: true,
            createdAt: Date.now(),
        });

        return schemaId;
    },
});

export const updateSchema = mutation({
    args: {
        schemaId: v.id("taxonomy_schemas"),
        name: v.optional(v.string()),
        description: v.optional(v.string()),
        dimensions: v.optional(v.array(v.object({
            key: v.string(),
            label: v.string(),
            options: v.array(v.string()),
            required: v.boolean(),
            allowMultiple: v.boolean(),
        }))),
        isActive: v.optional(v.boolean()),
    },
    handler: async (ctx, args) => {
        const { schemaId, ...updates } = args;
        const filteredUpdates = Object.fromEntries(
            Object.entries(updates).filter(([_, v]) => v !== undefined)
        );
        await ctx.db.patch(schemaId, filteredUpdates);
    },
});

export const listSchemas = query({
    args: { activeOnly: v.optional(v.boolean()) },
    handler: async (ctx, args) => {
        if (args.activeOnly) {
            return await ctx.db
                .query("taxonomy_schemas")
                .withIndex("by_active", (q) => q.eq("isActive", true))
                .collect();
        }
        return await ctx.db.query("taxonomy_schemas").collect();
    },
});

export const getSchema = query({
    args: { schemaId: v.id("taxonomy_schemas") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.schemaId);
    },
});

export const deleteSchema = mutation({
    args: { schemaId: v.id("taxonomy_schemas") },
    handler: async (ctx, args) => {
        // Hard delete - remove from database
        await ctx.db.delete(args.schemaId);
    },
});

// Clone a schema (for versioning)
export const cloneSchema = mutation({
    args: {
        schemaId: v.id("taxonomy_schemas"),
        newName: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const source = await ctx.db.get(args.schemaId);
        if (!source) throw new Error("Schema not found");

        const newSchemaId = await ctx.db.insert("taxonomy_schemas", {
            name: args.newName || `${source.name} (Copy)`,
            version: 1,
            description: source.description,
            dimensions: source.dimensions,
            isActive: true,
            createdAt: Date.now(),
        });

        return newSchemaId;
    },
});
