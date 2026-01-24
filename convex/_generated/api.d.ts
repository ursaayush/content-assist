/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as actions_generateBlock from "../actions/generateBlock.js";
import type * as admin from "../admin.js";
import type * as ai from "../ai.js";
import type * as aiProviders from "../aiProviders.js";
import type * as ai_actions from "../ai_actions.js";
import type * as auditSnapshots from "../auditSnapshots.js";
import type * as blocks from "../blocks.js";
import type * as cacheManager from "../cacheManager.js";
import type * as config from "../config.js";
import type * as config_schema from "../config_schema.js";
import type * as debug from "../debug.js";
import type * as demo from "../demo.js";
import type * as embeddingProvider from "../embeddingProvider.js";
import type * as factory_chunks from "../factory/chunks.js";
import type * as factory_config from "../factory/config.js";
import type * as factory_files from "../factory/files.js";
import type * as factory_generation from "../factory/generation.js";
import type * as factory_ingestion from "../factory/ingestion.js";
import type * as factory_matrix from "../factory/matrix.js";
import type * as factory_prep from "../factory/prep.js";
import type * as factory_retrieval from "../factory/retrieval.js";
import type * as factory_schemas from "../factory/schemas.js";
import type * as factory_scripts from "../factory/scripts.js";
import type * as factory_storage from "../factory/storage.js";
import type * as factory_templates from "../factory/templates.js";
import type * as files from "../files.js";
import type * as generationRuns from "../generationRuns.js";
import type * as ingest from "../ingest.js";
import type * as lib_knowledge from "../lib/knowledge.js";
import type * as lib_promptBuilder from "../lib/promptBuilder.js";
import type * as lib_rateLimit from "../lib/rateLimit.js";
import type * as lib_retry from "../lib/retry.js";
import type * as migrations from "../migrations.js";
import type * as openai from "../openai.js";
import type * as rules from "../rules.js";
import type * as scripts from "../scripts.js";
import type * as seed from "../seed.js";
import type * as sessions from "../sessions.js";
import type * as templates from "../templates.js";
import type * as variables from "../variables.js";
import type * as vectors from "../vectors.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "actions/generateBlock": typeof actions_generateBlock;
  admin: typeof admin;
  ai: typeof ai;
  aiProviders: typeof aiProviders;
  ai_actions: typeof ai_actions;
  auditSnapshots: typeof auditSnapshots;
  blocks: typeof blocks;
  cacheManager: typeof cacheManager;
  config: typeof config;
  config_schema: typeof config_schema;
  debug: typeof debug;
  demo: typeof demo;
  embeddingProvider: typeof embeddingProvider;
  "factory/chunks": typeof factory_chunks;
  "factory/config": typeof factory_config;
  "factory/files": typeof factory_files;
  "factory/generation": typeof factory_generation;
  "factory/ingestion": typeof factory_ingestion;
  "factory/matrix": typeof factory_matrix;
  "factory/prep": typeof factory_prep;
  "factory/retrieval": typeof factory_retrieval;
  "factory/schemas": typeof factory_schemas;
  "factory/scripts": typeof factory_scripts;
  "factory/storage": typeof factory_storage;
  "factory/templates": typeof factory_templates;
  files: typeof files;
  generationRuns: typeof generationRuns;
  ingest: typeof ingest;
  "lib/knowledge": typeof lib_knowledge;
  "lib/promptBuilder": typeof lib_promptBuilder;
  "lib/rateLimit": typeof lib_rateLimit;
  "lib/retry": typeof lib_retry;
  migrations: typeof migrations;
  openai: typeof openai;
  rules: typeof rules;
  scripts: typeof scripts;
  seed: typeof seed;
  sessions: typeof sessions;
  templates: typeof templates;
  variables: typeof variables;
  vectors: typeof vectors;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
